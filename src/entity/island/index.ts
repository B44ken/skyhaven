import { createPhysicsBody, createPhysicsShape, PhysicsMotionType, PhysicsShapeType, setPhysicsBodyShape, setPhysicsShapeMaterial, vec3, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../../game'
import world from '../../world/world.json'
import { Entity, ManagedNode, registry } from '../index'
import { palette } from '../../world/palette'
import { glassMeshes, islandMeshes, wallMeshes } from './model'

type Props = { pos: Vec3, size: number[], style?: 'island' | 'glass' | 'wall', theme?: string }
const islands = world.entities.filter(e => e.type == 'Island') as unknown as Props[]

/** room under an island before its hanging rock would poke into the highest island below it */
const clearance = ({ pos: p, size: s }: Props) => {
  const below = islands.filter(({ pos: q, size: t }) => q.y + t[1] / 2 < p.y - s[1] / 2
    && Math.abs(q.x - p.x) < (s[0] + t[0]) / 2 && Math.abs(q.z - p.z) < (s[2] + t[2]) / 2)
  return below.length ? p.y - s[1] / 2 - Math.max(...below.map(({ pos: q, size: t }) => q.y + t[1] / 2)) - 3 : Infinity
}

class IslandNode extends ManagedNode {
  constructor(owner: Island) {
    super(owner)
    const { size, style = 'island', theme } = owner.props, engine = owner.game.device.engine
    const meshes = style == 'glass' ? glassMeshes(engine, palette(theme), size) : style == 'wall' ? wallMeshes(engine, palette(theme), size) : islandMeshes(engine, palette(theme), size, clearance(owner.props))
    meshes.forEach(this.child)

    const physics = owner.game.device.physics
    const shape = createPhysicsShape(physics, { type: PhysicsShapeType.BOX, parameters: { extents: vec3(size[0], size[1], size[2]) } })
    setPhysicsBodyShape(physics, createPhysicsBody(physics, this.root, PhysicsMotionType.STATIC), shape)
    setPhysicsShapeMaterial(physics, shape, .2, 0)
  }
}

export class Island extends Entity {
  static = true

  constructor(game: Game, public props: Props) {
    super(game, props)
    this.node = new IslandNode(this)
    const [w, h, d] = props.size, { x, y, z } = props.pos
    game.solids.push({ min: vec3(x - w / 2, y - h / 2, z - d / 2), max: vec3(x + w / 2, y + h / 2, z + d / 2) })
  }
}

registry.Island = Island
