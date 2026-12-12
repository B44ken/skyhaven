import { createFreeCamera, type FreeCamera, type SceneContext, type Vec3, vec3 } from '@babylonjs/lite'
import { Ability } from '../ability'
import type { Player } from './index'

export class Camera extends Ability {
  freecam: FreeCamera
  yaw = 0
  pitch = 0
  sens = 0.001
  eye = 1
  fov = 1.8
  zoom = 1

  constructor(owner: Player, scene: SceneContext) {
    super(owner)
    this.freecam = scene.camera = createFreeCamera(vec3(0, 0, 0), vec3(0, 0, 1))
    this.freecam.fov = this.fov
    this.freecam.nearPlane = 0.01
  }

  look(dx: number, dy: number) {
    const s = this.sens / this.zoom
    this.yaw -= dx * s
    this.pitch = Math.max(-1.57, Math.min(1.57, this.pitch - dy * s))
  }

  forward = () => ({ x: Math.sin(this.yaw), z: -Math.cos(this.yaw) } )
  right = () => ({ x: Math.cos(this.yaw), z: Math.sin(this.yaw) })
  dir = (): Vec3 => {
    const cp = Math.cos(this.pitch)
    return vec3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp)
  }
  eyePos = (): Vec3 => vec3(this.owner.pos.x, this.owner.pos.y + this.eye, this.owner.pos.z)

  tick() {
    const { look } = this.owner.game.input
    this.look(look.x, look.y)
    this.freecam.fov = this.fov / this.zoom
    this.update(this.owner.pos)
  }

  update(pos: Vec3) {
    const cp = Math.cos(this.pitch), x = pos.x, y = pos.y + this.eye, z = pos.z
    this.freecam.position.set(x, y, z)
    this.freecam.target.set(x + Math.sin(this.yaw) * cp, y + Math.sin(this.pitch), z - Math.cos(this.yaw) * cp)
  }
}
