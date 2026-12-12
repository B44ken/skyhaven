import { addVec3, lengthVec3, physicsRaycast, scaleVec3, subtractVec3 } from '@babylonjs/lite'
import { ManagedNode, registry } from '../index'
import { Enemy } from './index'
import { Ability } from '../ability'
import { find, model } from '../../render/models'
import { BoltTurret } from './drone'

const LIFT = 1.6, AIM = 4

/** Owner to the player's eye, if it's in range and nothing solid is in the way. */
const sight = (e: Enemy) => {
  const p = e.game.player
  if (!p) return
  const to = subtractVec3(p.eye(), e.pos), d = lengthVec3(to)
  if (d > (e.hunts ? 140 : 70)) return
  const ray = physicsRaycast(e.game.device.physics, addVec3(e.pos, scaleVec3(to, (e.radius + .1) / d)), addVec3(e.pos, to))
  if (!ray.hasHit || ray.body == p.hitbox.body) return to
}

/** Glints while it aims, then hits if it still sees you. Break line of sight or shoot it and it starts over. */
class Snipe extends Ability<Enemy> {
  cooldown = 6
  lastUsed = Math.random() * 2 - 5
  charge = 0
  health = 0

  use() {
    this.charge = .001
    this.health = this.owner.health
  }

  tick(dt: number) {
    const seen = sight(this.owner)
    if (!this.charge) return void (seen && this.useSafe())
    if (!seen || this.owner.health < this.health) return void (this.charge = 0)
    if ((this.charge += dt) < AIM) return
    this.owner.game.player?.hurt(40, this.owner.pos)
    this.charge = 0
  }
}

class SniperNode extends ManagedNode {
  model = model('sentinel')
  charge = () => (this.owner.abilities.snipe as Snipe | undefined)?.charge ?? 0
  yaw = find(this.model, 'yaw')!
  pitch = find(this.model, 'pitch')!
  glint = find(this.model, 'glint')!

  constructor(owner: Sniper) {
    super(owner)
    this.model.position.y = -LIFT
    this.child(this.model)
  }

  tick() {
    const p = this.owner.game.player, f = this.charge() / AIM, s = f ? .3 + f * f * 2.2 : 0
    if (p) {
      const d = subtractVec3(p.eye(), this.owner.pos)
      this.yaw.rotation.set(0, Math.atan2(-d.x, -d.z), 0)
      this.pitch.rotation.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), 0, 0)
    }
    this.glint.scaling.set(s, s, s)
    super.tick()
  }
}

/** Skyshot's sentinel turret: far off and anchored, you see the glint before you feel it. */
export class Sniper extends Enemy {
  static lift = LIFT
  health = 120
  radius = .8
  scrap = 5
  node: ManagedNode = new SniperNode(this)
  abilities: Record<string, Ability> = { snipe: new Snipe(this) }
}

registry.Sniper = Sniper

/** a fixed turret on the same mount: no long shot, but it fires leading bolts whenever it sees you */
export class Sentinel extends Enemy {
  static lift = LIFT
  health = 160
  radius = .8
  scrap = 3
  node: ManagedNode = new SniperNode(this)
  abilities: Record<string, Ability> = { turret: new BoltTurret(this, 42, 1.15) }
}

registry.Sentinel = Sentinel
