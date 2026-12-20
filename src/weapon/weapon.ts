// one gun in the hand: its own mag, spare rounds, bloom and reload; what pulling the trigger does is up to the kind
import type { Camera } from '../entity/player/camera'
import type { Player } from '../entity/player'
import { save } from '../game/save'
import { guns, type Gun, type GunName } from './guns'

// bloom wears off at RECOVER rad/s plus PROP of what's built up, so a long spray drains within a reload
const RECOVER = .16, PROP = .8

export abstract class Weapon {
  gun: Gun
  mag: number
  reserve: number
  heat = 0
  last = -Infinity
  reloading = 0

  constructor(public player: Player, public name: GunName) {
    this.gun = guns[name]
    this.mag = this.gun.mag
    this.reserve = save.ammo[name] ?? this.gun.mag * this.gun.refills
  }

  get game() { return this.player.game }
  get camera() { return this.player.abilities.camera as Camera }
  /** guns that zoom scope on right click */
  get scoped() { return !this.reloading && this.gun.zoom > 1 && this.game.input.held.has('Mouse2') }

  spread = () => (this.gun.spread + this.heat) * (this.scoped ? .5 : 1)

  reload() {
    if (!this.reloading && this.mag < this.gun.mag && this.reserve > 0) this.reloading = this.gun.reload
  }

  /** R, or an empty mag */
  wantsReload() { return this.game.input.pressed.has('KeyR') || !this.mag }

  /** one pull of the trigger */
  abstract fire(): void

  /** right click, past scoping */
  alt() {}

  tick(dt: number) {
    const { input, time } = this.game
    this.heat = Math.max(0, this.heat - (RECOVER + PROP * this.heat) * dt)
    if (this.reloading) {
      if ((this.reloading = Math.max(0, this.reloading - dt))) return
      const n = Math.min(this.gun.mag - this.mag, this.reserve)
      this.mag += n
      this.reserve -= n
      return
    }
    this.alt()
    if (this.wantsReload()) this.reload()
    else if (input.held.has('Mouse0') && time - this.last >= this.gun.gap) {
      this.last = time
      this.fire()
    }
  }
}
