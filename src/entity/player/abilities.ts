import { vec3 } from '@babylonjs/lite'
import { Ability } from '../ability'
import { Player } from './index'
import { Input } from '../../interface/input'
import { Camera } from './camera'

export class Jump extends Ability {
  hasDouble = false
  lastGrounded = 0
  coyote = 0.12
  velocity = 10 
  cooldown = this.coyote
  
  tick() {
    const input = this.owner.abilities.input as Input
    if (this.owner.grounded) {
      this.lastGrounded = performance.now()
      this.hasDouble = true
    }
    if (input.pressed.has('Space')) this.useSafe()
  }

  use() {
    const air = !this.owner.grounded && performance.now() - this.lastGrounded >= this.coyote * 1000
    if (air && !this.hasDouble) return
    if (air) this.hasDouble = false
    this.owner.vel = vec3(this.owner.vel.x, this.velocity, this.owner.vel.z)
  }
}

export class Dash extends Ability {
  speed = 8

  tick() {
    const input = this.owner.abilities.input as Input
    if (input.pressed.has('ShiftLeft')) this.useSafe()
  }
  
  use() {
    const input = this.owner.abilities.input as Input
    const camera = this.owner.abilities.camera as Camera
    const { x, z } = input.moveInput()
    const f = camera.forward(), r = camera.right()
    const dx = x || z ? f.x * z + r.x * x : f.x
    const dz = x || z ? f.z * z + r.z * x : f.z
    this.owner.vel = vec3(dx * this.speed, Math.max(this.owner.vel.y, 0), dz * this.speed)
  }
}

export class Movement extends Ability {
  cooldown = 0

  groundVel = 12
  groundDrag = 36
  
  airProportional = 1.2
  airBase = 6.0
  gravity = 20

  tick(dt: number) {
    const p = this.owner as Player
    const input = p.abilities.input as Input
    const camera = p.abilities.camera as Camera
    const { x, z } = input.moveInput()
    const f = camera.forward(), r = camera.right()
    const wx = f.x * z + r.x * x
    const wz = f.z * z + r.z * x

    if (p.grounded) {
      const dx = wx * this.groundVel - p.vel.x, dz = wz * this.groundVel - p.vel.z
      const d = Math.hypot(dx, dz), step = this.groundDrag * dt, k = d > step ? step / d : 1
      p.vel.x += dx * k
      p.vel.z += dz * k
      return
    }

    const h0 = Math.hypot(p.vel.x, p.vel.z)
    const steer = this.airBase + this.airProportional * h0
    p.vel.x += wx * steer * dt
    p.vel.z += wz * steer * dt
    const h = Math.hypot(p.vel.x, p.vel.z), cap = Math.max(this.groundVel, h0)
    if (h > cap) p.vel.x *= cap / h, p.vel.z *= cap / h
    p.vel.y -= this.gravity * dt
  }
}
