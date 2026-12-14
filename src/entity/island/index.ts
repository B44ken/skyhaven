import { createBox, createPhysicsBody, createPhysicsShape, createStandardMaterial, PhysicsMotionType, PhysicsShapeType, setPhysicsBodyShape, setPhysicsShapeMaterial, vec3, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../../game'
import { Entity, ManagedNode, registry } from '../index'

class IslandNode extends ManagedNode {
  constructor(owner: Island) {
    super(owner)
    const [width, height, depth] = owner.props.size
    const mesh = createBox(owner.game.device.engine, { width, height, depth })
    mesh.material = Object.assign(createStandardMaterial(), { diffuseColor: [.6, .6, .8] })
    this.root.position.set(owner.pos.x, owner.pos.y, owner.pos.z)

    const shape = createPhysicsShape(owner.game.device.physics, {
      type: PhysicsShapeType.BOX, parameters: { extents: vec3(width, height, depth) }
    })
    setPhysicsBodyShape(owner.game.device.physics, createPhysicsBody(owner.game.device.physics, this.root, PhysicsMotionType.STATIC), shape)
    setPhysicsShapeMaterial(owner.game.device.physics, shape, .2, 0)

    this.child(mesh)
  }
}

export class Island extends Entity {
  static = true

  constructor(game: Game, public props: { pos: Vec3, size: number[] }) {
    super(game, props)
    this.node = new IslandNode(this)
    const [w, h, d] = props.size, { x, y, z } = props.pos
    game.solids.push({ min: vec3(x - w / 2, y - h / 2, z - d / 2), max: vec3(x + w / 2, y + h / 2, z + d / 2) })
  }
}

registry.Island = Island
