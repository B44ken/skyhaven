import { CharacterSupportedState, vec3 } from '@babylonjs/lite'
import { Ability } from './ability'
import type { CapsuleHitbox } from './hitbox'

const down = vec3(0, -1, 0)

/** moves the capsule, then reads back what the world left of the velocity */
export class Character extends Ability {
  tick(dt: number) {
    const o = this.owner, { cc } = o.hitbox as CapsuleHitbox, h0 = Math.hypot(o.vel.x, o.vel.z)
    cc.setVelocity(o.vel)
    cc.integrate(dt, cc.checkSupport(dt, down), vec3(0, 0, 0))
    Object.assign(o.pos, cc.getPosition())
    const { x, y, z } = cc.getVelocity(), v = vec3(x, y, z), h1 = Math.hypot(v.x, v.z)
    // the controller may take horizontal speed away, never add it; a wall hit loses the into-wall part again
    const k = h1 > h0 ? h0 / h1 : h1 < h0 * .98 ? h1 / h0 : 1
    v.x *= k, v.z *= k
    o.grounded = cc.checkSupport(dt, down).supportedState == CharacterSupportedState.SUPPORTED && v.y <= 1
    if (o.grounded && v.y < 0) v.y = 0
    o.vel = v
  }
}
