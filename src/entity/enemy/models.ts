// skyshot's enemy models, ported: drone, sentinel turret, spiked mine, stone golem and the turret's bolt
import { createCylinder, createSphere, createTorus, createTransformNode, createTube, setMeshVisible, type EngineContext, type Mesh, type SceneNode } from '@babylonjs/lite'
import { at, glow, hex, mat, mul, norm, Soup, type V3 } from '../../render/soup'

export type Model = { root: SceneNode, update?: (t: number) => void }
const solid = (spec = .5) => mat('#ffffff', spec)
const node = (parent: SceneNode, [x, y, z]: V3 = [0, 0, 0]) => { const n = createTransformNode('part', x, y, z); parent.children.push(n); return n }
const put = (parent: SceneNode, m: Mesh, material: Mesh['material'], [x, y, z]: V3 = [0, 0, 0], [rx, ry, rz]: V3 = [0, 0, 0], [sx, sy, sz]: V3 = [1, 1, 1]) => {
  m.material = material
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scaling.set(sx, sy, sz)
  parent.children.push(m)
  return m
}

/** quadcopter drone, face toward -z: hex hull, mandibles, four spinning rotors, glowing eye */
export const droneModel = (engine: EngineContext): Model => {
  const root = createTransformNode('drone'), s = new Soup(11, .06)
  const dark = hex('#383e4b'), steel = hex('#5b6577'), red = hex('#d8402b'), redDk = hex('#a52b22'), off = Math.PI / 6
  s.frustum(at([0, -.27, 0]), .19, .2, .47, 6, { t: steel, b: dark, s: dark }, off)
  s.frustum(at([0, -.08, 0]), .17, .47, .47, 6, { t: red, s: redDk }, off)
  s.frustum(at([0, .09, 0]), .2, .47, .25, 6, red, off)
  s.frustum(at([0, .29, 0]), .07, .25, .15, 6, dark, off)
  for (const sx of [-1, 1]) {
    s.box(at([sx * .2, -.1, -.47], [0, sx * .3, 0]), [.08, .1, .3], steel)
    s.box(at([sx * .27, -.1, -.62], [0, sx * .3, 0]), [.05, .06, .12], red)
  }
  s.box(at([0, .16, .46], [-.45, 0, 0]), [.05, .3, .24], redDk)
  for (const sx of [-1, 1]) s.box(at([sx * .5, -.04, .08], [0, 0, sx * .25]), [.22, .035, .26], dark)
  const mounts: V3[] = [[-.38, .12, -.29], [.38, .12, -.29], [-.38, .12, .29], [.38, .12, .29]]
  for (const m of mounts) {
    s.rod([m[0] * .3, 0, m[2] * .3], [m[0], m[1] - .04, m[2]], .065, .05, 5, steel)
    s.frustum(at([m[0], m[1] - .05, m[2]]), .13, .07, .05, 6, dark)
  }
  root.children.push(s.build(engine, solid()))
  const rotors = mounts.map((m, i) => {
    const r = new Soup(20 + i, .03)
    r.frustum(at([0, 0, 0]), .045, .05, .04, 6, dark)
    for (const k of [0, 1]) {
      r.box(at([0, .03, 0], [0, k * Math.PI / 2, 0]), [.44, .012, .075], steel)
      for (const e of [1, -1]) r.box(at([k ? 0 : e * .19, .03, k ? e * .19 : 0], [0, k * Math.PI / 2, 0]), [.06, .016, .078], red)
    }
    const mesh = r.build(engine, solid())
    node(root, [m[0], m[1] + .02, m[2]]).children.push(mesh)
    return mesh
  })
  put(root, createTorus(engine, { diameter: .36, thickness: .07, tessellation: 12 }), mat('#20242c', .5), [0, 0, -.405], [Math.PI / 2, 0, 0])
  const eye = put(root, createSphere(engine, { segments: 8, diameter: .26 }), glow('#ff3a1a'), [0, 0, -.39], [0, 0, 0], [1, 1, .7])
  const pupil = put(root, createSphere(engine, { segments: 6, diameter: .1 }), glow('#fff2b0'), [0, 0, -.48])
  put(root, createCylinder(engine, { height: .03, diameter: .28, tessellation: 10 }), glow('#ff8a2a'), [0, -.375, 0])
  return {
    root,
    update: t => {
      rotors.forEach((r, i) => r.rotation.set(0, t * 34 * (i % 2 ? 1 : -1) + i, 0))
      const p = 1 + Math.sin(t * 6) * .1
      eye.scaling.set(p, p, .7)
      pupil.position.set(Math.sin(t * 1.3) * .03, Math.cos(t * 1.7) * .02, -.48)
    },
  }
}

/** turret on a base, feet at the origin: aim(yaw, pitch) turns the twin-barrel head, glint(f) charges the sniper's flare */
export const sentinelModel = (engine: EngineContext): Model & { aim: (yaw: number, pitch: number) => void, glint: (f: number) => void } => {
  const root = createTransformNode('sentinel'), o = Math.PI / 8
  const dark = hex('#363c48'), steel = hex('#59627a'), red = hex('#d8402b'), redDk = hex('#a52b22'), black = hex('#22262e')
  const b = new Soup(31, .05)
  b.frustum(at([0, 0, 0]), .2, .82, .66, 8, { t: steel, s: dark }, o)
  b.frustum(at([0, .2, 0]), .1, .62, .5, 8, { t: dark, s: black }, o)
  b.frustum(at([0, .3, 0]), .95, .44, .3, 8, dark, o)
  b.frustum(at([0, .62, 0]), .16, .42, .42, 8, { t: red, s: redDk }, o)
  b.frustum(at([0, 1.25, 0]), .12, .3, .46, 8, steel, o)
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; b.box(at([Math.sin(a) * .5, .48, -Math.cos(a) * .5], [0, a, 0]), [.1, .5, .22], steel) }
  root.children.push(b.build(engine, solid()))
  const l = new Soup(32, 0)
  l.frustum(at([0, .16, 0]), .035, .7, .7, 8, [1, 1, 1], o)
  l.box([0, .85, -.37], [.12, .7, .04], [1, 1, 1])
  root.children.push(l.build(engine, glow('#ff5a2a')))

  const yaw = node(root, [0, 1.6, 0]), pitch = node(yaw)
  const y = new Soup(35, .05)
  y.frustum(at([0, -.34, 0]), .14, .34, .46, 8, steel, o)
  for (const sx of [-1, 1]) {
    y.box([sx * .56, -.02, 0], [.13, .62, .42], { t: steel, s: dark })
    y.box([sx * .64, 0, 0], [.06, .34, .26], red)
  }
  yaw.children.push(y.build(engine, solid()))
  const h = new Soup(33, .05)
  h.frustum(at([0, -.3, .02], [0, 0, 0], [.82, 1, .9]), .62, .62, .45, 4, { t: red, b: dark, s: red }, Math.PI / 4)
  h.box(at([0, .34, .12], [-.12, 0, 0]), [.52, .08, .5], redDk)
  h.box([0, 0, .5], [.5, .42, .22], dark)
  h.box([0, -.05, -.38], [.66, .34, .14], dark)
  for (const sx of [-1, 1]) {
    h.box(at([sx * .4, 0, -.1], [0, sx * .15, 0]), [.08, .4, .5], steel)
    h.rod([sx * .17, -.06, -.3], [sx * .17, -.06, -1], .085, .075, 8, dark)
    h.rod([sx * .17, -.06, -1], [sx * .17, -.06, -1.2], .12, .12, 8, black)
  }
  h.rod([.22, .34, .3], [.3, .75, .45], .022, .012, 4, steel)
  pitch.children.push(h.build(engine, solid()))
  const m = new Soup(34, 0)
  for (const sx of [-1, 1]) m.frustum(at([sx * .17, -.06, -1.2], [-Math.PI / 2, 0, 0]), .03, .085, .085, 8, [1, 1, 1])
  pitch.children.push(m.build(engine, glow('#ff6a2a')))
  const eye = put(pitch, createSphere(engine, { segments: 8, diameter: .3 }), glow('#ff3318'), [0, .12, -.45], [0, 0, 0], [1, 1, .6])
  const flare = put(pitch, createSphere(engine, { segments: 8, diameter: 1 }), glow('#fff4c8'), [0, -.06, -1.3], [0, 0, 0], [0, 0, 0])
  return {
    root,
    update: t => { const p = 1 + Math.sin(t * 5) * .1; eye.scaling.set(p, p, .6) },
    aim: (a, b) => { yaw.rotation.set(0, a, 0); pitch.rotation.set(b, 0, 0) },
    glint: f => { const s = f > 0 ? .3 + f * f * 2.2 : 0; flare.scaling.set(s, s, s) },
  }
}

/** icosahedral mine: dark spikes with glowing tips around a pulsing core */
export const mineModel = (engine: EngineContext): Model => {
  const root = createTransformNode('mine'), g = (1 + Math.sqrt(5)) / 2, s = new Soup(41, .07), tips = new Soup(42, 0)
  for (const d of ([[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]] as V3[]).map(norm)) {
    s.rod(mul(d, .17), mul(d, .34), .105, .05, 5, hex('#363c48'))
    tips.rod(mul(d, .34), mul(d, .46), .05, 0, 5, [1, 1, 1])
  }
  root.children.push(s.build(engine, solid()))
  const tip = tips.build(engine, glow('#ff5522'))
  root.children.push(tip)
  const core = put(root, createSphere(engine, { segments: 8, diameter: .4 }), glow('#ff3a1a'))
  return {
    root,
    update: t => {
      const p = .5 + .5 * Math.sin(t * 5), k = .9 + p * .25, q = 1 + p * .08
      core.scaling.set(k, k, k); tip.scaling.set(q, q, q)
    },
  }
}

/** stone golem, feet at the origin, ~4.4 m tall: glowing eyes and core, and a red stomp ring (warn) scaled by its owner */
export const golemModel = (engine: EngineContext): Model & { warn: Mesh } => {
  const root = createTransformNode('golem'), body = node(root)
  const stone = hex('#5a4a42'), dark = hex('#2e2824'), moss = hex('#6f7a4a')
  const b = new Soup(111, .08)
  for (const sx of [-1, 1]) b.rod([sx * .24, 0, 0], [sx * .22, .8, 0], .16, .18, 6, dark)
  b.frustum(at([0, .78, 0]), .82, .52, .4, 6, { t: moss, s: stone }, Math.PI / 6)
  for (const sx of [-1, 1]) b.rod([sx * .6, 1.5, 0], [sx * .72, .55, -.1], .16, .2, 6, stone)
  for (const sx of [-1, 1]) b.blob(at([sx * .72, .5, -.1]), [.2, .2, .2], dark, .2, 0)
  b.blob(at([0, 1.72, -.04]), [.22, .18, .22], stone, .15, 0)
  body.children.push(b.build(engine, solid(.6)))
  const g = new Soup(112, 0)
  for (const sx of [-1, 1]) g.blob(at([sx * .08, 1.75, -.22]), [.05, .035, .03], [1, 1, 1], .1, 0)
  g.blob(at([0, 1.25, -.38]), [.13, .13, .05], [1, 1, 1], .1, 0)
  body.children.push(g.build(engine, glow('#ff4a1a')))
  body.scaling.set(2.2, 2.2, 2.2)
  const warn = put(root, createTube(engine, { path: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }], radius: 1, tessellation: 48, cap: 0 }), mat('#ff2a2a', 0, { unlit: true, alpha: .3 }))
  setMeshVisible(warn, false)
  return { root, warn }
}

/** the turret's glowing bolt, long along -z */
export const boltModel = (engine: EngineContext): Model => {
  const root = createTransformNode('bolt')
  put(root, createSphere(engine, { segments: 8, diameterX: .09, diameterY: .09, diameterZ: .3 }), glow('#fff1b0'))
  put(root, createSphere(engine, { segments: 8, diameterX: .2, diameterY: .2, diameterZ: .34 }), mat('#ff6a1f', 0, { unlit: true, alpha: .55 }))
  put(root, createCylinder(engine, { height: .2, diameterTop: 0, diameterBottom: .15, tessellation: 8 }), mat('#ff8a2a', 0, { unlit: true, alpha: .5 }), [0, 0, .26], [Math.PI / 2, 0, 0])
  root.scaling.set(1.7, 1.7, 1.7)
  return { root }
}
