import { Ability } from '../ability'
import type { Player } from './index'
import type { Camera } from './camera'

/** a ground jump, a little coyote time off ledges, then one air jump (back on landing or a kill) */
export class Jump extends Ability {
  cooldown = 0
  speed = 9
  coyote = 0
  canDouble = false

  tick(dt: number) {
    const p = this.owner
    this.coyote = p.grounded ? .12 : Math.max(0, this.coyote - dt)
    if (p.grounded) this.canDouble = true
    if (p.game.input.pressed.has('Space')) this.useSafe()
  }

  use() {
    const p = this.owner
    if (!p.grounded && this.coyote <= 0) {
      if (!this.canDouble) return
      this.canDouble = false
    }
    p.vel.y = this.speed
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
    const p = this.owner, d = (p.abilities.movement as Movement).dir
    p.vel.x += d.x * this.speed
    p.vel.z += d.z * this.speed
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

  tick(dt: number) {
    const p = this.owner as Player, v = p.vel, camera = p.abilities.camera as Camera
    const { x, z } = p.game.input.moveInput(), f = camera.forward(), r = camera.right()
    let wx = f.x * z + r.x * x, wz = f.z * z + r.z * x
    const l = Math.hypot(wx, wz), wish = l > .1
    if (wish) wx /= l, wz /= l
    this.dir = wish ? { x: wx, z: wz } : f
    v.y -= this.gravity * dt

    const hs = Math.hypot(v.x, v.z)
    if (p.grounded && !(p.abilities.dash as Dash).active()) {
      const dx = wx * this.groundSpeed - v.x, dz = wz * this.groundSpeed - v.z
      const d = Math.hypot(dx, dz), step = (wish ? this.groundAccel : this.friction) * dt, k = d > step ? step / d : 1
      v.x += dx * k
      v.z += dz * k
    } else if (wish) {
      const steer = this.airAccel + this.airSteer * hs, cap = Math.max(this.groundSpeed, hs + this.airBoost * dt)
      v.x += wx * steer * dt
      v.z += wz * steer * dt
      const h = Math.hypot(v.x, v.z)
      if (h > cap) v.x *= cap / h, v.z *= cap / h
    }
  }
}
