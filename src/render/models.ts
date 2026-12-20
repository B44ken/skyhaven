import { cloneTransformNode, createTransformNode, loadGltf, setMeshVisible, type EngineContext, type Mesh, type SceneNode, type TransformNode } from '@babylonjs/lite'
import { palette } from '../world/palette'
import { hex, mat, mix } from './soup'

const urls = import.meta.glob('../models/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>
const sources: Record<string, SceneNode> = {}

const mixHex = (a: string, b: string, t: number) => '#' + mix(hex(a), hex(b), t).map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')

/** the game's material for a mesh named by its key "<color>:<look>", color a palette slot or #hex, as skyshot does */
export const look = (key: string, theme?: string) => {
  const p = palette(theme), [slot, kind] = key.replace(/(_clone)+$/, '').split(':')
  const derived: Record<string, string> = { stone: mixHex(p.rock, '#b4aea0', .5), plaster: mixHex(p.wall, '#f1e8d6', .65) }
  const color = slot.startsWith('#') ? slot : derived[slot] ?? p[slot as keyof typeof p]
  return kind == 'glow' || kind == 'flash' ? mat(color, 0, { unlit: true })
    : kind == 'halo' ? mat(color, 0, { unlit: true, alpha: .5 })
    : kind == 'crystal' ? mat(color, 1.6, { emissive: .55 })
    : kind == 'metal' ? mat(color, 1.5) : mat(color, kind == 'cloth' ? .25 : .12)
}

/** every mesh of n gets its game material, for clones to share. the gltf's own materials are dropped: babylon frees
 *  their textures when the last clone leaves the scene, and any later clone then blacks out the whole frame */
export const dress = (n: SceneNode, theme?: string) => {
  if ('material' in n) (n as Mesh).material = look(n.name, theme)
  n.children.forEach(c => dress(c, theme))
}

export const loadModels = async (engine: EngineContext) => {
  await Promise.all(Object.entries(urls).map(async ([path, url]) => {
    const n = (await loadGltf(engine, url)).entities[0] as SceneNode
    dress(n)
    sources[path.split('/').pop()!.replace('.glb', '')] = n
  }))
}

/** The node authored as name, wherever it sits under n. */
export const find = (n: SceneNode, name: string): SceneNode | undefined => {
  if (n.name.replace(/(_clone)+$/, '') === name) return n
  for (const c of n.children) {
    const hit = find(c, name)
    if (hit) return hit
  }
}

/** A fresh copy of models/<name>.glb under its own root, in the authored frame, muzzle flash hidden. */
export const model = (name: string): TransformNode => {
  const root = createTransformNode(name)
  const clone = cloneTransformNode(sources[name])
  const flash = find(clone, 'flash')
  if (flash) setMeshVisible(flash, false)
  root.children.push(clone)
  return root
}
