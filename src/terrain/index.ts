import { noise } from './noise'

type V3 = number[]
const grass = [.45, .68, .36], rock = [.52, .47, .5], jag = () => .9 + .2 * Math.random()

// rings of [radius, depth]: a hilly top out to the rim, then a jagged underside down to a point
export const island = ({ size: [w, h, d], seed = 1 }: { size: number[], seed?: number }) => {
  const S = 64, depth = Math.max(h, .45 * Math.min(w, d))
  const profile = [...Array.from({ length: 13 }, (_, k) => [k / 12, 0]), [.8, .3], [.5, .65], [0, 1]]
  const rings = profile.map(([f, down]) => Array.from({ length: S }, (_, i) => {
    const a = i / S * Math.PI * 2, e = f * (1 + .2 * noise(seed, Math.cos(a) * 2, Math.sin(a) * 2))
    const x = Math.cos(a) * w / 2 * e, z = Math.sin(a) * d / 2 * e
    return down ? [x * jag(), h / 2 - down * depth * jag(), z * jag()] : [x, h / 2 + 1.5 * noise(seed, x / 12, z / 12) * (1 - f ** 4), z]
  }))

  const P: number[] = [], N: number[] = [], C: number[] = []
  const tri = (a: V3, b: V3, c: V3) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n)
    if (l < 1e-9) return
    const col = n[1] / l > .8 ? grass : rock
    for (const p of [a, c, b]) P.push(...p), N.push(...n.map(q => q / l)), C.push(...col, 1)
  }
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < S; i++) {
    const j = (i + 1) % S
    tri(rings[k][i], rings[k][j], rings[k + 1][j])
    tri(rings[k][i], rings[k + 1][j], rings[k + 1][i])
  }
  return { positions: new Float32Array(P), normals: new Float32Array(N), colors: new Float32Array(C), indices: Uint32Array.from({ length: P.length / 3 }, (_, i) => i) }
}
