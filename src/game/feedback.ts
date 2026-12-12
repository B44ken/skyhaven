// what your hits did, for the hud: skyshot's hitmarker and damage numbers (one per enemy, counting up while you keep
// hitting, fading HOLD s after the last hit; red when that hit was a headshot)
import type { Enemy } from '../entity/enemy'

export const HOLD = .9, FADE = .4
export const hits = { at: -Infinity, nums: new Map<Enemy, { n: number, head: boolean, t: number }>() }

export const dealt = (e: Enemy, n: number, head: boolean) => {
  const t = e.game.time, q = hits.nums.get(e)
  hits.at = t
  if (q && t - q.t < HOLD + FADE) Object.assign(q, { n: q.n + n, head, t })
  else hits.nums.set(e, { n, head, t })
}
