import { addToScene, createDirectionalLight, createHemisphericLight, createMeshFromData, createSphere, onBeforeRender, setFog, type EngineContext, type SceneContext } from '@babylonjs/lite'
import { hex, mat, mix, norm, shade, type V3 } from '../render/soup'
import world from '../world/world.json'

const { skyTop, skyHorizon, fogDensity, sunDir, sun, sky, ground } = world.sky
const R = 5000, top = hex(skyTop), horizon = hex(skyHorizon), below = shade(horizon, .82)

/** skyshot's sky gradient: zenith color from 40° up, horizon color at the horizon, darker under it */
const color = (el: number): V3 => el > 0 ? mix(horizon, top, Math.min(1, el / .7)) : mix(horizon, below, Math.min(1, -el / .35))

/** a dome around the camera, colored per vertex by elevation, seen from inside */
const dome = (engine: EngineContext) => {
  const P: number[] = [], N: number[] = [], C: number[] = [], I: number[] = [], rows = 40, cols = 48
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const el = Math.PI / 2 - i * Math.PI / rows, az = j * 2 * Math.PI / cols
    const d: V3 = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)]
    P.push(...d.map(v => v * R)); N.push(...d.map(v => -v)); C.push(...color(el), 1)
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const a = i * (cols + 1) + j, b = a + cols + 1
    I.push(a, b, a + 1, a + 1, b, b + 1) // wound to face the centre
  }
  const m = createMeshFromData(engine, 'sky', new Float32Array(P), new Float32Array(N), new Uint32Array(I), undefined, undefined, undefined, new Float32Array(C))
  m.material = mat('#ffffff', 0, { unlit: true })
  return m
}

/** hemisphere fill and a sun, from the world's colors; the gun overlay uses these alone */
export const lights = (scene: SceneContext) => {
  const hemi = createHemisphericLight([0, 1, 0], 1)
  hemi.diffuseColor = hex(sky)
  hemi.groundColor = hex(ground)
  addToScene(scene, hemi)
  const light = createDirectionalLight(sunDir as V3, 1.6)
  light.diffuse = hex(sun)
  addToScene(scene, light)
}

/** skyshot's sky: gradient dome, sun disc and the lights */
export class Sky {
  constructor(scene: SceneContext) {
    const engine = scene.surface.engine
    scene.clearColor = { r: horizon[0], g: horizon[1], b: horizon[2], a: 1 }
    if (fogDensity) setFog(scene, { mode: 2, density: fogDensity, start: 0, end: 1, color: horizon })

    const domeMesh = dome(engine), disc = createSphere(engine, { segments: 12, diameter: R * .05 }), toSun = norm(sunDir.map(v => -v) as V3)
    disc.material = mat(sun, 0, { unlit: true })
    addToScene(scene, domeMesh)
    addToScene(scene, disc)
    onBeforeRender(scene, () => { // both ride along with the camera, so they never get closer
      const m = scene.camera?.worldMatrix
      if (!m) return
      domeMesh.position.set(m[12], m[13], m[14])
      disc.position.set(m[12] + toSun[0] * R * .9, m[13] + toSun[1] * R * .9, m[14] + toSun[2] * R * .9)
    })
    lights(scene)
  }
}
