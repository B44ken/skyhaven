// skyshot's kill blasts: whatever dies goes off, launching the player (a blast jump) and hurting what's near, which can
// chain. the player's own kills never hurt them; an enemy blowing itself up does.
import { addVec3, lengthVec3, normalizeVec3, scaleVec3, subtractVec3, vec3, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../game'
import type { Entity } from './index'

const RADIUS = 6, FORCE = 12, LIFT = 12, MAX = 16, DAMAGE = 50

/** launch the player from a blast at c: mostly up, a little outward, capped at MAX */
export const knock = (game: Game, c: Vec3, r: number, byPlayer: boolean) => {
  const p = game.player
  if (!p) return
  const d = subtractVec3(p.pos, c), dist = lengthVec3(d)
  if (dist >= r) return
  const fall = 1 - dist / r, h = Math.hypot(d.x, d.z), out = FORCE * fall
  let kx = h > .05 ? d.x / h * out : 0, kz = h > .05 ? d.z / h * out : 0, ky = LIFT * fall
  const k = Math.min(1, MAX / Math.hypot(kx, ky, kz))
  kx *= k, ky *= k, kz *= k
  p.vel.x += kx
  p.vel.z += kz
  p.vel.y = Math.max(p.vel.y, 0) + ky
  p.grounded = false
  p.camera.feel({ fov: fall, shake: .2 + .5 * fall })
  if (!byPlayer) p.hurt(35 * fall, c)
}

/** first dies and goes off; anything its blast finishes goes off in turn */
export const kill = (first: Entity, byPlayer: boolean) => {
  const { game } = first, queue = [first]
  while (queue.length) {
    const e = queue.shift()!
    if (!game.entities.includes(e)) continue
    e.health = Math.min(e.health, 0)
    if (byPlayer && e != game.player) game.player?.kill(e)
    e.die()
    if (!e.blast) continue
    const r = RADIUS * e.blast
    game.boom(e.pos, r * .5)
    knock(game, e.pos, r, byPlayer)
    for (const o of game.entities) {
      if (o == e || !o.blast || o.health <= 0) continue
      const q = subtractVec3(o.pos, e.pos), d = lengthVec3(q)
      if (d >= r) continue
      const fall = 1 - d / r
      if ('impulse' in o) o.impulse = addVec3(o.impulse as Vec3, addVec3(scaleVec3(d > .05 ? normalizeVec3(q) : vec3(0, 1, 0), FORCE * fall), vec3(0, LIFT * fall, 0)))
      if ((o.health -= DAMAGE * fall) <= 0) queue.push(o)
    }
  }
}
