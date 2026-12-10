import { Ability } from '../entity/ability'
import type { Entity } from '../entity'

export class Input extends Ability {
  held = new Set<string>()
  pressed = new Set<string>()
  look = { x: 0, y: 0 }

  constructor(owner: Entity, canvas: HTMLCanvasElement) {
    super(owner)

    addEventListener('keydown', e => {
      this.pressed.add(e.code)
      this.held.add(e.code)
    })
    
    addEventListener('keyup', e => this.held.delete(e.code))
    
    addEventListener('mousemove', e => {
      if (document.pointerLockElement == canvas)
        this.look = { x: this.look.x + e.movementX, y: this.look.y + e.movementY }
    })
    
    canvas.addEventListener('mousedown', () => canvas.requestPointerLock())

    // mouse buttons only count while playing (locked), so the first click just captures
    addEventListener('mousedown', e => {
      if (document.pointerLockElement !== canvas) return
      this.pressed.add(`Mouse${e.button}`)
      this.held.add(`Mouse${e.button}`)
    })
    addEventListener('mouseup', e => this.held.delete(`Mouse${e.button}`))
  }

  moveInput() {
    const x = Number(this.held.has('KeyA')) - Number(this.held.has('KeyD'))
    const z = Number(this.held.has('KeyW')) - Number(this.held.has('KeyS'))
    const len = Math.hypot(x, z)
    return len ? { x: x / len, z: z / len } : { x: 0, z: 0 }
  }

  tick() {
    this.pressed.clear()
    this.look = { x: 0, y: 0 }
  }
}
