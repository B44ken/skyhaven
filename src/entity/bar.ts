// skyshot's enemy health bar: over the hit sphere, turned to the player, draining right to left; hidden at full health
import { addToScene, createBox, createStandardMaterial, createTransformNode, removeFromScene, setMeshVisible } from '@babylonjs/lite'
import type { Entity } from './index'

const flat = (c: number[]) => Object.assign(createStandardMaterial(), { diffuseColor: c, emissiveColor: c, disableLighting: true })

export class Bar {
  root = createTransformNode('hpbar')
  fill
  w: number
  max: number

  constructor(public owner: Entity) {
    const { engine } = owner.game.device, h = .1
    this.w = Math.max(.9, owner.radius * 1.5)
    this.max = owner.health
    const back = createBox(engine, { width: this.w + .06, height: h + .06, depth: .02 })
    back.material = flat([.08, .09, .11])
    this.fill = createBox(engine, { width: this.w, height: h, depth: .04 })
    this.fill.material = flat([1, .3, .37])
    this.root.children.push(back, this.fill)
    setMeshVisible(this.root, false)
    addToScene(owner.game.device.scene, this.root)
  }

  tick = () => {
    const { owner, w } = this, f = Math.max(0, owner.health / this.max), eye = owner.game.player?.camera.eyePos()
    setMeshVisible(this.root, f < 1 && !!eye)
    if (f >= 1 || !eye) return
    const { x, y, z } = owner.pos
    this.root.position.set(x, y + (owner.head ? owner.head.lift + owner.head.r : owner.radius) + .45, z)
    this.root.rotation.set(0, Math.atan2(eye.x - x, eye.z - z), 0)
    this.fill.scaling.set(Math.max(f, 1e-3), 1, 1)
    this.fill.position.set((1 - f) * w / 2, 0, 0)
  }

  dispose = () => removeFromScene(this.owner.game.device.scene, this.root)
}
