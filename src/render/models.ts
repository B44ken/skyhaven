import { cloneTransformNode, createTransformNode, loadGltf, setMeshVisible, type EngineContext, type SceneNode, type TransformNode } from '@babylonjs/lite'

const urls = import.meta.glob('../models/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>
const sources: Record<string, SceneNode> = {}

export const loadModels = async (engine: EngineContext) => {
  await Promise.all(Object.entries(urls).map(async ([path, url]) =>
    sources[path.split('/').pop()!.replace('.glb', '')] = (await loadGltf(engine, url)).entities[0] as SceneNode))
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
