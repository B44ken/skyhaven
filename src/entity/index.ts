import { vec3, type Vec3, SceneNode, createTransformNode, addVec3, scaleVec3, addToScene, removeFromScene } from '@babylonjs/lite'
import type { Ability } from './ability'
import { Hitbox, SphereHitbox } from './hitbox'
import type { Game } from '../game'
import { kill } from './blast'
import { Bar } from './bar'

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
  radius = 1
  scrap = 0
  /** A head sphere, lift above pos: shots there count double. */
  head?: { lift: number, r: number }
  /** kill-blast size (x6m); none for anything that shouldn't go off */
  blast = 0
  /** sent by a beacon: comes after you from farther, with no home to stay near */
  hunts = false
  pos = vec3(0, 0, 0)
  vel = vec3(0, 0, 0)
  rot = vec3(0, 0, 0)
  node!: ManagedNode
  hitbox?: Hitbox
  bar?: Bar
  /** its entry in the world file, if it came from there */
  from?: { type: string }
  abilities: Record<string, Ability> = {}

  constructor(public game: Game, props: Record<string, any>) {
    Object.assign(this, props)
  }

  tick(dt: number) {
    this.pos = addVec3(this.pos, scaleVec3(this.vel, dt))
    Object.values(this.abilities).forEach(a => a.tick(dt))
    if (this.health <= 0) return kill(this, true)
    this.bar?.tick()
    this.node?.tick(dt)
  }

  hurt = (n: number, _from?: Vec3) => { this.health -= n }

  die = () => this.remove()

  add = () => {
    if (!this.node) return
    addToScene(this.game.device.scene, this.node.root)
    if (!this.static) this.hitbox = new SphereHitbox(this, this.radius)
    // enemies (anything that goes off) show their health once hurt
    if (this.blast && isFinite(this.health) && this.health > 1) this.bar = new Bar(this)
  }

  dispose = () => {
    this.hitbox?.dispose()
    this.bar?.dispose()
    if (this.node) removeFromScene(this.game.device.scene, this.node.root)
  }

  remove = () => this.game.remove(this)
}

/** lift: how far its centre stands over the ground, for anything placed on it */
export const registry: Record<string, (new (game: Game, props: any) => Entity) & { lift?: number }> = {}