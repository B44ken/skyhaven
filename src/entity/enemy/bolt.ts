// skyshot's turret shots: a bolt flies straight, hurts the player on contact and fizzles on an island
import { addVec3, lengthVec3, normalizeVec3, scaleVec3, subtractVec3, vec3, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../../game'
import { Entity, ManagedNode } from '../index'
import type { Enemy } from './index'
import { Ability } from '../ability'
import { model } from '../../render/models'
import { clear } from '../../game/space'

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

  constructor(game: Game, props: { pos: Vec3, vel: Vec3 }) {
    super(game, props)
    this.rot = vec3(-Math.asin(this.vel.y / 15), Math.atan2(this.vel.x, this.vel.z), 0)
  }

  tick(dt: number) {
    const p = this.game.player, next = addVec3(this.pos, scaleVec3(this.vel, dt))
    if (p && lengthVec3(subtractVec3(next, p.pos)) < 1) return p.hurt(20, this.pos), this.remove()
    if (!clear(this.game, this.pos, next) || (this.life -= dt) <= 0) return this.remove()
    this.pos = next
    this.node.tick()
  }
}

/** a bolt at where the player will be, half a flight from now, when it's in range and sees them */
export class BoltTurret extends Ability<Enemy> {
  constructor(owner: Enemy, public range: number, every: number) {
    super(owner)
    this.cooldown = every
    this.lastUsed = owner.game.time - every + .5 + Math.random() // not the instant it spawns
  }

  tick() {
    const p = this.owner.game.player
    if (p && lengthVec3(subtractVec3(p.eye(), this.owner.pos)) < this.range && clear(this.owner.game, this.owner.pos, p.eye())) this.useSafe()
  }

  use() {
    const e = this.owner, p = e.game.player!, to = subtractVec3(p.eye(), e.pos), d = lengthVec3(to)
    const at = addVec3(p.eye(), scaleVec3(p.vel, d / 15 * .5)), dir = normalizeVec3(subtractVec3(at, e.pos))
    e.game.add(new Bolt(e.game, { pos: addVec3(e.pos, scaleVec3(dir, e.radius + .3)), vel: scaleVec3(dir, 15) }))
  }
}
