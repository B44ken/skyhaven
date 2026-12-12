// skyshot's enemies: drones, brutes, turrets, snipers, colossi and spiked mines, placed from world.json.
// there's no player health yet, so every hit is a shove scaled from skyshot's damage
import { addToScene, addVec3, lengthVec3, normalizeVec3, physicsRaycast, scaleVec3, setMeshVisible, subtractVec3, vec3, type EngineContext, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../../game'
import { Ability } from '../ability'
import { SphereHitbox, type CapsuleHitbox } from '../hitbox'
import { Entity, ManagedNode, registry } from '../index'
import { Mine } from './mine'
import { boltModel, droneModel, golemModel, mineModel, sentinelModel, type Model } from './models'

const now = () => performance.now() / 1000
const playerOf = (e: Entity) => e.game.entities.find(x => x instanceof registry.Player)
const dirTo = (a: Vec3, b: Vec3) => { const d = subtractVec3(b, a), l = lengthVec3(d); return l > 1e-6 ? scaleVec3(d, 1 / l) : vec3(0, 0, 0) }
const flat = (a: Vec3, b: Vec3) => Math.hypot(b.x - a.x, b.z - a.z)
/** clear line between two points: a hit counts only if it lands short of the target */
const sees = (game: Game, from: Vec3, to: Vec3) => {
  const ray = physicsRaycast(game.device.physics, from, to)
  return !ray.hasHit || ray.hitDistance > lengthVec3(subtractVec3(to, from)) - .8
}
/** skyshot damage becomes knockback: 50 damage ≈ the old mine's 12 m/s shove */
const shove = (p: Entity, from: Vec3, dmg: number) => {
  const k = dmg / 4
  p.vel = addVec3(p.vel, scaleVec3(dirTo(from, p.pos), k))
  p.vel.y += k * .6
}
/** yaw that points local -z (every model's front) along d */
const yawOf = (d: Vec3) => Math.atan2(-d.x, -d.z)

class FoeNode<M extends Model = Model> extends ManagedNode {
  constructor(owner: Entity, public model: M, lift: number, scale: number) {
    super(owner)
    model.root.position.set(0, -lift, 0)
    model.root.scaling.set(scale, scale, scale)
    this.child(model.root)
  }
  tick(dt: number) { super.tick(dt); this.model.update?.(now()) }
}

type Spec = { hp: number, r: number, lift?: number, scale?: number }
abstract class Foe<M extends Model = Model> extends Entity {
  home: Vec3
  r: number
  constructor(game: Game, props: { pos: Vec3 }, spec: Spec, model: (e: EngineContext) => M) {
    super(game, props)
    const lift = spec.lift ?? 0
    this.health = spec.hp
    this.r = spec.r
    this.pos = vec3(props.pos.x, props.pos.y + lift, props.pos.z)
    this.home = vec3(this.pos.x, this.pos.y, this.pos.z)
    this.node = new FoeNode(this, model(game.device.engine), lift, spec.scale ?? 1)
  }
  add = () => { addToScene(this.game.device.scene, this.node.root); this.hitbox = new SphereHitbox(this, this.r) }
  get model() { return (this.node as FoeNode<M>).model }
}

/** flies at the player while they're within leash of home, drifts back otherwise */
class Chase extends Ability {
  constructor(owner: Foe, public leash: number, public speed: number) { super(owner) }
  tick() {
    const o = this.owner as Foe, p = playerOf(o)
    const target = p && lengthVec3(subtractVec3(p.pos, o.home)) < this.leash ? p.pos : o.home
    const d = subtractVec3(target, o.pos), l = lengthVec3(d)
    o.vel = l < .3 ? vec3(0, 0, 0) : scaleVec3(d, Math.min(this.speed, l * 2) / l)
    if (target != o.home) o.rot.y = yawOf(d)
  }
}

/** rams: shoves the player on touch, once a second */
class Contact extends Ability {
  cooldown = 1
  constructor(owner: Foe, public dmg: number, public reach: number) { super(owner) }
  tick() {
    const o = this.owner as Foe, p = playerOf(o)
    if (p && lengthVec3(subtractVec3(p.pos, o.pos)) < o.r + this.reach) this.useSafe()
  }
  use() { const p = playerOf(this.owner); if (p) shove(p, this.owner.pos, this.dmg) }
}

class Bolt extends Entity {
  age = 0
  constructor(game: Game, props: { pos: Vec3, vel: Vec3, dmg: number, life: number }) {
    super(game, props)
    this.pos = vec3(props.pos.x, props.pos.y, props.pos.z)
    this.rot = vec3(Math.asin(Math.max(-1, Math.min(1, props.vel.y / lengthVec3(props.vel)))), yawOf(props.vel), 0)
    this.node = new ManagedNode(this)
    this.node.child(boltModel(game.device.engine).root)
  }
  declare dmg: number
  declare life: number
  add = () => addToScene(this.game.device.scene, this.node.root)
  tick(dt: number) {
    const next = addVec3(this.pos, scaleVec3(this.vel, dt)), p = playerOf(this)
    if (p && lengthVec3(subtractVec3(p.pos, next)) < 1) { shove(p, this.pos, this.dmg); return this.remove() }
    if ((this.age += dt) > this.life || physicsRaycast(this.game.device.physics, this.pos, next).hasHit) return this.remove()
    this.pos = next
    this.node.tick(dt)
  }
}

/** fires bolts at the player when it has a clear line within range */
class BoltTurret extends Ability {
  constructor(owner: Foe, public range: number, every: number, public speed = 15, public dmg = 20) { super(owner); this.cooldown = every }
  tick() {
    const o = this.owner, p = playerOf(o)
    if (p && lengthVec3(subtractVec3(p.pos, o.pos)) < this.range && sees(o.game, o.pos, p.pos)) this.useSafe()
  }
  use() {
    const o = this.owner, p = playerOf(o)!, d = dirTo(o.pos, p.pos)
    o.game.add(new Bolt(o.game, { pos: addVec3(o.pos, scaleVec3(d, 1.4)), vel: scaleVec3(d, this.speed), dmg: this.dmg, life: 3 }))
  }
}

/** turns a sentinel's head toward the player while they're near */
class Aim extends Ability {
  constructor(owner: Foe, public near: number) { super(owner) }
  tick() {
    const o = this.owner as Sentinel, p = playerOf(o)
    if (!p || lengthVec3(subtractVec3(p.pos, o.pos)) > this.near) return
    const d = dirTo(o.pos, p.pos)
    o.model.aim(yawOf(d), Math.atan2(d.y, Math.hypot(d.x, d.z)))
  }
}

/** sniper: glints for 4 s while it sees the player, then hits them unless they broke the line */
class Snipe extends Ability {
  charge = 0
  cooldown = 6
  constructor(owner: Foe, public near: number, public dmg = 40) { super(owner) }
  tick(dt: number) {
    const o = this.owner as Sentinel, p = playerOf(o)
    const ready = now() - this.lastUsed >= this.cooldown
    const seen = !!p && ready && lengthVec3(subtractVec3(p.pos, o.pos)) < this.near && sees(o.game, o.pos, p.pos)
    this.charge = seen ? this.charge + dt : 0
    o.model.glint(this.charge / 4)
    if (this.charge >= 4 && this.useSafe()) { shove(p!, o.pos, this.dmg); this.charge = 0 }
  }
}

/** colossus: walks at the player on its island, punches up close and stomps a ring that has to be jumped */
class Stomp extends Ability {
  ring = -1
  hit = false
  cooldown = 4
  constructor(owner: Foe, public scale: number) { super(owner) }
  tick(dt: number) {
    const o = this.owner as Colossus, p = playerOf(o), s = this.scale, feet = o.pos.y - o.lift
    if (this.ring >= 0) {
      this.ring += 12 * s * dt
      const w = o.model.warn
      w.scaling.set(this.ring, 1.4, this.ring)
      if (!this.hit && p && Math.abs(flat(p.pos, o.pos) - this.ring) < .8 && p.pos.y - (p.hitbox as CapsuleHitbox).height / 2 - feet < 1.4) {
        this.hit = true
        shove(p, o.pos, 40)
      }
      if (this.ring > 18 * s) { this.ring = -1; setMeshVisible(w, false) }
      return
    }
    if (p && flat(p.pos, o.pos) < 14 * s && Math.abs(p.pos.y - o.pos.y) < 6 * s) this.useSafe()
  }
  use() { this.ring = 0; this.hit = false; setMeshVisible((this.owner as Colossus).model.warn, true) }
}

class Walk extends Ability {
  constructor(owner: Foe, public leash: number, public sight: number, public speed: number, public reach: number) { super(owner) }
  cooldown = 1.2
  tick() {
    const o = this.owner as Foe, p = playerOf(o)
    if (!p || flat(p.pos, o.pos) > this.sight) { o.vel = vec3(0, 0, 0); return }
    const d = vec3(p.pos.x - o.pos.x, 0, p.pos.z - o.pos.z), l = Math.hypot(d.x, d.z)
    o.rot.y = yawOf(d)
    const next = addVec3(o.pos, scaleVec3(d, .5 / l))
    o.vel = l > o.r + this.reach * .8 && flat(next, o.home) < this.leash ? scaleVec3(d, this.speed / l) : vec3(0, 0, 0)
    if (l < o.r + this.reach && Math.abs(p.pos.y - o.pos.y) < 3) this.useSafe()
  }
  use() { const p = playerOf(this.owner); if (p) shove(p, this.owner.pos, 40) }
}

class Drone extends Foe {
  constructor(game: Game, props: { pos: Vec3 }) {
    super(game, props, { hp: 2, r: .75 }, droneModel)
    this.abilities = { chase: new Chase(this, 32, 14), contact: new Contact(this, 50, 1.2) }
  }
}

class Brute extends Foe {
  constructor(game: Game, props: { pos: Vec3 }) {
    super(game, props, { hp: 8, r: 1.4, scale: 1.9 }, droneModel)
    this.abilities = { chase: new Chase(this, 40, 8), contact: new Contact(this, 45, 1.2), turret: new BoltTurret(this, 36, 2.2) }
  }
}

class Sentinel extends Foe<ReturnType<typeof sentinelModel>> {
  constructor(game: Game, props: { pos: Vec3 }, sniper = false) {
    super(game, props, { hp: sniper ? 3 : 4, r: .8, lift: 1.6 }, sentinelModel)
    this.abilities = sniper ? { aim: new Aim(this, 70), snipe: new Snipe(this, 70) } : { aim: new Aim(this, 42), turret: new BoltTurret(this, 42, 1.15) }
  }
}

class Sniper extends Sentinel {
  constructor(game: Game, props: { pos: Vec3 }) { super(game, props, true) }
}

class Colossus extends Foe<ReturnType<typeof golemModel>> {
  lift = 3.3
  constructor(game: Game, props: { pos: Vec3 }) {
    super(game, props, { hp: 30, r: 2.1, lift: 3.3, scale: 1.5 }, golemModel)
    this.abilities = { walk: new Walk(this, 12, 24, 3.6, 4), stomp: new Stomp(this, 1.5) }
  }
}

/** the old mine's chase and blast with skyshot's spiked model, range and speed */
class SpikeMine extends Mine {
  node: ManagedNode = new FoeNode(this, mineModel(this.game.device.engine), 0, 1)
  constructor(game: Game, props: { pos: Vec3 }) {
    super(game, props)
    Object.assign(this.abilities.track, { radius: 36, speed: 7.2 })
  }
}

Object.assign(registry, { Drone, Brute, Sentinel, Sniper, Colossus, SpikeMine })
