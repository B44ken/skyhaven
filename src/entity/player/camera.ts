import { createFreeCamera, type FreeCamera, type SceneContext, type Vec3, vec3 } from '@babylonjs/lite'
import { Ability } from '../ability'
import type { Player } from './index'
import { prefs } from '../../game/settings'

export class Camera extends Ability {
  freecam: FreeCamera
  yaw = 0
  pitch = 0
  sens = .0011
  eye = .67
  get fov() { return prefs.fov * Math.PI / 180 }
  zoom = 1
  // view punches, 0..~1 each, the strongest pending one wins; they wear off on their own
  shake = 0
  kick = 0
  fovKick = 0
  // head bob runs with your speed on the ground; sway is recent mouse travel, which the gun lags behind
  bobT = 0
  bob = 0
  sway = { x: 0, y: 0 }

  constructor(owner: Player, scene: SceneContext) {
    super(owner)
    this.freecam = scene.camera = createFreeCamera(vec3(0, 0, 0), vec3(0, 0, 1))
    this.freecam.fov = this.fov
    this.freecam.nearPlane = 0.01
  }

  look(dx: number, dy: number) {
    const s = this.sens * prefs.sensitivity / this.zoom
    this.yaw -= dx * s
    this.pitch = Math.max(-1.57, Math.min(1.57, this.pitch - dy * s * (prefs.invertY ? -1 : 1)))
  }

  forward = () => ({ x: Math.sin(this.yaw), z: -Math.cos(this.yaw) } )
  right = () => ({ x: Math.cos(this.yaw), z: Math.sin(this.yaw) })
  dir = (): Vec3 => {
    const cp = Math.cos(this.pitch)
    return vec3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp)
  }
  eyePos = (): Vec3 => vec3(this.owner.pos.x, this.owner.pos.y + this.eye, this.owner.pos.z)

  feel({ fov = 0, shake = 0, kick = 0 }: { fov?: number, shake?: number, kick?: number }) {
    this.fovKick = Math.max(this.fovKick, fov)
    this.shake = Math.max(this.shake, shake)
    this.kick = Math.max(this.kick, kick)
  }

  tick(dt: number) {
    const { look } = this.owner.game.input, { x, z } = this.owner.vel
    this.look(look.x, look.y)
    const hs = Math.hypot(x, z), grounded = this.owner.grounded
    this.sway = { x: (this.sway.x + look.x) * Math.exp(-12 * dt), y: (this.sway.y + look.y) * Math.exp(-12 * dt) }
    this.bobT += dt * (grounded ? 2 + Math.min(10, hs) : .5)
    this.bob = grounded ? Math.sin(this.bobT * 1.2) * .03 * Math.min(1, hs / 5) : 0
    this.shake *= Math.exp(-9 * dt)
    this.kick *= Math.exp(-12 * dt)
    this.fovKick *= Math.exp(-2.5 * dt)
    // widens with speed, and punches out on a dash or a blast
    const fov = (this.fov + (Math.min(Math.max((Math.hypot(x, z) - 7) * .9, 0), 14) + this.fovKick * 6) * Math.PI / 180) / this.zoom
    this.freecam.fov += (fov - this.freecam.fov) * Math.min(1, (this.zoom > 1 ? 20 : 8) * dt)
    this.update(this.owner.pos)
  }

  update(pos: Vec3) {
    const a = this.shake * .12 * prefs.shake, j = () => (Math.random() * 2 - 1) * a
    const cp = Math.cos(this.pitch), x = pos.x + j(), y = pos.y + this.eye + this.bob + j(), z = pos.z + j()
    this.freecam.position.set(x, y, z)
    this.freecam.target.set(x + Math.sin(this.yaw) * cp, y + Math.sin(this.pitch), z - Math.cos(this.yaw) * cp)
  }
}
