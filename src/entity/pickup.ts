// skyshot's orbs: bob in place, heal 25 and fill energy on touch, back after RESPAWN seconds
import { addToScene, lengthVec3, setMeshVisible, subtractVec3, vec3, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../game'
import { Entity, ManagedNode, registry } from './index'
import { maxHealth } from './player'
import { find, model } from '../render/models'

const RESPAWN = 10, REACH = 1.4, HEAL = 25

class PickupNode extends ManagedNode {
  ring
  constructor(owner: Pickup) {
    super(owner)
    const m = model('pickup')
    this.ring = find(m, 'ring')
    this.child(m)
  }
}

export class Pickup extends Entity {
  // ticked, but nothing to shoot
  add = () => addToScene(this.game.device.scene, this.node.root)
  back = 0
  phase = Math.random() * 7
  home: Vec3
  node: PickupNode = new PickupNode(this)

  constructor(game: Game, props: { pos: Vec3 }) {
    super(game, props)
    this.home = vec3(this.pos.x, this.pos.y, this.pos.z)
  }

  tick(dt: number) {
    const { game } = this, p = game.player, t = game.time
    if (this.back > 0 && (this.back -= dt) <= 0) setMeshVisible(this.node.root, true)
    if (this.back > 0) return
    this.pos = vec3(this.home.x, this.home.y + Math.sin(t * 2 + this.phase) * .15, this.home.z)
    this.rot = vec3(0, t * 2.4, 0)
    this.node.ring?.rotation.set(Math.PI / 2 + Math.sin(t * 1.3) * .5, 0, t * 1.2)
    this.node.tick()
    if (!p || lengthVec3(subtractVec3(p.pos, this.home)) > REACH + p.hitbox.radius) return
    p.health = Math.min(maxHealth(), p.health + HEAL)
    p.energy = 100
    this.back = RESPAWN
    setMeshVisible(this.node.root, false)
  }
}

registry.Pickup = Pickup
