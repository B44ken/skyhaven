// skyshot's rpg round: flies straight at 45 m/s and goes off on an island or an enemy, launching you like any blast
import { addToScene, addVec3, lengthVec3, normalizeVec3, scaleVec3, subtractVec3, vec3, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../game'
import { Entity, ManagedNode } from '../entity'
import { blocked } from '../entity/enemy/drone'
import { kill, knock } from '../entity/blast'
import { model } from '../render/models'
import { dealt } from '../game/feedback'

const SPEED = 45, RADIUS = 6, FORCE = 12, DAMAGE = 150

class RocketNode extends ManagedNode {
  constructor(owner: Rocket) {
    super(owner)
    this.child(model('rocket'))
  }
}

export class Rocket extends Entity {
  life = 4
  node: ManagedNode = new RocketNode(this)
  add = () => addToScene(this.game.device.scene, this.node.root)

  constructor(game: Game, props: { pos: Vec3, dir: Vec3 }) {
    super(game, { pos: props.pos, vel: scaleVec3(props.dir, SPEED) })
    this.rot = vec3(-Math.asin(props.dir.y), Math.atan2(props.dir.x, props.dir.z), 0)
  }

  tick(dt: number) {
    const next = addVec3(this.pos, scaleVec3(this.vel, dt))
    const hit = this.game.entities.some(e => e.blast && e.health > 0 && lengthVec3(subtractVec3(e.pos, next)) < e.radius + .3)
    if (hit || blocked(this.game, this.pos, next)) return this.boom()
    if ((this.life -= dt) <= 0) return this.remove()
    this.pos = next
    this.node.tick()
  }

  /** knock the player, then hurt and push every enemy in reach; kills chain as player kills */
  boom = () => {
    const { game, pos } = this
    this.remove()
    game.boom(pos, RADIUS * .5)
    knock(game, pos, RADIUS, true)
    for (const e of [...game.entities]) {
      if (!e.blast || e.health <= 0) continue
      const q = subtractVec3(e.pos, pos), d = lengthVec3(q)
      if (d >= RADIUS + e.radius) continue
      const fall = 1 - Math.max(0, d - e.radius) / RADIUS
      if ('impulse' in e) e.impulse = addVec3(e.impulse as Vec3, scaleVec3(d > .05 ? normalizeVec3(q) : vec3(0, 1, 0), FORCE * fall))
      dealt(e, DAMAGE * fall, false)
      if ((e.health -= DAMAGE * fall) <= 0) kill(e, true)
    }
  }
}
