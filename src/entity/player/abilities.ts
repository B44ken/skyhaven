import { Ability } from '../ability'
import type { Player } from './index'
import type { Camera } from './camera'
import type { CapsuleHitbox } from '../hitbox'
import { skill } from '../../game/save'
import { nearest, probe } from '../../game/space'
import { PhysicsShapeType, vec3, type PhysicsShape } from '@babylonjs/lite'

/** a wall jump on a wall, else a ground jump, a little coyote time off ledges, then one air jump (back on landing or a kill) */
export class Jump extends Ability {
  cooldown = 0
  speed = 9
  coyote = 0
  canDouble = false

  tick(dt: number) {
    const p = this.owner
    this.coyote = p.grounded ? .12 : Math.max(0, this.coyote - dt)
    if (p.grounded || (p.abilities.movement as Movement).wallrun.wall) this.canDouble = true
    if (p.game.input.pressed.has('Space')) this.useSafe()
  }

  use() {
    const p = this.owner
    if ((p.abilities.movement as Movement).wallrun.jump()) return
    if (!p.grounded && this.coyote <= 0) {
      if (!this.canDouble) return
      this.canDouble = false
    }
    p.vel.y = this.speed + skill('jump boost')
    p.grounded = false
    this.coyote = 0
  }
}

/** a push along where the keys point; costs energy, and ground grip is off while it lasts */
export class Dash extends Ability {
  cooldown = 1
  speed = 3.8
  cost = 50
  active = () => this.owner.game.time - this.lastUsed < .25

  tick() {
    const p = this.owner as Player
    if (p.game.input.pressed.has('ShiftLeft') && p.energy >= this.cost && this.useSafe()) p.energy -= this.cost
  }

  use() {
    const p = this.owner, d = (p.abilities.movement as Movement).dir, s = this.speed + 1.4 * skill('dash boost')
    p.vel.x += d.x * s
    p.vel.z += d.z * s
    ;(p.abilities.camera as Camera).feel({ fov: .5 })
  }
}

/** skyshot's tuning: crisp ground grip, air steering that turns well at speed but only grows speed slowly */
export class Movement extends Ability {
  cooldown = 0
  groundSpeed = 10
  groundAccel = 60
  friction = 30
  airAccel = 26
  airSteer = 1.4
  airBoost = .8
  gravity = 20
  /** where the keys point, flat, or facing when none are held: where a dash goes */
  dir = { x: 0, z: -1 }
  wallrun = new Wallrun(this.owner as Player)

  tick(dt: number) {
    const p = this.owner as Player, v = p.vel, camera = p.abilities.camera as Camera
    const { x, z } = p.game.input.moveInput(), f = camera.forward(), r = camera.right()
    let wx = f.x * z + r.x * x, wz = f.z * z + r.z * x
    const l = Math.hypot(wx, wz), wish = l > .1
    if (wish) wx /= l, wz /= l
    this.dir = wish ? { x: wx, z: wz } : f
    if (!this.wallrun.step(dt, wish)) v.y -= this.gravity * dt

    const hs = Math.hypot(v.x, v.z)
    if (p.grounded && !(p.abilities.dash as Dash).active()) {
      const dx = wx * this.groundSpeed - v.x, dz = wz * this.groundSpeed - v.z
      const d = Math.hypot(dx, dz), step = (wish ? this.groundAccel : this.friction) * dt, k = d > step ? step / d : 1
      v.x += dx * k
      v.z += dz * k
    } else if (wish && !this.wallrun.wall) {
      const steer = this.airAccel + this.airSteer * hs, cap = Math.max(this.groundSpeed, hs + this.airBoost * dt)
      v.x += wx * steer * dt
      v.z += wz * steer * dt
      const h = Math.hypot(v.x, v.z)
      if (h > cap) v.x *= cap / h, v.z *= cap / h
    }
  }
}

/** run along any island side while airborne, holding a direction and fast enough; jump off it */
export class Wallrun {
  minSpeed = 10
  duration = 1.55
  gravity = 4.8
  fallMax = 2.1
  push = 7.4
  up = 8.9
  snap = .18
  /** outward normal of the wall you're on */
  wall: { x: number, z: number } | null = null
  time = 0
  /** no re-sticking right after a wall jump */
  lock = 0
  /** the wall face your last run began on and how long ago: no re-sticking to it for .8s (ground resets) */
  first: string | null = null
  since = 0

  constructor(public p: Player) {}

  /** true while on a wall, where wall gravity replaces normal gravity */
  step(dt: number, wish: boolean) {
    const p = this.p, v = p.vel, c = this.contact(), n = c?.n
    this.lock = Math.max(0, this.lock - dt)
    this.since += dt
    if (p.grounded) this.first = null
    // speed along the wall, not into it: running at a wall head-on doesn't stick
    const ts = n ? -n.z * v.x + n.x * v.z : 0, on = this.wall
    this.wall = !p.grounded && n && wish && Math.abs(ts) > this.minSpeed && this.lock <= 0 && this.time < this.duration
      && (on || c!.b != this.first || this.since >= .8) ? n : null
    if (!this.wall) {
      if (p.grounded) this.time = 0
      return false
    }
    if (!on) this.first = c!.b, this.since = 0
    this.time += dt
    const k = Math.min(1, 18 * dt)
    v.x += (-this.wall.z * ts - v.x) * k
    v.z += (this.wall.x * ts - v.z) * k
    v.y = Math.max(v.y - this.gravity * dt, -this.fallMax)
    return true
  }

  /** kick off the wall; false if you're not on one */
  jump() {
    const w = this.wall, v = this.p.vel
    if (!w) return false
    v.x += w.x * this.push
    v.z += w.z * this.push
    v.y = this.up
    this.wall = null
    this.time = 0
    this.lock = .22
    return true
  }

  /** the capsule from just over your feet to just under your head, so the ground you stand on isn't a wall */
  band?: PhysicsShape

  /** outward normal of the nearest wall within reach of the capsule, and which face it is; floors and ceilings don't count */
  contact() {
    const { radius: r, height: h } = this.p.hitbox as CapsuleHitbox, p = this.p.pos, y0 = p.y - h / 2 + .18, y1 = p.y + h / 2 - .12, half = (y1 - y0) / 2 - r
    this.band ??= probe(this.p.game, PhysicsShapeType.CAPSULE, { pointA: vec3(0, -half, 0), pointB: vec3(0, half, 0), radius: r })
    const hit = nearest(this.p.game, this.band, vec3(p.x, (y0 + y1) / 2, p.z), this.snap)
    if (!hit) return null
    const { normal: n, point: q } = hit, l = Math.hypot(n.x, n.z)
    if (Math.abs(n.y) > .5 || l < 1e-3) return null
    const x = n.x / l, z = n.z / l
    // ponytail: a face is its direction and offset, so going round a corner counts as a new wall
    return { n: { x, z }, b: `${x.toFixed(2)} ${z.toFixed(2)} ${Math.round(q.x * x + q.z * z)}` }
  }
}
