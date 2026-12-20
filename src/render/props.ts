import { cloneTransformNode, loadGltf, type EngineContext, type SceneNode } from '@babylonjs/lite'
import { dress } from './models'

// skyshot's prop models (trees, crystals, ruins...), loaded once and cloned per use
const urls = import.meta.glob('../models/props/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>
const sources = new Map<string, SceneNode>()

export const loadProps = (engine: EngineContext) => Promise.all(Object.entries(urls).map(async ([path, url]) => {
  const n = (await loadGltf(engine, url)).entities[0] as SceneNode
  dress(n) // see dress; a themed prop swaps in its own colors after
  sources.set(path.split('/').pop()!.replace('.glb', ''), n)
}))

/** a fresh copy of prop model name; each mesh in it is named "<color>:<look>" */
export const propModel = (name: string) => cloneTransformNode(sources.get(name)!)
