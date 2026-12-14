// a blast's flash: a hot ball that swells to the blast's reach and fades over LIFE s
import { addToScene, createSphere, createStandardMaterial, vec3, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../game'
import { Entity, ManagedNode } from './index'

const LIFE = .35

class BoomNode extends ManagedNode {
  ball
  constructor(owner: Boom) {
    super(owner)
    this.ball = createSphere(owner.game.device.engine, { diameter: 2, segments: 12 })
    this.ball.material = Object.assign(createStandardMaterial(), { diffuseColor: [1, .55, .2], emissiveColor: [1, .62, .25], disableLighting: true, alpha: .8 })
    this.child(this.ball)
  }
}

export class Boom extends Entity {
  // ticked, but nothing to shoot
  add = () => addToScene(this.game.device.scene, this.node.root)
  age = 0
  r: number
  node: BoomNode

  constructor(game: Game, props: { pos: Vec3, r: number }) {
    super(game, { pos: vec3(props.pos.x, props.pos.y, props.pos.z) })
    this.r = props.r
    this.node = new BoomNode(this)
  }

  tick(dt: number) {
    const u = (this.age += dt) / LIFE, s = this.r * (.3 + .7 * Math.sqrt(Math.min(u, 1)))
    if (u >= 1) return this.remove()
    this.node.spinner.scaling.set(s, s, s)
    ;(this.node.ball.material as { alpha: number }).alpha = .8 * (1 - u)
    this.node.tick()
  }
}
