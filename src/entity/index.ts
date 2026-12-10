import { vec3, SceneNode, createTransformNode, addVec3, scaleVec3, addToScene, removeFromScene, physicsRaycast } from '@babylonjs/lite'
import type { Ability } from './ability'
import { Hitbox, SphereHitbox } from './hitbox'
import { Game } from '../game'

export class ManagedNode {
  root: SceneNode
  spinner: SceneNode

  constructor(public owner: Entity) {
    this.root = createTransformNode(owner.constructor.name)
    this.root.position.set(owner.pos.x, owner.pos.y, owner.pos.z)
    this.spinner = createTransformNode('spin')
    this.root.children = [this.spinner]
  }

  child = (mesh: SceneNode) => this.spinner.children.push(mesh)

  tick(_dt = 0) {
    this.root.rotation.set(this.owner.rot.x, this.owner.rot.y, this.owner.rot.z)
    this.root.position.set(this.owner.pos.x, this.owner.pos.y, this.owner.pos.z)
  }
}

export class Entity {
  static = false
  grounded = false
  health = 1
  pos = vec3(0, 0, 0)
  vel = vec3(0, 0, 0)
  rot = vec3(0, 0, 0)
  node!: ManagedNode
  hitbox?: Hitbox
  abilities: Record<string, Ability> = {}

  constructor(public game: Game, props: Record<string, any>) {
    Object.assign(this, props)
  }

  tick(dt: number) {
    const bottom = this.pos.y - (this.hitbox?.bottom() ?? 1)
    this.grounded = physicsRaycast(this.game.device.physics,
      vec3(this.pos.x, bottom + 0.01, this.pos.z),
      vec3(this.pos.x, bottom - 0.15, this.pos.z)).hasHit
    this.pos = addVec3(this.pos, scaleVec3(this.vel, dt))
    Object.values(this.abilities).forEach(a => a.tick(dt))
    if(this.health <= 0) this.die()
    this.node?.tick(dt)
  }

  die = () => this.remove()

  add = () => {
    if (!this.node) return
    addToScene(this.game.device.scene, this.node.root)
    if (!this.static) this.hitbox = new SphereHitbox(this)
  }

  dispose = () => {
    this.hitbox?.dispose()
    if (this.node) removeFromScene(this.game.device.scene, this.node.root)
  }

  remove = () => this.game.remove(this)
}

export const registry: Record<string, new (game: Game, props: any) => Entity> = {}