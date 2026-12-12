import { addVec3, createTransformNode, crossVec3, decomposeMat4, normalizeVec3, physicsRaycast, scaleVec3, setMeshVisible, vec3 } from '@babylonjs/lite'
import type { Camera } from '../entity/player/camera'
import type { Player } from '../entity/player'
import { model } from '../render/models'
import { commit, save } from '../game/save'
import { guns, type Gun, type GunName } from './guns'
import { WeaponView } from './view'

// bloom wears off at RECOVER rad/s plus PROP of what's built up, so a long spray drains within a reload
const RECOVER = .16, PROP = .8
const tri = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5

export class Weapon {
  root = createTransformNode('weapon')
  view: WeaponView
  models = Object.fromEntries(Object.keys(guns).map(n => [n, model(n)]))
  mags: Record<string, number> = {}
  name = save.gun as GunName
  gun: Gun = guns[this.name]
  mag = this.gun.mag
  reserve = save.ammo[this.name] ?? this.gun.mag * this.gun.refills
  heat = 0
  last = -Infinity
  reloading = 0

  constructor(public player: Player) {
    this.root.children.push(...Object.values(this.models))
    this.view = new WeaponView(player.game.device.scene, this.root)
    this.equip(this.name)
  }

  /** Keep the current gun's spare rounds in the save. */
  stash = () => { save.ammo[this.name] = this.reserve }

  equip = (name: GunName) => {
    this.stash()
    this.mags[this.name] = this.mag
    this.gun = guns[this.name = save.gun = name]
    this.mag = this.mags[name] ?? this.gun.mag
    this.reserve = save.ammo[name] ?? this.gun.mag * this.gun.refills
    this.reloading = 0
    for (const n in this.models) setMeshVisible(this.models[n], n == name)
    commit()
  }

  /** Another mag * refills rounds for a gun, carried or not. */
  restock = (name: GunName) => {
    const n = guns[name].mag * guns[name].refills
    if (name == this.name) this.reserve += n
    else save.ammo[name] = (save.ammo[name] ?? n) + n
  }

  get camera() { return this.player.abilities.camera as Camera }
  get scoped() { return !this.reloading && this.player.game.input.held.has('Mouse2') }

  spread = () => (this.gun.spread + this.heat) * (this.scoped ? .5 : 1)

  reload = () => {
    if (!this.reloading && this.mag < this.gun.mag && this.reserve > 0) this.reloading = this.gun.reload
  }

  fire = () => {
    const { game } = this.player, { gun, camera } = this, eye = camera.eyePos()
    const f = camera.dir(), r = vec3(Math.cos(camera.yaw), 0, Math.sin(camera.yaw)), u = crossVec3(r, f)
    const spread = this.spread()
    this.last = game.time
    this.mag--
    this.heat += gun.bloom
    for (let i = 0; i < gun.pellets; i++) {
      const d = normalizeVec3(addVec3(f, addVec3(scaleVec3(r, tri() * spread), scaleVec3(u, tri() * spread))))
      const ray = physicsRaycast(game.device.physics, addVec3(eye, d), addVec3(eye, scaleVec3(d, 600)))
      game.entities.find(e => e.hitbox?.body === ray.body)?.hurt(gun.dmg)
    }
  }

  tick = (dt: number) => {
    const { input, time } = this.player.game, { camera, gun } = this, p = camera.eyePos()
    const q = decomposeMat4(camera.freecam.worldMatrix).rotation
    this.heat = Math.max(0, this.heat - (RECOVER + PROP * this.heat) * dt)
    if (this.reloading && !(this.reloading = Math.max(0, this.reloading - dt))) {
      const n = Math.min(gun.mag - this.mag, this.reserve)
      this.mag += n
      this.reserve -= n
    } else if (!this.reloading) {
      save.guns.forEach((n, i) => input.pressed.has(`Digit${i + 1}`) && n != this.name && this.equip(n as GunName))
      if (input.pressed.has('KeyR') || !this.mag) this.reload()
      else if (input.held.has('Mouse0') && time - this.last >= gun.gap) this.fire()
    }
    camera.zoom = this.scoped ? gun.zoom : 1
    this.view.follow(camera.freecam)
    this.root.position.set(p.x, p.y, p.z)
    this.root.rotationQuaternion.set(q.x, q.y, q.z, q.w)
  }
}
