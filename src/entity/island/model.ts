// skyshot's island look, ported: grass top, dirt body, hanging rock; glass; walls; pads
import { createBox, type EngineContext, type Mesh } from '@babylonjs/lite'
import { clamp, hex, mat, mix, shade, Soup, type V3 } from '../../render/soup'

export type Palette = Record<'platform' | 'trim' | 'wall' | 'rock' | 'grass' | 'accent', string>

/** rock hanging under a rect: rings shrinking to a jagged point, plus a few stalactites */
const rockUnder = (s: Soup, hx: number, hz: number, y0: number, depth: number, col: V3, deep: V3, tips: number) => {
  const r = s.r, base: Array<[number, number]> = []
  const step = Math.max(2.2, 4 * (hx + hz) / 64)
  const kx = Math.max(2, Math.round(hx * 2 / step)), kz = Math.max(2, Math.round(hz * 2 / step))
  for (let i = 0; i < kx; i++) base.push([-hx + i * 2 * hx / kx, -hz])
  for (let i = 0; i < kz; i++) base.push([hx, -hz + i * 2 * hz / kz])
  for (let i = 0; i < kx; i++) base.push([hx - i * 2 * hx / kx, hz])
  for (let i = 0; i < kz; i++) base.push([-hx, hz - i * 2 * hz / kz])
  const fr = [1, .88, .66, .4, .17], yf = [0, .18, .45, .74, 1]
  const rings = fr.map((f, k) => base.map(([x, z]): V3 => {
    const nz = k ? 1 + (r() - .5) * .28 : 1, dy = k ? (r() - .5) * depth * .07 : 0
    return [x * f * nz, y0 - depth * yf[k] + dy, z * f * nz]
  }))
  const apex: V3 = [(r() - .5) * hx * .2, y0 - depth, (r() - .5) * hz * .2]
  for (let k = 0; k < rings.length - 1; k++) {
    const cc = mix(col, deep, k / (rings.length - 1)), ref: V3 = [0, y0 - depth * (yf[k] + yf[k + 1]) / 2, 0]
    const n = base.length
    rings[k].forEach((p, i) => s.quad(p, rings[k][(i + 1) % n], rings[k + 1][(i + 1) % n], rings[k + 1][i], cc, ref))
  }
  const last = rings[rings.length - 1]
  last.forEach((p, i) => s.tri(p, last[(i + 1) % last.length], apex, deep, [0, y0 - depth * .8, 0]))
  for (let i = 0; i < tips; i++) {
    const p = rings[2 + Math.floor(r() * 2)][Math.floor(r() * base.length)]
    s.spike([p[0] * .8, p[1] + depth * .04, p[2] * .8], [p[0] * .7, p[1] - depth * (.14 + r() * .16), p[2] * .7], Math.min(hx, hz) * .13 + .15, shade(deep, .95))
  }
}

/** grass-topped island over a dirt body, with rock hanging up to maxDepth below */
export const islandMeshes = (engine: EngineContext, P: Palette, [sx, sy, sz]: number[], maxDepth = Infinity): Mesh[] => {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2, grass = hex(P.grass), rock = hex(P.rock)
  const b = new Soup(Math.floor(sx * 7 + sy * 13 + sz * 29) + 1)
  const g = Math.min(.4, sy * .45), bd = Math.min(.6, hx * .5, hz * .5), gl = mix(grass, [1, 1, 1], .14), T = hy
  const q = (x0: number, z0: number, x1: number, z1: number, col: V3) =>
    b.quad([x0, T, z0], [x1, T, z0], [x1, T, z1], [x0, T, z1], col, [(x0 + x1) / 2, T - 5, (z0 + z1) / 2])
  q(-hx + bd, -hz + bd, hx - bd, hz - bd, grass)
  q(-hx, -hz, hx, -hz + bd, gl)
  q(-hx, hz - bd, hx, hz, gl)
  q(-hx, -hz + bd, -hx + bd, hz - bd, gl)
  q(hx - bd, -hz + bd, hx, hz - bd, gl)
  b.box([0, T - g / 2 - .0005, 0], [sx, g - .001, sz], { s: shade(grass, .62), b: shade(grass, .4), t: grass })
  const dirt = mix(rock, hex('#7a5a3e'), .35), dh = sy - g
  if (dh > .01) b.box([0, T - g - dh / 2, 0], [sx - .12, dh, sz - .12], { s: shade(dirt, .95), b: dirt })
  const depth = Math.max(1, Math.min(.3 * Math.max(sx, sz), 17, maxDepth))
  rockUnder(b, hx - .06, hz - .06, -hy, depth, rock, shade(rock, .55), 2 + Math.round(Math.max(sx, sz) / 14))
  return [b.build(engine, mat('#ffffff', .12))]
}

/** see-through slab with glowing edges */
export const glassMeshes = (engine: EngineContext, P: Palette, [sx, sy, sz]: number[]): Mesh[] => {
  const pane = createBox(engine, { width: sx, height: sy, depth: sz })
  pane.material = mat(P.platform, 1, { alpha: .3, emissive: .25 })
  const t = new Soup(1, 0), e = .12, o = .012, hx = sx / 2, hy = sy / 2, hz = sz / 2
  for (const a of [-1, 1]) for (const c of [-1, 1]) {
    t.box([0, a * (hy - e / 2 + o / 2), c * (hz - e / 2 + o / 2)], [sx + o, e + o, e + o], [1, 1, 1])
    t.box([a * (hx - e / 2 + o / 2), c * (hy - e / 2 + o / 2), 0], [e + o, e + o, sz - 2 * e + o], [1, 1, 1])
    t.box([a * (hx - e / 2 + o / 2), 0, c * (hz - e / 2 + o / 2)], [e + o, sy - 2 * e + o, e + o], [1, 1, 1])
  }
  return [pane, t.build(engine, mat(P.trim, .35, { unlit: true }))]
}

/** a rock wall with a grass top and strata ledges */
export const wallMeshes = (engine: EngineContext, P: Palette, [sx, sy, sz]: number[]): Mesh[] => {
  const base = hex(P.rock), b = new Soup(Math.floor(sx * 5 + sy * 11 + sz * 17) + 3, .04)
  b.box([0, 0, 0], [sx, sy, sz], { t: hex(P.grass), b: shade(base, .5), s: base })
  const n = clamp(Math.round(sy / 1.6), 1, 20)
  for (let i = 1; i < n; i++) b.box([0, -sy / 2 + i * sy / n, 0], [sx + .06, .12, sz + .08], shade(base, .75 + .1 * (i % 2)))
  return [b.build(engine, mat('#ffffff', .3))]
}

/** launch pad: dark base, glowing frame, chevrons pointing along -z */
export const padMeshes = (engine: EngineContext, P: Palette, sx: number, sz: number): Mesh[] => {
  const dark = hex('#262d38'), s = new Soup(91, .04), f = new Soup(92, 0), c = new Soup(93, 0), e = .1, y = .09
  s.box([0, .04, 0], [sx, .08, sz], { t: hex('#39424f'), s: dark })
  s.box([0, .085, 0], [sx - .5, .01, sz - .5], dark)
  for (const m of [1, -1]) {
    f.box([0, y, m * (sz / 2 - e / 2)], [sx, .05, e], [1, 1, 1])
    f.box([m * (sx / 2 - e / 2), y, 0], [e, .05, sz - 2 * e], [1, 1, 1])
  }
  const n = clamp(Math.round(sz / 1.1), 1, 5), w = Math.min(sx * .36, 1.1), d = Math.min(.5, sz / (n + 1) * .7), th = d * .5, span = sz - 1.2
  for (let i = 0; i < n; i++) {
    const z0 = n == 1 ? 0 : span / 2 - i * span / (n - 1)
    for (const m of [1, -1]) c.quad([0, .14, z0 - d / 2], [m * w, .14, z0 + d / 2], [m * w, .14, z0 + d / 2 + th], [0, .14, z0 - d / 2 + th], [1, 1, 1], [0, 0, z0])
  }
  return [s.build(engine, mat('#ffffff', .4)), f.build(engine, mat(P.trim, .35, { unlit: true })), c.build(engine, mat(P.accent, .35, { unlit: true }))]
}
