import { addVec3, createTransformNode, decomposeMat4, physicsRaycast, scaleVec3 } from '@babylonjs/lite'
import { Ability } from '../entity/ability'
import { Camera } from '../entity/player/camera'
import type { Player } from '../entity/player'
import { model } from '../render/models'
import { WeaponView } from './view'

export class ShootHitscan extends Ability {
  damage = 1
  cooldown = 0.34

  tick() {
    if (this.owner.game.input.held.has('Mouse0')) this.useSafe()
  }

  use() {
    const camera = this.owner.abilities.camera as Camera
    const eye = camera.eyePos(), dir = camera.dir()
    const ray = physicsRaycast(this.owner.game.device.physics,
      addVec3(eye, scaleVec3(dir, 1)), addVec3(eye, scaleVec3(dir, 600)))

    this.owner.game.entities.find(e => e.hitbox?.body === ray.body)?.hurt(this.damage)
  }
}

export class Weapon {
  root = createTransformNode('weapon')
  shoot: ShootHitscan
  view: WeaponView

  constructor(public player: Player) {
    this.shoot = new ShootHitscan(player)
    this.root.children.push(model('ak'))
    this.view = new WeaponView(player.game.device.scene, this.root)
  }

  tick = () => {
    const camera = this.player.abilities.camera as Camera, p = camera.eyePos()
    const q = decomposeMat4(camera.freecam.worldMatrix).rotation
    this.view.follow(camera.freecam)
    this.shoot.tick()
    this.root.position.set(p.x, p.y, p.z)
    this.root.rotationQuaternion.set(q.x, q.y, q.z, q.w)
  }
}
