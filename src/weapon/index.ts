// the player's hand: every gun's state, which one is out, number keys to swap, and how the held gun moves and animates
import { createTransformNode, crossVec3, decomposeMat4, setMeshVisible, vec3, type SceneNode, type Vec3 } from '@babylonjs/lite'
import type { Camera } from '../entity/player/camera'
import type { Player } from '../entity/player'
import { find, model } from '../render/models'
import { commit, save } from '../game/save'
import { guns, type GunName } from './guns'
import { WeaponView } from './view'
import type { Weapon } from './weapon'
import { HitscanWeapon } from './hitscan'
import { MeleeWeapon } from './melee'
import { ProjectileWeapon } from './projectile'

// a swing animates over SWING s
const SWING = .3
// skyshot's moving parts per shot: the part, how long, how far back, and whether it snaps back or is worked (out and in)
const PARTS: Record<string, [string, number, number, boolean?]> = {
  pistol: ['slide', .1, .08], deagle: ['slide', .16, .11], rifle: ['bolt', .08, .1], smg: ['bolt', .06, .08], auto: ['bolt', .08, .08],
  ak: ['bolt', .07, .12], sniper: ['bolt', .9, .22, true], shotgun: ['pump', .5, .34, true], heavyshotgun: ['pump', .5, .34, true], scattergun: ['pump', .4, .3, true],
}
const rest = new WeakMap<object, number>()
// v turned by unit quaternion q
type Quat = { x: number, y: number, z: number, w: number }
const turn = (v: Vec3, { x, y, z, w }: Quat) => {
  const tx = 2 * (y * v.z - z * v.y), ty = 2 * (z * v.x - x * v.z), tz = 2 * (x * v.y - y * v.x)
  return vec3(v.x + w * tx + y * tz - z * ty, v.y + w * ty + z * tx - x * tz, v.z + w * tz + x * ty - y * tx)
}

// every gun held the same way: pointing straight ahead, rear sight HIP right of and below the eye (glb frame, which the
// loader mirrors in x, so -x is right). blades and fists keep their authored poses
const HIP = { x: -.18, y: -.16 }
const square = (m: SceneNode) => {
  const rig = find(m, 'rig'), sight = find(m, 'sight')
  if (!rig) return
  rig.rotationQuaternion.set(0, 0, 0, 1)
  const s = rig.scaling.x, q = sight?.position
  if (q) rig.position.set(HIP.x - s * q.x, HIP.y - s * q.y, rig.position.z)
}

/** where a gun's rear sight sits in its frame (x mirrored back to the eye's), or null without one: a real scope */
const sightOf = new WeakMap<object, Vec3 | null>()
const sightAt = (m: SceneNode) => {
  if (!sightOf.has(m)) {
    const rig = find(m, 'rig'), q = find(m, 'sight')?.position, r = rig?.position, s = rig?.scaling.x ?? 1
    sightOf.set(m, r && q ? vec3(-(r.x + s * q.x), r.y + s * q.y, r.z + s * q.z) : null)
  }
  return sightOf.get(m)!
}

const make = (player: Player, name: GunName): Weapon => {
  const { melee, rocket } = guns[name]
  return melee ? new MeleeWeapon(player, name) : rocket ? new ProjectileWeapon(player, name) : new HitscanWeapon(player, name)
}

export class Loadout {
  root = createTransformNode('weapon')
  view: WeaponView
  models = Object.fromEntries(Object.keys(guns).map(n => {
    const m = model(n)
    if (!guns[n as GunName].melee) square(m)
    return [n, m]
  }))
  weapons: Record<GunName, Weapon>
  current: Weapon
  /** 0 at the hip, 1 down the sights: eases over while scoped with a gun that has a rear sight */
  aim = 0

  constructor(public player: Player) {
    this.weapons = Object.fromEntries(Object.keys(guns).map(n => [n, make(player, n as GunName)])) as Record<GunName, Weapon>
    this.current = this.weapons[save.gun as GunName]
    this.root.children.push(...Object.values(this.models))
    this.view = new WeaponView(player.game.device.scene, this.root)
    this.equip(this.current.name)
  }

  get camera() { return this.player.abilities.camera as Camera }
  /** a rear sight to line up; without one a zooming gun has a real scope */
  get irons() { return !!sightAt(this.models[this.current.name]) }

  /** Keep every gun's spare rounds in the save. */
  stash = () => { for (const w of Object.values(this.weapons)) save.ammo[w.name] = w.reserve }

  equip = (name: GunName) => {
    this.current = this.weapons[save.gun = name]
    for (const n in this.models) setMeshVisible(this.models[n], n == name)
    this.stash()
    commit()
  }

  /** Another mag * refills rounds for a gun, carried or not. */
  restock = (name: GunName) => { this.weapons[name].reserve += guns[name].mag * guns[name].refills }

  tick = (dt: number) => {
    const { input, time } = this.player.game, { camera } = this
    if (!this.current.reloading) save.guns.forEach((n, i) => input.pressed.has(`Digit${i + 1}`) && n != this.current.name && this.equip(n as GunName))
    const w = this.current, { gun } = w
    w.tick(dt)
    camera.zoom = w.scoped ? gun.zoom : 1
    this.view.follow(camera.freecam)
    // skyshot's viewmodel feel: kicked back along the view, a walking sway, lag behind the mouse, and a dip while falling
    const p = camera.eyePos(), q = decomposeMat4(camera.freecam.worldMatrix).rotation
    const f = camera.dir(), r = vec3(-Math.cos(camera.yaw), 0, -Math.sin(camera.yaw)), u = crossVec3(f, r), v = this.player.vel
    const walk = Math.min(1, Math.hypot(v.x, v.z) / 6), side = Math.sin(camera.bobT * .6) * .02 * walk, up = Math.abs(Math.cos(camera.bobT * .6)) * .02 * walk
    // scoped, the rear sight slides onto the view's centre line, 1.1m ahead and a titch low so the gun hides less (sway
    // and bob mostly settle); a real scope drops the gun away
    const it = sightAt(this.models[w.name]), a = this.aim += ((w.scoped && it ? 1 : 0) - this.aim) * Math.min(1, 14 * dt), h = 1 - a * .85
    const o = it ? turn(vec3(-it.x * a, (-it.y - .03) * a, (1.1 - it.z) * a), q) : vec3(0, 0, 0)
    const k = -camera.kick * .2 * h, sx = (camera.sway.x * .0015 + side) * h
    const sy = (camera.sway.y * .0013 - up - Math.min(.06, Math.max(0, -v.y) * .004)) * h - (w.scoped && !it ? 3 : 0)
    this.root.position.set(p.x + f.x * k + r.x * sx + u.x * sy + o.x, p.y + f.y * k + r.y * sx + u.y * sy + o.y, p.z + f.z * k + r.z * sx + u.z * sy + o.z)
    this.root.rotationQuaternion.set(q.x, q.y, q.z, q.w)
    this.pose(time)
  }

  /** the muzzle flash, the slide, bolt or pump working, skyshot's swing and stab poses on a blade, and an empty rpg tube until the reload lands */
  pose = (time: number) => {
    const w = this.current, m = this.models[w.name], blade = find(m, 'blade'), round = find(m, 'round'), flash = find(m, 'flash')
    if (flash) setMeshVisible(flash, time - w.last < .06)
    const part = PARTS[w.name], node = part && find(m, part[0])
    if (node) {
      if (!rest.has(node)) rest.set(node, node.position.z)
      const [, len, back, worked] = part, u = Math.min(1, (time - w.last) / len)
      node.position.z = rest.get(node)! - (worked ? Math.sin(u * Math.PI) : 1 - u) * back
    }
    if (round) { const s = w.mag ? 1 : 0; round.scaling.set(s, s, s) }
    if (!blade) return
    const lunged = w instanceof MeleeWeapon ? w.lunged : -Infinity
    const swing = Math.min(1, (time - w.last) / SWING), stab = Math.min(1, (time - lunged) / SWING)
    const env = Math.sin(swing * Math.PI), sw = Math.sin(swing * 2 * Math.PI), st = Math.sin(stab * Math.PI)
    if (w.name == 'fists') blade.rotation.set(-env * .2, 0, 0), blade.position.set(-env * .12, env * .04, env * .35)
    else blade.rotation.set(env * .2 - st * .25, sw * .3, env * .4), blade.position.set(sw * .3, env * .04, env * .1 + st * .35)
  }
}
