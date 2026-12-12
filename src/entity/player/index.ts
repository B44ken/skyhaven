import { vec3 } from '@babylonjs/lite'
import { Entity, registry } from '../index'
import { Ability } from '../ability'
import { Character } from '../body'
import { CapsuleHitbox } from '../hitbox'
import { Camera } from './camera'
import { Dash, Jump, Movement } from './abilities'
import { Weapon } from '../../weapon'

export class Player extends Entity {
  health = 100
  spawn = { ...this.pos }
  hitbox: CapsuleHitbox = new CapsuleHitbox(this)
  abilities: Record<string, Ability> = {
    movement: new Movement(this),
    jump: new Jump(this),
    dash: new Dash(this),
    body: new Character(this),
    camera: new Camera(this, this.game.device.scene),
  }

  weapon = new Weapon(this)
  eye = () => (this.abilities.camera as Camera).eyePos()

  /** no game over yet: back to the spawn at full health */
  die = () => {
    this.health = 100
    this.vel = vec3(0, 0, 0)
    this.hitbox.cc.setPosition(vec3(this.spawn.x, this.spawn.y, this.spawn.z))
  }

  tick(dt: number) {
    super.tick(dt)
    this.weapon.tick(dt)
  }
}

registry.Player = Player
