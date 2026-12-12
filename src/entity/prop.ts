import { addToScene, type EngineContext, type Mesh, type SceneNode } from '@babylonjs/lite'
import type { Game } from '../game'
import { propModel } from '../render/props'
import { at, hex, mat, mix, rng, Soup } from '../render/soup'
import { palette } from '../world/palette'
import { Entity, ManagedNode, registry } from './index'

type Kind = 'tree' | 'crystal' | 'ruin' | 'pylon' | 'arch' | 'windmill' | 'cloud'
type Props = { pos: { x: number, y: number, z: number }, kind: Kind, scale?: number, yaw?: number, theme?: string }

const look = (key: string, theme?: string) => {
  const p = palette(theme), [slot, kind] = key.replace(/(_clone)+$/, '').split(':')
  const derived: Record<string, string> = { stone: mixHex(p.rock, '#b4aea0', .5), plaster: mixHex(p.wall, '#f1e8d6', .65) }
  const color = slot.startsWith('#') ? slot : derived[slot] ?? p[slot as keyof typeof p]
  return kind == 'glow' ? mat(color, 0, { unlit: true })
    : kind == 'crystal' ? mat(color, 1.6, { emissive: .55 })
    : kind == 'metal' ? mat(color, 1.5) : mat(color, kind == 'cloth' ? .25 : .12)
}
const mixHex = (a: string, b: string, t: number) => '#' + mix(hex(a), hex(b), t).map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')

/** a puffy cloud of flattened blobs, lit a little from inside */
const cloud = (engine: EngineContext, seed: number) => {
  const s = new Soup(seed + 15, .03), r = rng(seed * 977 + 13), n = 5 + Math.floor(r() * 3)
  for (let i = 0; i < n; i++) {
    const rad = 1.7 + r() * 1.5 - Math.abs(i - (n - 1) / 2) * .3
    s.blob(at([(i - (n - 1) / 2) * 2.1 + r() - .5, rad * .25, (r() - .5) * 2.4]), [rad * 1.25, rad * .62, rad], [.98, .99, 1], .1, 1, true)
  }
  s.blob(at([0, -.2, 0]), [n * 1.2, .5, 2], [.82, .88, .95], .12, 1, true)
  return s.build(engine, mat('#ffffff', 0, { emissive: .5 }))
}

/** scenery from skyshot: trees, crystals, ruins, pylons, arches, windmills and clouds. no collision */
class PropNode extends ManagedNode {
  parts = new Map<string, SceneNode>()

  constructor(owner: Prop) {
    super(owner)
    const { kind, scale = 1, theme, pos } = owner.props, engine = owner.game.device.engine
    const seed = Math.round(pos.x * 7 + pos.y * 13 + pos.z * 29)
    this.spinner.scaling.set(scale, scale, scale)
    this.root.rotation.set(0, owner.rot.y, 0) // static props never tick
    if (kind == 'cloud') { this.child(cloud(engine, seed)); return }
    const walk = (n: SceneNode) => {
      if ('material' in n) (n as Mesh).material = look(n.name, theme)
      else this.parts.set(n.name.replace(/(_clone)+$/, ''), n)
      n.children.forEach(walk)
    }
    const copy = propModel(kind == 'tree' ? (rng(seed * 977 + 13)() > .6 ? 'pine' : 'tree') : kind)
    walk(copy)
    this.child(copy)
  }

  tick(dt: number) {
    super.tick(dt)
    const t = performance.now() / 1000, beacon = this.parts.get('beacon'), hub = this.parts.get('hub')
    if (beacon) { const k = 1 + Math.sin(t * 3) * .12; beacon.rotation.set(0, t * 1.2, 0); beacon.scaling.set(k, k, k) }
    hub?.rotation.set(0, 0, t * .5)
  }
}

export class Prop extends Entity {
  constructor(game: Game, public props: Props) {
    super(game, props)
    this.static = props.kind != 'pylon' && props.kind != 'windmill' // only those two animate
    this.rot.y = props.yaw ?? 0
    this.node = new PropNode(this)
  }

  // no hitbox: scenery can't be shot
  add = () => addToScene(this.game.device.scene, this.node.root)
  tick(dt: number) { this.node.tick(dt) }
}

registry.Prop = Prop
