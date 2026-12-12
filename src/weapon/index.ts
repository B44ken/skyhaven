import { addVec3, createTransformNode, crossVec3, decomposeMat4, dotVec3, lengthVec3, normalizeVec3, physicsRaycast, scaleVec3, setMeshVisible, subtractVec3, vec3, type Vec3 } from '@babylonjs/lite'
import { Enemy } from '../entity/enemy'
import type { Camera } from '../entity/player/camera'
import type { Player } from '../entity/player'
import { find, model } from '../render/models'
import { blocked } from '../entity/enemy/drone'
import { commit, save } from '../game/save'
import { guns, type Gun, type GunName } from './guns'
import { WeaponView } from './view'
import { Rocket } from './rocket'
import { dealt } from '../game/feedback'

// bloom wears off at RECOVER rad/s plus PROP of what's built up, so a long spray drains within a reload
const RECOVER = .16, PROP = .8
// a lunge costs this much energy; a swing animates over SWING s
const LUNGE = 40, SWING = .3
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
const unturn = (v: Vec3, q: Quat) => turn(v, { x: -q.x, y: -q.y, z: -q.z, w: q.w })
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
  lunged = -Infinity
  /** 0 at the hip, 1 down the sights: eases over while scoped with a gun that has a rear sight */
  aim = 0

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
  /** guns that zoom scope on right click */
  get scoped() { return !this.reloading && this.gun.zoom > 1 && this.player.game.input.held.has('Mouse2') }
  /** a rear sight to line up; without one a zooming gun has a real scope */
  get irons() { return !!find(this.models[this.name], 'sight') }

  spread = () => (this.gun.spread + this.heat) * (this.scoped ? .5 : 1)

  reload = () => {
    if (!this.reloading && this.mag < this.gun.mag && this.reserve > 0) this.reloading = this.gun.reload
  }

  /** hit every enemy in range and in the cone that isn't behind an island, harder the faster you're going */
  swing = () => {
    const { player, camera, gun } = this, { range, cone } = gun.melee!, eye = camera.eyePos(), f = camera.dir()
    const dmg = gun.dmg + 3 * lengthVec3(player.vel)
    for (const e of [...player.game.entities]) {
      if (!(e instanceof Enemy) || e.health <= 0) continue
      const d = subtractVec3(e.pos, eye), l = lengthVec3(d)
      if (l < range + e.radius && dotVec3(d, f) / l > cone && !blocked(player.game, eye, addVec3(eye, scaleVec3(d, Math.max(0, l - .6) / l)))) dealt(e, dmg, false), e.hurt(dmg, eye)
    }
  }

  /** right click with a blade: your speed, keep of it plus 8, turned along the view */
  lunge = () => {
    const { player, camera } = this, { keep } = this.gun.melee!.lunge!, v = scaleVec3(camera.dir(), lengthVec3(player.vel) * keep + 8)
    player.energy -= LUNGE
    this.lunged = player.game.time
    player.vel = vec3(v.x, v.y * .8, v.z)
    player.grounded = false
    camera.feel({ fov: .5 })
  }

  /** a rocket from the muzzle at whatever the crosshair is on */
  launch = () => {
    const { game } = this.player, { camera } = this, eye = camera.eyePos()
    const f = camera.dir(), r = vec3(Math.cos(camera.yaw), 0, Math.sin(camera.yaw)), u = crossVec3(r, f)
    const ray = physicsRaycast(game.device.physics, addVec3(eye, f), addVec3(eye, scaleVec3(f, 400)), { shouldHitTriggers: true })
    const aim = ray.hasHit ? ray.hitPoint : addVec3(eye, scaleVec3(f, 400))
    const muzzle = addVec3(eye, addVec3(scaleVec3(f, .9), addVec3(scaleVec3(r, .25), scaleVec3(u, -.2))))
    camera.feel({ kick: 1, shake: .25, fov: .3 })
    game.add(new Rocket(game, { pos: muzzle, dir: normalizeVec3(subtractVec3(aim, muzzle)) }))
  }

  fire = () => {
    const { game } = this.player, { gun, camera } = this, eye = camera.eyePos()
    this.last = game.time
    if (gun.melee) return camera.feel(gun), this.swing()
    this.mag--
    if (gun.rocket) return this.launch()
    const f = camera.dir(), r = vec3(Math.cos(camera.yaw), 0, Math.sin(camera.yaw)), u = crossVec3(r, f)
    const spread = this.spread()
    this.heat += gun.bloom
    camera.feel(gun)
    // a headshot pellet counts twice; the nearest pellet on a target sets its range
    const hits = new Map<Enemy, number>(), range = new Map<Enemy, number>(), heads = new Set<Enemy>()
    for (let i = 0; i < gun.pellets; i++) {
      const d = normalizeVec3(addVec3(f, addVec3(scaleVec3(r, tri() * spread), scaleVec3(u, tri() * spread))))
      // enemy hitboxes are triggers, which rays skip unless asked; anything else a ray meets just stops the pellet
      const ray = physicsRaycast(game.device.physics, addVec3(eye, d), addVec3(eye, scaleVec3(d, 600)), { shouldHitTriggers: true })
      let t = ray.hasHit ? ray.hitDistance + 1 : Infinity, e = ray.hasHit ? game.entities.find((e): e is Enemy => e instanceof Enemy && e.hitbox?.body === ray.body) : undefined, head = false
      for (const q of game.entities) if (q instanceof Enemy && q.head) {
        const th = raySphere(eye, d, addVec3(q.pos, vec3(0, q.head.lift, 0)), q.head.r)
        if (th < t) t = th, e = q, head = true
      }
      if (!e) continue
      hits.set(e, (hits.get(e) ?? 0) + (head ? 2 : 1))
      range.set(e, Math.min(range.get(e) ?? Infinity, t))
      if (head) heads.add(e)
    }
    // each pellet nudges what it hits along the shot
    for (const [e, n] of hits) {
      const d = n * gun.dmg * falloff(range.get(e)!)
      e.impulse = addVec3(e.impulse, scaleVec3(f, n * .5))
      dealt(e, d, heads.has(e))
      e.hurt(d)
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
      const lunge = gun.melee?.lunge
      if (lunge && input.pressed.has('Mouse2') && time - this.lunged >= lunge.gap && this.player.energy >= LUNGE) this.lunge()
      if (!gun.melee && (input.pressed.has('KeyR') || !this.mag)) this.reload()
      else if (input.held.has('Mouse0') && time - this.last >= gun.gap) this.fire()
    }
    camera.zoom = this.scoped ? gun.zoom : 1
    this.view.follow(camera.freecam)
    // skyshot's viewmodel feel: kicked back along the view, a walking sway, lag behind the mouse, and a dip while falling
    const f = camera.dir(), r = vec3(-Math.cos(camera.yaw), 0, -Math.sin(camera.yaw)), u = crossVec3(f, r), v = this.player.vel
    const walk = Math.min(1, Math.hypot(v.x, v.z) / 6), side = Math.sin(camera.bobT * .6) * .02 * walk, up = Math.abs(Math.cos(camera.bobT * .6)) * .02 * walk
    // scoped, the rear sight slides onto the view's centre line (sway and bob mostly settle); a real scope drops the gun away
    const sight = find(this.models[this.name], 'sight'), a = this.aim += ((this.scoped && sight ? 1 : 0) - this.aim) * Math.min(1, 14 * dt), h = 1 - a * .85
    let o = vec3(0, 0, 0)
    if (sight && a > .001) {
      // the sight from the gun's root, in the gun's own frame (last frame's matrices, both from the same frame)
      const root = decomposeMat4(this.root.worldMatrix), rel = unturn(subtractVec3(decomposeMat4(sight.worldMatrix).translation, root.translation), root.rotation)
      o = turn(vec3(-rel.x * a, -(rel.y + .03) * a, 0), q)
    }
    const k = -camera.kick * .2 * h, sx = (camera.sway.x * .0015 + side) * h
    const sy = (camera.sway.y * .0013 - up - Math.min(.06, Math.max(0, -v.y) * .004)) * h - (this.scoped && !sight ? 3 : 0)
    this.root.position.set(p.x + f.x * k + r.x * sx + u.x * sy + o.x, p.y + f.y * k + r.y * sx + u.y * sy + o.y, p.z + f.z * k + r.z * sx + u.z * sy + o.z)
    this.root.rotationQuaternion.set(q.x, q.y, q.z, q.w)
    this.pose(time)
  }

  /** the muzzle flash, the slide, bolt or pump working, skyshot's swing and stab poses on a blade, and an empty rpg tube until the reload lands */
  pose = (time: number) => {
    const m = this.models[this.name], blade = find(m, 'blade'), round = find(m, 'round'), flash = find(m, 'flash')
    if (flash) setMeshVisible(flash, time - this.last < .06)
    const part = PARTS[this.name], node = part && find(m, part[0])
    if (node) {
      if (!rest.has(node)) rest.set(node, node.position.z)
      const [, len, back, worked] = part, u = Math.min(1, (time - this.last) / len)
      node.position.z = rest.get(node)! - (worked ? Math.sin(u * Math.PI) : 1 - u) * back
    }
    if (round) { const s = this.mag ? 1 : 0; round.scaling.set(s, s, s) }
    if (!blade) return
    const swing = Math.min(1, (time - this.last) / SWING), stab = Math.min(1, (time - this.lunged) / SWING)
    const env = Math.sin(swing * Math.PI), sw = Math.sin(swing * 2 * Math.PI), st = Math.sin(stab * Math.PI)
    if (this.name == 'fists') blade.rotation.set(-env * .2, 0, 0), blade.position.set(-env * .12, env * .04, env * .35)
    else blade.rotation.set(env * .2 - st * .25, sw * .3, env * .4), blade.position.set(sw * .3, env * .04, env * .1 + st * .35)
  }
}
