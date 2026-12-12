// fists and blades: a swing at whatever's in range and in the cone, and with a blade a lunge on right click
import { addVec3, dotVec3, lengthVec3, scaleVec3, subtractVec3, vec3 } from '@babylonjs/lite'
import { Enemy } from '../entity/enemy'
import { blocked } from '../entity/enemy/drone'
import { dealt } from '../game/feedback'
import { Weapon } from './weapon'

// a lunge costs this much energy
const LUNGE = 40

export class MeleeWeapon extends Weapon {
  lunged = -Infinity

  wantsReload() { return false }

  /** hit every enemy in range and in the cone that isn't behind an island, harder the faster you're going */
  fire() {
    const { player, camera, gun } = this, { range, cone } = gun.melee!, eye = camera.eyePos(), f = camera.dir()
    camera.feel(gun)
    const dmg = gun.dmg + 3 * lengthVec3(player.vel)
    for (const e of [...player.game.entities]) {
      if (!(e instanceof Enemy) || e.health <= 0) continue
      const d = subtractVec3(e.pos, eye), l = lengthVec3(d)
      if (l < range + e.radius && dotVec3(d, f) / l > cone && !blocked(player.game, eye, addVec3(eye, scaleVec3(d, Math.max(0, l - .6) / l)))) dealt(e, dmg, false), e.hurt(dmg, eye)
    }
  }

  /** right click with a blade: your speed, keep of it plus 8, turned along the view */
  alt() {
    const { player, camera, game } = this, lunge = this.gun.melee!.lunge
    if (!lunge || !game.input.pressed.has('Mouse2') || game.time - this.lunged < lunge.gap || player.energy < LUNGE) return
    const v = scaleVec3(camera.dir(), lengthVec3(player.vel) * lunge.keep + 8)
    player.energy -= LUNGE
    this.lunged = game.time
    player.vel = vec3(v.x, v.y * .8, v.z)
    player.grounded = false
    camera.feel({ fov: .5 })
  }
}
