// skyshot's fliers and what they share: chasing with a soft spacing, ramming, and leading bolts
import { addToScene, addVec3, lengthVec3, normalizeVec3, scaleVec3, subtractVec3, vec3, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../../game'
import { Entity, ManagedNode, registry } from '../index'
import { Ability } from '../ability'
import { find, model } from '../../render/models'

const cap = (v: Vec3, max: number) => { const l = lengthVec3(v); return l > max ? scaleVec3(v, max / l) : v }

/** Does the segment a..b pass through an island? */
export const blocked = (game: Game, a: Vec3, b: Vec3) => game.solids.some(({ min, max }) => {
  let t0 = 0, t1 = 1
  for (const k of ['x', 'y', 'z'] as const) {
    const d = b[k] - a[k]
    if (Math.abs(d) < 1e-9) { if (a[k] < min[k] || a[k] > max[k]) return false; continue }
    const u = (min[k] - a[k]) / d, v = (max[k] - a[k]) / d
    t0 = Math.max(t0, Math.min(u, v))
    t1 = Math.min(t1, Math.max(u, v))
    if (t0 > t1) return false
  }
  return true
})

/** Sphere of radius r against the player's upright capsule. */
const touching = (e: Entity, r: number) => {
  const p = e.game.player
  if (!p) return false
  const d = subtractVec3(p.pos, e.pos), { radius, height } = p.hitbox
  d.y = Math.max(Math.abs(d.y) - (height / 2 - radius), 0)
  return lengthVec3(d) <= r
}

class BoltNode extends ManagedNode {
  constructor(owner: Bolt) {
    super(owner)
    this.child(model('bolt'))
  }
}

/** a turret's shot: hurts the player on contact, fizzles on an island */
export class Bolt extends Entity {
  life = 3
  node: ManagedNode = new BoltNode(this)
  add = () => addToScene(this.game.device.scene, this.node.root)

  constructor(game: Game, props: { pos: Vec3, vel: Vec3 }) {
    super(game, props)
    this.rot = vec3(-Math.asin(this.vel.y / 15), Math.atan2(this.vel.x, this.vel.z), 0)
  }

  tick(dt: number) {
    const p = this.game.player, next = addVec3(this.pos, scaleVec3(this.vel, dt))
    if (p && lengthVec3(subtractVec3(next, p.pos)) < 1) return p.hurt(20, this.pos), this.remove()
    if (blocked(this.game, this.pos, next) || (this.life -= dt) <= 0) return this.remove()
    this.pos = next
    this.node.tick()
  }
}

/** a bolt at where the player will be, half a flight from now, when it's in range and sees them */
export class BoltTurret extends Ability {
  constructor(owner: Entity, public range: number, every: number) {
    super(owner)
    this.cooldown = every
    this.lastUsed = owner.game.time - every + .5 + Math.random() // not the instant it spawns
  }

  tick() {
    const p = this.owner.game.player
    if (p && lengthVec3(subtractVec3(p.eye(), this.owner.pos)) < this.range && !blocked(this.owner.game, this.owner.pos, p.eye())) this.useSafe()
  }

  use() {
    const e = this.owner, p = e.game.player!, to = subtractVec3(p.eye(), e.pos), d = lengthVec3(to)
    const at = addVec3(p.eye(), scaleVec3(p.vel, d / 15 * .5)), dir = normalizeVec3(subtractVec3(at, e.pos))
    e.game.add(new Bolt(e.game, { pos: addVec3(e.pos, scaleVec3(dir, e.radius + .3)), vel: scaleVec3(dir, 15) }))
  }
}

/** rams you on touch, then bounces off */
export class Contact extends Ability<Flier> {
  cooldown = .5
  constructor(owner: Flier, public damage: number) { super(owner) }

  tick() { if (touching(this.owner, this.owner.reach)) this.useSafe() }

  use() {
    const e = this.owner, p = e.game.player!, away = normalizeVec3(subtractVec3(e.pos, p.pos))
    p.hurt(this.damage, e.pos)
    e.pos = addVec3(e.pos, scaleVec3(away, 2))
    e.impulse = addVec3(e.impulse, scaleVec3(away, 4))
  }
}

/** hovers by home; inside the leash (anywhere, when it hunts) closes in on the player, keeping its distance from others */
export class Chase extends Ability<Flier> {
  home = { ...this.owner.pos }
  phase = Math.random() * 7

  tick(dt: number) {
    const e = this.owner, p = e.game.player, t = e.game.time
    if (!p) return
    const pe = p.eye(), fx = pe.x - this.home.x, fz = pe.z - this.home.z, range = Math.hypot(fx, fz)
    const target = vec3(this.home.x, this.home.y + Math.sin(t * 1.7 + this.phase) * .35, this.home.z)
    if ((e.hunts || range < e.leash + 9 && Math.abs(pe.y - this.home.y) < 18) && range > .01) {
      const reach = e.hunts ? range : Math.min(e.leash, range)
      target.x += fx / range * reach
      target.z += fz / range * reach
      target.y = pe.y
    }
    // a soft push away from other fliers inside 10m, so a group spreads instead of stacking
    let want = cap(scaleVec3(subtractVec3(target, e.pos), 1.4), e.speed)
    for (const n of e.game.entities) if (n != e && n instanceof Flier) {
      const q = subtractVec3(e.pos, n.pos), l = lengthVec3(q)
      if (l > .01 && l < 10) want = addVec3(want, scaleVec3(q, e.speed * 2.6 * (10 - l) / 10 / l))
    }
    e.vel = cap(addVec3(e.vel, cap(subtractVec3(cap(want, e.speed), e.vel), (5 + e.speed * 3) * dt)), e.speed)
    e.impulse = scaleVec3(cap(e.impulse, 16), Math.exp(-3.4 * dt))
    e.pos = addVec3(e.pos, scaleVec3(e.impulse, dt))
    this.unstick()
    if (!e.tilts) return
    const d = subtractVec3(pe, e.pos)
    e.rot = vec3(Math.sin(t + this.phase) * .12 + e.vel.z * .05, Math.atan2(-d.x, -d.z), -e.vel.x * .05)
  }

  /** out of any island it's sunk into, and no more velocity into it */
  unstick() {
    const e = this.owner, r = e.radius - .05
    for (const { min, max } of e.game.solids) {
      const n = vec3(Math.min(Math.max(e.pos.x, min.x), max.x), Math.min(Math.max(e.pos.y, min.y), max.y), Math.min(Math.max(e.pos.z, min.z), max.z))
      const d = subtractVec3(e.pos, n), l = lengthVec3(d)
      if (l >= r || l < 1e-5) continue
      const u = scaleVec3(d, 1 / l)
      e.pos = addVec3(e.pos, scaleVec3(u, r - l))
      for (const k of ['vel', 'impulse'] as const) {
        const into = e[k].x * u.x + e[k].y * u.y + e[k].z * u.z
        if (into < 0) e[k] = subtractVec3(e[k], scaleVec3(u, into))
      }
    }
  }
}

class FlierNode extends ManagedNode {
  rotors: ReturnType<typeof find>[]
  constructor(owner: Flier, size: number) {
    super(owner)
    const m = model('drone')
    m.scaling.set(size, size, size)
    this.child(m)
    this.rotors = [0, 1, 2, 3].map(i => find(m, `rotor${i}`))
  }

  tick() {
    const t = this.owner.game.time
    this.rotors.forEach((r, i) => r?.rotation.set(0, t * 34 * (i % 2 ? 1 : -1) + i, 0))
    super.tick()
  }
}

export class Flier extends Entity {
  impulse = vec3(0, 0, 0)
  leash = 32
  speed = 14
  /** touch range for a ram: from its centre to your capsule */
  reach = 1.2
  /** leans into its flight and turns to face you */
  tilts = true
}

/** quick and fragile: chases you down and rams */
export class Drone extends Flier {
  blast = 1
  health = 80
  radius = .75
  scrap = 1
  node: ManagedNode = new FlierNode(this, 1)
  abilities: Record<string, Ability> = { chase: new Chase(this), contact: new Contact(this, 50) }
}

/** heavy gunship: a big slow drone that soaks damage, rams hard and lobs bolts */
export class Brute extends Flier {
  blast = 1.6
  health = 320
  radius = 1.4
  scrap = 5
  leash = 40
  speed = 8
  reach = 2.2
  node: ManagedNode = new FlierNode(this, 1.9)
  abilities: Record<string, Ability> = { chase: new Chase(this), contact: new Contact(this, 45), turret: new BoltTurret(this, 36, 2.2) }
}

registry.Drone = Drone
registry.Brute = Brute
