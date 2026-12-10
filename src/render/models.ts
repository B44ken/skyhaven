import { cloneTransformNode, createTransformNode, loadGltf, setMeshVisible, type EngineContext, type SceneNode, type TransformNode } from '@babylonjs/lite'
import ak from '../models/ak.glb?url'

let akSource: SceneNode

export async function loadModels(engine: EngineContext) {
  akSource = (await loadGltf(engine, ak)).entities[0] as SceneNode
}

const find = (n: SceneNode, name: string): SceneNode | undefined => {
  if (n.name.replace(/(_clone)+$/, '') === name) return n
  for (const c of n.children) {
    const hit = find(c, name)
    if (hit) return hit
  }
}

/** A fresh AK under its own root, in the authored camera frame (looking +z, gun to the right). */
export function akModel(): TransformNode {
  const root = createTransformNode('ak')
  const model = cloneTransformNode(akSource)
  const flash = find(model, 'flash')
  if (flash) setMeshVisible(flash, false)
  root.children.push(model)
  return root
}
