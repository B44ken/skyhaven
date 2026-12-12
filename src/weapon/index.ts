import { addVec3, createTransformNode, crossVec3, decomposeMat4, dotVec3, normalizeVec3, physicsRaycast, scaleVec3, setMeshVisible, subtractVec3, vec3, type Vec3 } from '@babylonjs/lite'
import type { Entity } from '../entity'
import type { Camera } from '../entity/player/camera'
import type { Player } from '../entity/player'
import { model } from '../render/models'
import { commit, save } from '../game/save'
import { guns, type Gun, type GunName } from './guns'
import { WeaponView } from './view'

// bloom wears off at RECOVER rad/s plus PROP of what's built up, so a long spray drains within a reload
const RECOVER = .16, PROP = .8
const tri = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5
// damage by range: 1x to 40m, .4x at 100m, .2x from 200m on
const falloff = (d: number) => d <= 40 ? 1 : d <= 100 ? 1 - .6 * (d - 40) / 60 : d >= 200 ? .2 : .4 - .2 * (d - 100) / 100
const raySphere = (o: Vec3, d: Vec3, c: Vec3, r: number) => {
  const oc = subtractVec3(o, c), b = dotVec3(oc, d), h = b * b - dotVec3(oc, oc) + r * r, t = -b - Math.sqrt(h)
  return h >= 0 && t > 0 ? t : Infinity
}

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
    camera.feel(gun)
    // a headshot pellet counts twice; the nearest pellet on a target sets its range
    const hits = new Map<Entity, number>(), range = new Map<Entity, number>()
    for (let i = 0; i < gun.pellets; i++) {
      const d = normalizeVec3(addVec3(f, addVec3(scaleVec3(r, tri() * spread), scaleVec3(u, tri() * spread))))
      const ray = physicsRaycast(game.device.physics, addVec3(eye, d), addVec3(eye, scaleVec3(d, 600)))
      let t = ray.hasHit ? ray.hitDistance + 1 : Infinity, e = ray.hasHit ? game.entities.find(e => e.hitbox?.body === ray.body) : undefined, head = false
      for (const q of game.entities) if (q.head) {
        const th = raySphere(eye, d, addVec3(q.pos, vec3(0, q.head.lift, 0)), q.head.r)
        if (th < t) t = th, e = q, head = true
      }
      if (!e) continue
      hits.set(e, (hits.get(e) ?? 0) + (head ? 2 : 1))
      range.set(e, Math.min(range.get(e) ?? Infinity, t))
    }
    for (const [e, n] of hits) e.hurt(n * gun.dmg * falloff(range.get(e)!))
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
    const k = camera.kick * .2, f = camera.dir()
    this.root.position.set(p.x - f.x * k, p.y - f.y * k, p.z - f.z * k)
    this.root.rotationQuaternion.set(q.x, q.y, q.z, q.w)
  }
}
