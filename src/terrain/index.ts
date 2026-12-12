// islands as terrain: spec in, flat-shaded triangles out, no engine. the same triangles are drawn and collided with.
import { fbm, rng } from './noise'

type V3 = [number, number, number]
export type RGB = [number, number, number]
export type Feature = { kind: 'mesa' | 'ridge' | 'crater', at: [number, number], r: number, h: number, yaw?: number }
export type IslandSpec = { size: number[], seed?: number, features?: Feature[], grass?: RGB, rock?: RGB }
export type Triangles = { positions: Float32Array, normals: Float32Array, colors: Float32Array, indices: Uint32Array }

const clamp01 = (t: number) => Math.min(1, Math.max(0, t))
const smooth = (t: number) => (t = clamp01(t), t * t * (3 - 2 * t))
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

// butte: steep cliff to 70% of h, then a walkable talus apron
const mesa = (d: number) => 0.7 * smooth((1 - d) / 0.2) + 0.3 * smooth((1.7 - d) / 0.7)

const feature = (f: Feature, x: number, z: number) => {
  const dx = x - f.at[0], dz = z - f.at[1], d = Math.hypot(dx, dz) / f.r
  if (f.kind == 'mesa') return f.h * mesa(d)
  if (f.kind == 'crater') return f.h * (0.5 * Math.exp(-(((d - 1) / 0.3) ** 2)) - smooth(1 - d))
  const c = Math.cos(f.yaw ?? 0), s = Math.sin(f.yaw ?? 0)
  const along = Math.abs(dx * c + dz * s) / f.r, across = (dz * c - dx * s) / (f.r * 0.3)
  return f.h * Math.exp(-across * across) * smooth((1 - along) / 0.4)
}

export const island = ({ size: [w, h, d], seed = 1, features = [], grass = [0.45, 0.68, 0.36], rock = [0.52, 0.47, 0.5] }: IslandSpec): Triangles => {
  const r = rng(seed), top = h / 2, depth = Math.max(h, 0.45 * Math.min(w, d))
  const S = Math.max(24, Math.round((w + d) * 1.6)), K = Math.max(4, Math.round(Math.max(w, d) / 3))

  // outline: a squarish superellipse inside the footprint, roughened by noise
  const outline = Array.from({ length: S }, (_, i) => {
    const a = (i / S) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
    const e = (Math.abs(c / (w / 2)) ** 3 + Math.abs(s / (d / 2)) ** 3) ** (-1 / 3)
    return [c * e * (0.86 + 0.14 * fbm(seed + 7, c * 1.5 + 9, s * 1.5 + 9)), s * e * (0.86 + 0.14 * fbm(seed + 7, c * 1.5 + 9, s * 1.5 + 9))]
  })
  const height = (x: number, z: number, t: number) =>
    top + 1.2 * fbm(seed, x / 14, z / 14) * (1 - t ** 4) + features.reduce((y, f) => y + feature(f, x, z), 0) - 0.7 * smooth((t - 0.9) / 0.1)

  // top: rings out from the centre, then the underside tapering to a point
  const rings: V3[][] = []
  for (let k = 1; k <= K; k++) {
    const t = k / K
    rings.push(outline.map(([x, z]) => {
      const j = k < K ? 0.6 : 0, px = x * t + (r() - 0.5) * j, pz = z * t + (r() - 0.5) * j // jitter breaks up the spokes
      return [px, height(px, pz, t), pz]
    }))
  }
  const rim = rings.length, under = [[0.94, 0.12], [0.76, 0.35], [0.5, 0.6], [0.24, 0.85]]
  for (const [f, y] of under) rings.push(outline.map(([x, z]) => {
    const j = 0.85 + r() * 0.3
    return [x * f * j, rings[rim - 1][0][1] - 0.9 - depth * y + (r() - 0.5) * depth * 0.08, z * f * j]
  }))
  const centre: V3 = [0, height(0, 0, 0), 0], apex: V3 = [(r() - 0.5) * w * 0.1, top - depth, (r() - 0.5) * d * 0.1]

  const P: number[] = [], N: number[] = [], C: number[] = []
  const tri = (a: V3, b: V3, c: V3, below: boolean, k: number) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    let n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const l = Math.hypot(...n)
    if (l < 1e-9) return
    const cen = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]
    const out = below ? n[0] * cen[0] + n[1] * (cen[1] - top) + n[2] * cen[2] : n[1]
    if (out < 0) [b, c] = [c, b], n = [-n[0], -n[1], -n[2]]
    n = [n[0] / l, n[1] / l, n[2] / l]
    const col = below ? mix(rock, [rock[0] * 0.45, rock[1] * 0.45, rock[2] * 0.5], k) : n[1] > 0.82 ? grass : n[1] > 0.6 ? mix(grass, rock, 0.55) : rock
    const f = 0.95 + r() * 0.1
    for (const p of [a, c, b]) P.push(...p), N.push(...n), C.push(col[0] * f, col[1] * f, col[2] * f, 1) // engine winding: a, c, b
  }
  for (let i = 0; i < S; i++) tri(centre, rings[0][i], rings[0][(i + 1) % S], false, 0)
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < S; i++) {
    const j = (i + 1) % S, a = rings[k][i], b = rings[k][j], c = rings[k + 1][j], e = rings[k + 1][i], below = k >= rim - 1
    tri(a, b, c, below, (k - rim + 1) / under.length)
    tri(a, c, e, below, (k - rim + 1) / under.length)
  }
  for (let i = 0; i < S; i++) tri(rings.at(-1)![i], rings.at(-1)![(i + 1) % S], apex, true, 1)

  return { positions: new Float32Array(P), normals: new Float32Array(N), colors: new Float32Array(C), indices: Uint32Array.from({ length: P.length / 3 }, (_, i) => i) }
}
