import { addVec3, createStandardMaterial, createTube, normalizeVec3, physicsRaycast, scaleVec3, setMeshVisible, subtractVec3, vec3 } from '@babylonjs/lite'
import { Entity, ManagedNode, registry } from '../index'
import { Ability } from '../ability'
import { model } from '../../render/models'

const SIZE = 3.3, LIFT = 3.3, REACH = 4, SPEED = 3.6, LEASH = 12, SIGHT = 24
// stomp: a red ring spreads from its feet at WAVE m/s, HIGH m tall out to FULL m, shrinking to nothing at END m
const WAVE = 12, HIGH = 1.4, FULL = 14, END = 18
const flat = (a: { x: number, z: number }, b: { x: number, z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

/** Getting crossed by the ring with your feet below its top is a hit: jump over it. */
class Stomp extends Ability {
  cooldown = 3.2
  wave = -1
  hit = false

  ring = (() => {
    const ring = createTube(this.owner.game.device.engine, { path: [vec3(0, 0, 0), vec3(0, 1, 0)], radius: 1, tessellation: 48, cap: 0 })
    ring.material = Object.assign(createStandardMaterial(), { diffuseColor: [1, .16, .16], emissiveColor: [1, .16, .16], disableLighting: true, alpha: .3, backFaceCulling: false })
    ring.position.y = -LIFT
    setMeshVisible(ring, false)
    this.owner.node.root.children.push(ring)
    return ring
  })()

  use() {
    this.wave = 0
    this.hit = false
  }

  tick(dt: number) {
    const e = this.owner, p = e.game.player, feet = e.pos.y - LIFT
    if (p && this.wave < 0 && Math.abs(p.pos.y - feet) < 8 && flat(p.pos, e.pos) < END) this.useSafe()
    if (this.wave >= 0 && (this.wave += WAVE * dt) > END) this.wave = -1
    setMeshVisible(this.ring, this.wave > 0)
    if (this.wave <= 0 || !p) return
    const h = HIGH * Math.min(1, (END - this.wave) / (END - FULL)), above = p.pos.y - p.hitbox.height / 2 - feet
    this.ring.scaling.set(this.wave, h, this.wave)
    if (!this.hit && above > -1 && above < h && Math.abs(flat(p.pos, e.pos) - this.wave) < .6) {
      this.hit = true
      p.hurt(40)
    }
  }
}

/** Up close it hits you and knocks you back. */
class Punch extends Ability {
  use() {
    const p = this.owner.game.player!, away = normalizeVec3(subtractVec3(p.pos, this.owner.pos))
    p.hurt(40)
    p.vel = addVec3(p.vel, scaleVec3(away, 8))
  }

  tick() {
    const p = this.owner.game.player
    if (p && flat(p.pos, this.owner.pos) < REACH && Math.abs(p.pos.y - this.owner.pos.y) < LIFT) this.useSafe()
  }
}

/** Walks its own island toward you: never off an edge, never far from home. */
class Walk extends Ability {
  home = { ...this.owner.pos }

  tick(dt: number) {
    const e = this.owner, p = e.game.player
    if (!p) return
    const d = flat(p.pos, e.pos), dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z
    e.rot.y = Math.atan2(-dx, -dz)
    if (d > SIGHT || d < REACH * .8 || Math.abs(p.pos.y - e.pos.y) > 8) return
    const next = vec3(e.pos.x + dx * SPEED * dt / d, e.pos.y, e.pos.z + dz * SPEED * dt / d), feet = e.pos.y - LIFT
    const ground = physicsRaycast(e.game.device.physics, vec3(next.x, feet + 1, next.z), vec3(next.x, feet - 1.5, next.z)).hasHit
    if (ground && flat(next, this.home) < LEASH) e.pos = next
  }
}

class ColossusNode extends ManagedNode {
  constructor(owner: Colossus) {
    super(owner)
    const m = model('golem')
    m.position.y = -LIFT
    m.scaling.set(SIZE, SIZE, SIZE)
    this.child(m)
  }
}

/** Skyshot's boss: a golem at 3.3x. Its stomp reaches most of its island, so stay in the air. */
export class Colossus extends Entity {
  health = 1200
  radius = 2.1
  scrap = 25
  node: ManagedNode = new ColossusNode(this)
  abilities: Record<string, Ability> = { walk: new Walk(this), punch: new Punch(this), stomp: new Stomp(this) }
}

registry.Colossus = Colossus
