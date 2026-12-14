// skyshot's launch pads: standing on one flings you along dir at speed, and up at up (both authored at gravity 25)
import { addToScene, vec3, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../game'
import { Entity, ManagedNode, registry } from './index'
import { model } from '../render/models'

const GRAVITY = 20, K = Math.sqrt(GRAVITY / 25), COOLDOWN = .7

class PadNode extends ManagedNode {
  constructor(owner: Pad) {
    super(owner)
    const m = model('pad'), [sx, sz] = owner.size, side = Math.abs(owner.dir.x) > Math.abs(owner.dir.z)
    // the model is 4x4 with its chevrons along z; size is world [x, z], so swap it when the pad faces sideways
    m.scaling.set((side ? sz : sx) / 4, 1, (side ? sx : sz) / 4)
    this.child(m)
  }
}

export class Pad extends Entity {
  // ticked, but nothing to shoot
  add = () => addToScene(this.game.device.scene, this.node.root)
  cd = 0
  dir: Vec3
  size: number[]
  speed: number
  up: number

  constructor(game: Game, props: { pos: Vec3, dir: number[], size?: number[], speed?: number, up?: number }) {
    super(game, props)
    const [x, , z] = props.dir, l = Math.hypot(x, z) || 1
    this.dir = vec3(x / l, 0, z / l)
    this.size = props.size ?? [4, 4]
    this.speed = props.speed ?? 18
    this.up = props.up ?? 12
    this.rot = vec3(0, Math.atan2(-this.dir.x, -this.dir.z), 0)
    this.node = new PadNode(this)
  }

  tick(dt: number) {
    const p = this.game.player
    this.cd = Math.max(0, this.cd - dt)
    if (this.cd > 0 || !p?.grounded) return
    const { radius, height } = p.hitbox, feet = p.pos.y - height / 2
    if (Math.abs(p.pos.x - this.pos.x) > Math.max(.1, this.size[0] / 2 - radius) || Math.abs(p.pos.z - this.pos.z) > Math.max(.1, this.size[1] / 2 - radius)
      || Math.abs(feet - this.pos.y) > .5) return
    p.vel = vec3(this.dir.x * this.speed * K, Math.max(p.vel.y, this.up * K), this.dir.z * this.speed * K)
    p.grounded = false
    p.camera.feel({ fov: 1 })
    this.cd = COOLDOWN
  }
}

registry.Pad = Pad
