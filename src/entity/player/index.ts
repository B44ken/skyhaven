import { Entity, registry } from '../index'
import { Ability } from '../ability'
import { Character } from '../body'
import { CapsuleHitbox } from '../hitbox'
import { Camera } from './camera'
import { Dash, Jump, Movement } from './abilities'
import { Weapon } from '../../weapon'

export class Player extends Entity {
  hitbox: CapsuleHitbox = new CapsuleHitbox(this)
  abilities: Record<string, Ability> = {
    movement: new Movement(this),
    jump: new Jump(this),
    dash: new Dash(this),
    body: new Character(this),
    camera: new Camera(this, this.game.device.scene),
  }

  weapon = new Weapon(this)

  tick(dt: number) {
    super.tick(dt)
    this.weapon.tick(dt)
  }
}

registry.Player = Player
