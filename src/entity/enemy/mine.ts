import { createBox, createStandardMaterial, lengthVec3, subtractVec3, addVec3, normalizeVec3, scaleVec3 } from '@babylonjs/lite'
import { Entity, ManagedNode, registry } from '../index'
import { Ability } from '../ability'
import { Player } from '../player'
import type { SphereHitbox } from '../hitbox'

class MineNode extends ManagedNode {
  constructor(owner: Entity) {
    super(owner)
    const mesh = createBox(owner.game.device.engine, 0.8)
    mesh.material = Object.assign(createStandardMaterial(), { diffuseColor: [0.9, 0.3, 0.2] })
    this.child(mesh)
  }

  tick(dt: number) {
    this.owner.rot.y += 0.2 * dt
    super.tick()
  }
}

class TrackPlayer extends Ability {
  radius = 80
  speed = 8

  tick() {
    const player = this.owner.game.entities.find(e => e instanceof Player)
    if (!player) return
    const dist = lengthVec3(subtractVec3(player.pos, this.owner.pos))
    if(dist > this.radius) return
    this.owner.vel = scaleVec3(normalizeVec3(subtractVec3(player.pos, this.owner.pos)), this.speed)
  }
}

class Detonate extends Ability {
  power = 12

  /** Sphere against upright capsule. The slack covers the 0.05 gap the character controller keeps from solids. */
  touching(player: Player) {
    const d = subtractVec3(player.pos, this.owner.pos), { radius, height } = player.hitbox
    d.y = Math.max(Math.abs(d.y) - (height / 2 - radius), 0)
    return lengthVec3(d) <= (this.owner.hitbox as SphereHitbox).radius + radius + 0.1
  }

  use() {
    const player = this.owner.game.entities.find(e => e instanceof Player)
    if (!player || !this.touching(player)) return
    player.vel = addVec3(player.vel, scaleVec3(normalizeVec3(subtractVec3(player.pos, this.owner.pos)), this.power))
    player.vel.y += this.power
  }

  tick() {
    const player = this.owner.game.entities.find(e => e instanceof Player)
    if (!player || !this.touching(player)) return
    this.use()
    this.owner.remove()
  }
}

export class Mine extends Entity {
  health = 2
  radius = 0.6

  node: ManagedNode = new MineNode(this)
  abilities: Record<string, Ability> = {
    track: new TrackPlayer(this),
    detonate: new Detonate(this)
  }

  die = () => {
    this.abilities.detonate.use()
    this.remove()
  }
}

registry.Mine = Mine
