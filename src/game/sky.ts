import { addToScene, createDirectionalLight, createHemisphericLight, setFog, type SceneContext } from '@babylonjs/lite'

export class Sky {
  constructor(scene: SceneContext) {
    scene.clearColor = { r: 0.5, g: 0.8, b: 1.0, a: 1 }
    setFog(scene, { mode: 2, density: 0.01, start: 0, end: 1, color: [0.5, 0.8, 1.0] })

    const hemi = createHemisphericLight([0, 1, 0], 1)
    hemi.diffuseColor = [0.5, 0.8, 1.0]
    hemi.groundColor = [0.2, 0.3, 0.4]
    addToScene(scene, hemi)

    const sun = createDirectionalLight([-.4, -1, -.3], 1.6)
    sun.diffuse = [1, 0.9, 0.8]
    addToScene(scene, sun)
  }
}
