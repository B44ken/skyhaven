// skyshot's mesh kit, ported: flat-shaded vertex-color "soup" built from tris, boxes, frustums and blobs
import { createMeshFromData, createStandardMaterial, type EngineContext, type StandardMaterialProps } from '@babylonjs/lite'

export type V3 = [number, number, number]
/** a local frame: maps a point in model space to mesh space */
export type Xf = (p: V3) => V3
type Col = V3 | { t?: V3, b?: V3, s: V3 }

export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const norm = (a: V3): V3 => mul(a, 1 / (Math.hypot(...a) || 1))
export const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const shade = (c: V3, f: number): V3 => [clamp(c[0] * f, 0, 1), clamp(c[1] * f, 0, 1), clamp(c[2] * f, 0, 1)]
export const hex = (h: string): V3 => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as V3
const cols = (c: Col) => { const { s, t = s, b = s } = Array.isArray(c) ? { s: c } : c; return { s, t, b } }

export const rng = (seed: number) => {
  let s = (seed * 2654435761 + 1013904223) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** frame at pos, rotated z then x then y (radians), scaled, as skyshot's */
export const at = (pos: V3, [rx, ry, rz]: V3 = [0, 0, 0], [sx, sy, sz]: V3 = [1, 1, 1]): Xf => ([x, y, z]) => {
  x *= sx; y *= sy; z *= sz;
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)]
  return [x + pos[0], y + pos[1], z + pos[2]]
}

/** frame at pos whose +y runs along dir */
const along = (pos: V3, dir: V3): Xf => {
  const y = norm(dir), x = norm(cross(y, Math.abs(y[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), z = cross(x, y)
  return p => add(pos, add(add(mul(x, p[0]), mul(y, p[1])), mul(z, p[2])))
}

export class Soup {
  P: number[] = []
  N: number[] = []
  C: number[] = []
  r: () => number
  constructor(seed: number, public vary = .05) { this.r = rng(seed) }

  /** a triangle facing away from ref */
  tri(a: V3, b: V3, c: V3, col: V3, ref: V3) {
    let n = cross(sub(b, a), sub(c, a))
    const l = Math.hypot(...n)
    if (l < 1e-9) return
    const cen: V3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]
    if (dot(n, sub(cen, ref)) < 0) { [b, c] = [c, b]; n = [-n[0], -n[1], -n[2]] }
    const cc = shade(col, 1 + (this.r() - .5) * 2 * this.vary)
    for (const p of [a, c, b]) { this.P.push(...p); this.N.push(n[0] / l, n[1] / l, n[2] / l); this.C.push(...cc, 1) }
  }
  quad = (a: V3, b: V3, c: V3, d: V3, col: V3, ref: V3) => { this.tri(a, b, c, col, ref); this.tri(a, c, d, col, ref) }

  /** box centred on o (a point, or a frame), with top, bottom and side colors */
  box(o: V3 | Xf, [w, h, d]: V3, col: Col) {
    const { s, t, b } = cols(col), xf = typeof o == 'function' ? o : at(o)
    const v = (x: number, y: number, z: number) => xf([x * w / 2, y * h / 2, z * d / 2]), c = xf([0, 0, 0])
    this.quad(v(-1, 1, -1), v(1, 1, -1), v(1, 1, 1), v(-1, 1, 1), t, c)
    this.quad(v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1), b, c)
    this.quad(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), s, c)
    this.quad(v(-1, -1, -1), v(1, -1, -1), v(1, 1, -1), v(-1, 1, -1), s, c)
    this.quad(v(1, -1, -1), v(1, -1, 1), v(1, 1, 1), v(1, 1, -1), s, c)
    this.quad(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), s, c)
  }

  /** n-sided frustum up local +y from 0 to h, bottom radius rb, top radius rt; vertex 0 points to -z, turned by off */
  frustum(xf: Xf, h: number, rb: number, rt: number, n: number, col: Col, off = 0) {
    const { s, t, b } = cols(col), ref = xf([0, h / 2, 0])
    const ring = (r: number, y: number) => Array.from({ length: n }, (_, k) => xf([Math.sin(off + k * 2 * Math.PI / n) * r, y, -Math.cos(off + k * 2 * Math.PI / n) * r]))
    const bot = ring(rb, 0), top = ring(rt, h)
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n
      if (rb < 1e-6) this.tri(bot[k], top[j], top[k], s, ref)
      else if (rt < 1e-6) this.tri(bot[k], bot[j], top[k], s, ref)
      else this.quad(bot[k], bot[j], top[j], top[k], s, ref)
    }
    if (rt > 1e-6) top.forEach((p, k) => this.tri(xf([0, h, 0]), p, top[(k + 1) % n], t, ref))
    if (rb > 1e-6) bot.forEach((p, k) => this.tri(xf([0, 0, 0]), p, bot[(k + 1) % n], b, ref))
  }

  /** frustum from a to b */
  rod = (a: V3, b: V3, r0: number, r1: number, n: number, col: Col, off = 0) => this.frustum(along(a, sub(b, a)), Math.hypot(...sub(b, a)), r0, r1, n, col, off)

  /** faceted icosphere blob with radial jitter */
  blob(xf: Xf, radii: V3, col: V3, jit = .15, subdiv = 1, flatBottom = false) {
    const g = (1 + Math.sqrt(5)) / 2
    let vs = ([[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]] as V3[]).map(norm)
    let fs: V3[] = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
    for (let i = 0; i < subdiv; i++) {
      const cache = new Map<string, number>()
      const mid = (a: number, b: number) => {
        const key = a < b ? `${a}_${b}` : `${b}_${a}`
        if (!cache.has(key)) cache.set(key, vs.push(norm(mul(add(vs[a], vs[b]), .5))) - 1)
        return cache.get(key)!
      }
      fs = fs.flatMap(([a, b, c]) => { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]] as V3[] })
    }
    const w = vs.map(([x, y, z]) => {
      const j = 1 + (this.r() - .5) * 2 * jit
      return xf([x * radii[0] * j, (flatBottom ? Math.max(y, -.35) : y) * radii[1] * j, z * radii[2] * j])
    })
    fs.forEach(([a, b, c]) => this.tri(w[a], w[b], w[c], col, xf([0, 0, 0])))
  }

  /** a 5-sided spike hanging from top down to tip */
  spike(top: V3, tip: V3, r: number, col: V3) {
    const ring: V3[] = Array.from({ length: 5 }, (_, k) => [top[0] + Math.sin(k * 1.2566) * r, top[1], top[2] - Math.cos(k * 1.2566) * r])
    const mid: V3 = [top[0], (top[1] + tip[1]) / 2, top[2]]
    ring.forEach((p, k) => this.tri(p, ring[(k + 1) % 5], tip, col, mid))
  }

  build(engine: EngineContext, material: StandardMaterialProps) {
    const m = createMeshFromData(engine, 'soup', new Float32Array(this.P), new Float32Array(this.N),
      Uint32Array.from({ length: this.P.length / 3 }, (_, i) => i), undefined, undefined, undefined, new Float32Array(this.C))
    m.material = material
    return m
  }
}

const mats = new Map<string, StandardMaterialProps>()
/** cached material: lit with a little spec, or unlit (glows in its own color) */
export const mat = (color: string, spec: number, opts: { alpha?: number, emissive?: number, unlit?: boolean } = {}) => {
  const key = `${color}|${spec}|${JSON.stringify(opts)}`
  if (mats.has(key)) return mats.get(key)!
  const c = hex(color), e = opts.emissive ?? 0, m = createStandardMaterial()
  Object.assign(m, {
    diffuseColor: c, ambientColor: shade(c, .22), specularColor: [.12 * spec, .14 * spec, .16 * spec], specularPower: 42,
    alpha: opts.alpha ?? 1, emissiveColor: opts.unlit ? [1, 1, 1] : shade(c, e), disableLighting: !!opts.unlit,
  })
  mats.set(key, m)
  return m
}
/** skyshot's glowing accent material */
export const glow = (color: string) => mat(color, 0, { unlit: true })
