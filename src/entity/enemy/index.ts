// what every enemy shares: a shootable hit sphere, a health bar, a kill blast, knockback, scrap, and coming back home
import { vec3 } from '@babylonjs/lite'
import { Entity } from '../index'
import { SphereHitbox } from '../hitbox'
import { Bar } from '../bar'
import { kill } from '../blast'

/** seconds before a killed world enemy is back at home, as in skyshot */
const RESPAWN = 20

export class Enemy extends Entity {
  scrap = 0
  /** kill-blast size (x6m) */
  blast = 1
  /** A head sphere, lift above pos: shots there count double. */
  head?: { lift: number, r: number }
  /** sent by a beacon: comes after you from farther, with no home to stay near */
  hunts = false
  /** knockback from shots and blasts; only things that fly act on it */
  impulse = vec3(0, 0, 0)
  bar?: Bar
  /** its entry in the world file, if it came from there: it respawns from it */
  from?: { type: string }

  tick(dt: number) {
    super.tick(dt)
    if (this.health <= 0) return kill(this, true)
    this.bar?.tick()
  }

  add() {
    super.add()
    this.hitbox = new SphereHitbox(this, this.radius)
    if (this.health > 1) this.bar = new Bar(this)
  }

  dispose() {
    super.dispose()
    this.bar?.dispose()
  }

  die() {
    const { game, from } = this
    if (from) game.later.push({ at: game.time + RESPAWN, run: () => game.spawn(from) })
    this.remove()
  }
}
