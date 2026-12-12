// the rpg: a rocket from the muzzle at whatever the crosshair is on
import { addVec3, crossVec3, normalizeVec3, physicsRaycast, scaleVec3, subtractVec3, vec3 } from '@babylonjs/lite'
import { Rocket } from './rocket'
import { Weapon } from './weapon'

export class ProjectileWeapon extends Weapon {
  fire() {
    const { game, camera } = this, eye = camera.eyePos()
    this.mag--
    const f = camera.dir(), r = vec3(Math.cos(camera.yaw), 0, Math.sin(camera.yaw)), u = crossVec3(r, f)
    const ray = physicsRaycast(game.device.physics, addVec3(eye, f), addVec3(eye, scaleVec3(f, 400)), { shouldHitTriggers: true })
    const aim = ray.hasHit ? ray.hitPoint : addVec3(eye, scaleVec3(f, 400))
    const muzzle = addVec3(eye, addVec3(scaleVec3(f, .9), addVec3(scaleVec3(r, .25), scaleVec3(u, -.2))))
    camera.feel({ kick: 1, shake: .25, fov: .3 })
    game.add(new Rocket(game, { pos: muzzle, dir: normalizeVec3(subtractVec3(aim, muzzle)) }))
  }
}
