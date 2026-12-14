import { addToScene, createFreeCamera, createOverlayScene, registerScene, vec3, type FreeCamera, type SceneContext, type SceneNode } from '@babylonjs/lite'
import { lights } from '../game/sky'
import { prefs } from '../game/settings'

/** Draws a weapon over the world with its own camera, lights and depth. */
export class WeaponView {
  cam: FreeCamera = createFreeCamera(vec3(0, 0, 0), vec3(0, 0, 1))

  constructor(world: SceneContext, model: SceneNode) {
    const { rt, rst } = world.defaultRenderTask!.config
    const scene = createOverlayScene(world, { rt, rst })
    scene.camera = this.cam
    this.cam.fov = 50 * Math.PI / 180
    this.cam.nearPlane = 0.01
    lights(scene)
    addToScene(scene, model)
    registerScene(scene)
  }

  follow({ position: p, target: t }: FreeCamera) {
    this.cam.position.set(p.x, p.y, p.z)
    this.cam.target.set(t.x, t.y, t.z)
    this.cam.fov = prefs.gunFov * Math.PI / 180
  }
}
