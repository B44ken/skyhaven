import { createBox, createStandardMaterial, vec3 } from '@babylonjs/lite'
import { ManagedNode, registry } from '../index'
import { Ability } from '../ability'
import { kill } from '../blast'
import { Chase, Flier } from './drone'

class MineNode extends ManagedNode {
  constructor(owner: Mine) {
    super(owner)
    const mesh = createBox(owner.game.device.engine, 0.8)
    mesh.material = Object.assign(createStandardMaterial(), { diffuseColor: [0.9, 0.3, 0.2] })
    this.child(mesh)
  }

  tick() {
    const t = this.owner.game.time
    this.owner.rot = vec3(t * .7, t * 1.1, 0)
    super.tick()
  }
}

/** goes off on touch: its own blast, so it hurts */
class Detonate extends Ability<Mine> {
  tick() {
    if (this.owner.game.player?.touches(this.owner.pos, 1.4)) kill(this.owner, false)
  }
}

/** drifts after you and goes off on touch */
export class Mine extends Flier {
  blast = 1.25
  health = 1
  radius = 0.6
  scrap = 1
  leash = 36
  speed = 7.2
  tilts = false

  node: ManagedNode = new MineNode(this)
  abilities: Record<string, Ability> = {
    chase: new Chase(this),
    detonate: new Detonate(this)
  }
}

registry.Mine = Mine
