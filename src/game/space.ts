// what's solid where, asked of Havok. the player's capsule is in its own group so these queries look past it;
// enemies are triggers, which the queries skip anyway
import { createPhysicsShape, physicsRaycast, setPhysicsShapeFilterCollideMask, shapeProximity, type PhysicsShape, type PhysicsShapeParameters, type PhysicsShapeType, type Vec3 } from '@babylonjs/lite'
import type { Game } from '.'

/** the player's collision group */
export const PLAYER = 2
const upright = { x: 0, y: 0, z: 0, w: 1 }

/** Nothing solid between a and b? */
export const clear = (game: Game, a: Vec3, b: Vec3) => !physicsRaycast(game.device.physics, a, b, { collideWith: ~PLAYER }).hasHit

/** A shape to query with, blind to the player. */
export const probe = (game: Game, type: PhysicsShapeType, parameters: PhysicsShapeParameters): PhysicsShape => {
  const shape = createPhysicsShape(game.device.physics, { type, parameters })
  setPhysicsShapeFilterCollideMask(game.device.physics, shape, ~PLAYER)
  return shape
}

/** The nearest solid to shape at pos, if any is within reach: how far (negative when sunk in), the point on it, and its outward normal. */
export const nearest = (game: Game, shape: PhysicsShape, pos: Vec3, reach: number) => {
  const r = shapeProximity(game.device.physics, { shape, position: pos, rotation: upright, maxDistance: reach })
  return r.hasHit ? { distance: r.distance, point: r.hitPoint, normal: r.hitNormal } : undefined
}
