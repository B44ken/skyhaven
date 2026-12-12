import { createStandardMaterial, createTube, physicsRaycast, setMeshVisible, vec3 } from '@babylonjs/lite'
import { ManagedNode, registry } from '../index'
import { Enemy } from './index'
import { Ability } from '../ability'
import { model } from '../../render/models'

const SPEED = 3.6, LEASH = 12, SIGHT = 24
// stomp: a red ring spreads from its feet at WAVE m/s, HIGH m tall out to FULL m, shrinking to nothing at END m
const WAVE = 12, HIGH = 1.4, FULL = 14, END = 18
const flat = (a: { x: number, z: number }, b: { x: number, z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

/** Getting crossed by the ring with your feet below its top is a hit: jump over it. */
class Stomp extends Ability<Golem> {
  cooldown = this.owner.k.stomp.every
  lastUsed = this.owner.game.time - this.cooldown + 1 + Math.random()
  wave = -1
  hit = false

  ring = (() => {
    const ring = createTube(this.owner.game.device.engine, { path: [vec3(0, 0, 0), vec3(0, 1, 0)], radius: 1, tessellation: 48, cap: 0 })
    ring.material = Object.assign(createStandardMaterial(), { diffuseColor: [1, .16, .16], emissiveColor: [1, .16, .16], disableLighting: true, alpha: .3, backFaceCulling: false })
    ring.position.y = -this.owner.k.lift
    setMeshVisible(ring, false)
    this.owner.node.root.children.push(ring)
    return ring
  })()

  use() {
    this.wave = 0
    this.hit = false
    this.owner.game.player?.camera.feel({ shake: .3 })
  }

  tick(dt: number) {
    const e = this.owner, p = e.game.player, feet = e.pos.y - e.k.lift
    if (p && this.wave < 0 && Math.abs(p.pos.y - feet) < 8 && flat(p.pos, e.pos) < END) this.useSafe()
    if (this.wave >= 0 && (this.wave += WAVE * dt) > END) this.wave = -1
    setMeshVisible(this.ring, this.wave > 0)
    if (this.wave <= 0 || !p) return
    const h = HIGH * Math.min(1, (END - this.wave) / (END - FULL)), above = p.pos.y - p.hitbox.height / 2 - feet
    this.ring.scaling.set(this.wave, h, this.wave)
    if (!this.hit && above > -1 && above < h && Math.abs(flat(p.pos, e.pos) - this.wave) < .6) {
      this.hit = true
      p.hurt(e.k.stomp.damage, e.pos)
    }
  }
}

/** Up close it hits you, which knocks you back. */
class Punch extends Ability<Golem> {
  use() {
    this.owner.game.player!.hurt(40, this.owner.pos)
  }

  tick() {
    const e = this.owner, p = e.game.player
    if (p && flat(p.pos, e.pos) < e.k.reach && Math.abs(p.pos.y - e.pos.y) < e.k.lift) this.useSafe()
  }
}

/** Walks its own island toward you: never off an edge, never far from home. */
class Walk extends Ability<Golem> {
  home = { ...this.owner.pos }

  tick(dt: number) {
    const e = this.owner, p = e.game.player
    if (!p) return
    const d = flat(p.pos, e.pos), dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z
    e.rot.y = Math.atan2(-dx, -dz)
    if (d > (e.hunts ? SIGHT * 3 : SIGHT) || d < e.k.reach * .8 || Math.abs(p.pos.y - e.pos.y) > 8) return
    const next = vec3(e.pos.x + dx * SPEED * dt / d, e.pos.y, e.pos.z + dz * SPEED * dt / d), feet = e.pos.y - e.k.lift
    const ground = physicsRaycast(e.game.device.physics, vec3(next.x, feet + 1, next.z), vec3(next.x, feet - 1.5, next.z)).hasHit
    if (ground && (e.hunts || flat(next, this.home) < LEASH)) e.pos = next
  }
}

class GolemNode extends ManagedNode {
  constructor(owner: Golem) {
    super(owner)
    const m = model('golem')
    m.position.y = -owner.k.lift
    m.scaling.set(owner.k.size, owner.k.size, owner.k.size)
    this.child(m)
  }
}

/** Slow and heavy: walks its own island toward you, punches up close, stomps anyone on the ground nearby. */
export class Golem extends Enemy {
  static lift = 2.2
  static k = { size: 1, lift: 2.2, reach: 2.8, health: 480, radius: 1.4, scrap: 8, head: { lift: 1.6, r: .55 }, blast: 1.8, stomp: { damage: 35, every: 2.6 } }
  k = (this.constructor as typeof Golem).k
  health = this.k.health
  radius = this.k.radius
  scrap = this.k.scrap
  head = this.k.head
  blast = this.k.blast
  node: ManagedNode = new GolemNode(this)
  abilities: Record<string, Ability> = { walk: new Walk(this), punch: new Punch(this), stomp: new Stomp(this) }
}

/** Skyshot's boss: a golem at 3.3x. Its stomp reaches most of its island, so stay in the air. */
export class Colossus extends Golem {
  static lift = 3.3
  static k = { size: 3.3, lift: 3.3, reach: 4, health: 1200, radius: 2.1, scrap: 25, head: { lift: 2.4, r: .8 }, blast: 2.6, stomp: { damage: 40, every: 3.2 } }
}

registry.Golem = Golem
registry.Colossus = Colossus
