import HavokPhysics from '@babylonjs/havok'
import {
  createEngine, createHavokWorld, createSceneContext, enableStandardVertexColors, onBeforeRender, registerScene, resizeEngine, startEngine,
  type EngineContext, type PhysicsWorld, type SceneContext,
} from '@babylonjs/lite'
import { loadModels } from '../render/models'
import { loadProps } from '../render/props'

export class Device {
  canvas: HTMLCanvasElement = document.querySelector('canvas')!
  engine!: EngineContext
  scene!: SceneContext
  physics!: PhysicsWorld

  async start() {
    this.engine = await createEngine(this.canvas)
    await loadModels(this.engine)
    await loadProps(this.engine)
    this.scene = createSceneContext(this.engine)
    enableStandardVertexColors()
    this.physics = createHavokWorld(this.scene, await HavokPhysics())
    addEventListener('resize', () => resizeEngine(this.engine))
  }

  async run(frame: (dt: number) => void) {
    onBeforeRender(this.scene, ms => frame(Math.min(ms, 50) / 1000))
    await registerScene(this.scene)
    await startEngine(this.engine)
  }
}
