import { lengthVec3, normalizeVec3, subtractVec3, vec3, type Vec3 } from '@babylonjs/lite'
import { Entity, registry } from '../index'
import type { Enemy } from '../enemy'
import { Ability } from '../ability'
import { Character } from '../body'
import { CapsuleHitbox } from '../hitbox'
import { Camera } from './camera'
import { Dash, Jump, Movement } from './abilities'
import { Loadout } from '../../weapon'
import { Npc, anchors } from '../quest'
import { commit, save, skill } from '../../game/save'
import { Combo } from '../../game/combo'
import { abyss } from '../island'

// health comes back at REGEN hp/s once you've gone DELAY seconds unhurt
const DELAY = 6, REGEN = 12
export const maxHealth = () => 75 + 25 * skill('vitality')

export class Player extends Entity {
  health = maxHealth()
  energy = 100
  /** i-frames after a hit, seconds */
  grace = 0
  sinceHurt = 0
  spawn = { ...this.pos }
  hitbox: CapsuleHitbox = new CapsuleHitbox(this)
  abilities: Record<string, Ability> = {
    movement: new Movement(this),
    jump: new Jump(this),
    dash: new Dash(this),
    body: new Character(this),
    camera: new Camera(this, this.game.device.scene),
  }

  loadout = new Loadout(this)
  /** the gun in your hand */
  get weapon() { return this.loadout.current }
  get camera() { return this.abilities.camera as Camera }
  eye = () => this.camera.eyePos()

  /** no game over yet: any quest under way is lost, and you're back at full health with a full mag at the start
   *  or the nearest beacon you've shot down for good, whichever is closer to where you went down */
  die() {
    this.bank(this.combo.kills, this.combo.end())
    this.game.entities.forEach(e => e instanceof Npc && e.fail('You went down, and the beacons came back to full. Come and try again.'))
    const d = (a: Vec3) => lengthVec3(subtractVec3(a, this.pos))
    const at = [vec3(this.spawn.x, this.spawn.y, this.spawn.z), ...anchors(this.game).map(b => vec3(b.x, b.y + 1.2, b.z))].reduce((a, b) => d(b) < d(a) ? b : a)
    this.health = maxHealth()
    this.energy = 100
    this.grace = 0
    this.vel = vec3(0, 0, 0)
    this.weapon.mag = this.weapon.gun.mag
    this.weapon.reloading = 0
    this.hitbox.cc.setPosition(at)
    Object.assign(this.pos, at)
  }

  /** knocked away from where it came from, then half a second of i-frames */
  hurt = (n: number, from?: Vec3) => {
    if (n <= 0 || this.grace > 0) return
    this.grace = .5
    this.sinceHurt = 0
    this.health -= n
    ;(this.abilities.camera as Camera).feel({ shake: .3 })
    if (!from) return
    // where it came from on screen, for the hud: 0 ahead, 90 to the right
    const yaw = this.camera.yaw, dx = from.x - this.pos.x, dz = from.z - this.pos.z
    this.hurtFrom = { at: this.game.time, angle: Math.atan2(-dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) - dz * Math.cos(yaw)) * 180 / Math.PI }
    const a = normalizeVec3(subtractVec3(this.pos, from))
    this.vel.x += a.x * 5
    this.vel.z += a.z * 5
    this.vel.y = Math.max(this.vel.y, 4)
  }

  /** Is a sphere of radius r at c touching your upright capsule? */
  touches = (c: Vec3, r: number) => {
    const d = subtractVec3(this.pos, c), { radius, height } = this.hitbox
    d.y = Math.max(Math.abs(d.y) - (height / 2 - radius), 0)
    return lengthVec3(d) <= r
  }

  hurtFrom = { at: -Infinity, angle: 0 }
  combo = new Combo()
  /** the last combo paid out, for the hud */
  paid = { text: '', at: -Infinity }

  /** a kill scores into the combo, refills energy and the air jump, and covers you through its blast */
  kill = (e: Enemy) => {
    const { x, y, z } = this.vel
    this.combo.kill({ scrap: e.scrap, weapon: this.weapon.name, speed: Math.hypot(x, y, z), dist: lengthVec3(subtractVec3(e.pos, this.pos)) })
    this.grace = Math.max(this.grace, .6)
    this.energy = Math.min(100, this.energy + 30)
    ;(this.abilities.jump as Jump).canDouble = true
  }

  /** a combo closed: pay its scrap */
  bank = (n: number, pay: number) => {
    if (!pay) return
    save.scrap += pay
    commit()
    this.paid = { text: `${n}x combo · +${pay} scrap`, at: this.game.time }
  }

  tick(dt: number) {
    const n = this.combo.kills
    this.bank(n, this.combo.tick(dt, !this.grounded))
    const fall = -this.vel.y, was = this.grounded
    this.grace = Math.max(0, this.grace - dt)
    if ((this.sinceHurt += dt) > DELAY) this.health = Math.min(maxHealth(), this.health + REGEN * dt)
    this.energy = Math.min(100, this.energy + (2 + 2 * skill('energy regen')) * dt)
    super.tick(dt)
    if (this.health <= 0) return this.die()
    if (this.grounded && !was && fall > 7) (this.abilities.camera as Camera).feel({ shake: fall * .008, kick: .25 })
    // fell off the world: 25m under the lowest island
    if (this.pos.y < abyss) this.die()
    this.loadout.tick(dt)
  }
}

registry.Player = Player
