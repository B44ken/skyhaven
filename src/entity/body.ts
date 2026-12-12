import { CharacterSupportedState, vec3 } from '@babylonjs/lite'
import { Ability } from './ability'
import type { CapsuleHitbox } from './hitbox'

export class Character extends Ability {
  tick(dt: number) {
    const { cc } = this.owner.hitbox as CapsuleHitbox
    const probe = cc.checkSupport(dt, vec3(0, -1, 0))
    this.owner.grounded = probe.supportedState == CharacterSupportedState.SUPPORTED
    cc.setVelocity(this.owner.vel)
    cc.integrate(dt, probe, vec3(0, 0, 0))
    Object.assign(this.owner.pos, cc.getPosition())
  }
}