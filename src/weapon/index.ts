import { addVec3, decomposeMat4, physicsRaycast, scaleVec3 } from '@babylonjs/lite'
import { Ability } from '../entity/ability'
import { Entity, ManagedNode } from '../entity/index'
import { Input } from '../interface/input'
import { Camera } from '../entity/player/camera'
import type { Player } from '../entity/player'
import { akModel } from '../render/models'
import { WeaponView } from './view'

export class ShootHitscan extends Ability {
  damage = 1
  cooldown = 0.34

  tick() {
    const input = this.owner.abilities.input as Input
    if (input.held.has('Mouse0')) this.useSafe()
  }

  use() {
    const camera = this.owner.abilities.camera as Camera
    const eye = camera.eyePos(), dir = camera.dir()
    const ray = physicsRaycast(this.owner.game.device.physics,
      addVec3(eye, scaleVec3(dir, 1)), addVec3(eye, scaleVec3(dir, 600)), { shouldHitTriggers: true }) // enemy hitboxes are triggers

    const hit = this.owner.game.entities.find(e => e.hitbox?.body === ray.body)
    if (hit) hit.health -= this.damage
  }
}

export class Weapon extends Entity {
  player: Player
  node: ManagedNode = new ManagedNode(this)
  view: WeaponView

  constructor(player: Player) {
    super(player.game, {})
    this.player = player
    this.abilities = { shoot: new ShootHitscan(player) }
    this.node.child(akModel())
    this.view = new WeaponView(player.game.device.scene, this.node.root)
  }

  tick(dt: number) {
    const camera = this.player.abilities.camera as Camera
    this.pos = camera.eyePos()
    this.view.follow(camera.freecam)
    super.tick(dt)
    const q = decomposeMat4(camera.freecam.worldMatrix).rotation
    this.node.root.rotationQuaternion.set(q.x, q.y, q.z, q.w)
  }
}
