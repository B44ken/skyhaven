import { createMeshFromData, createPhysicsBody, createPhysicsShape, createStandardMaterial, PhysicsMotionType, PhysicsShapeType, setPhysicsBodyShape, setPhysicsShapeMaterial, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../../game'
import { island } from '../../terrain'
import { Entity, ManagedNode, registry } from '../index'

// one generated mesh, drawn and collided with as-is
class IslandNode extends ManagedNode {
  constructor(owner: Island) {
    super(owner)
    const { engine, physics } = owner.game.device
    const t = island(owner.props)
    const mesh = createMeshFromData(engine, 'island', t.positions, t.normals, t.indices, undefined, undefined, undefined, t.colors)
    mesh.material = Object.assign(createStandardMaterial(), { diffuseColor: [1, 1, 1], specularColor: [0, 0, 0] })
    this.root.position.set(owner.pos.x, owner.pos.y, owner.pos.z)
    this.child(mesh)
    const shape = createPhysicsShape(physics, { type: PhysicsShapeType.MESH, mesh })
    setPhysicsBodyShape(physics, createPhysicsBody(physics, this.root, PhysicsMotionType.STATIC), shape)
    setPhysicsShapeMaterial(physics, shape, .6, 0)
  }
}

export class Island extends Entity {
  static = true
  constructor(game: Game, public props: { pos: Vec3, size: number[], seed?: number }) { super(game, props); this.node = new IslandNode(this) }
}

registry.Island = Island
