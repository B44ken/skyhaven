import {
    createPhysicsBody, createPhysicsCharacterController, createPhysicsShape, PhysicsMotionType, PhysicsShapeType,
    removePhysicsBody, setPhysicsBodyPreStep, setPhysicsBodyShape, setPhysicsShapeIsTrigger,PhysicsBody,
} from '@babylonjs/lite'
import type { Entity } from './index'

export class Hitbox {
    body?: PhysicsBody
    bottom = () => 0
    constructor(public owner: Entity) {}
    dispose = () => {}
}

export class SphereHitbox extends Hitbox {
    constructor(owner: Entity, public radius = 1) {
        super(owner)
        const physics = owner.game.device.physics
        const shape = createPhysicsShape(physics, {
            type: PhysicsShapeType.SPHERE,
            parameters: { radius: this.radius }
        })
        setPhysicsShapeIsTrigger(physics, shape, true)
        this.body = createPhysicsBody(physics, owner.node.root, PhysicsMotionType.ANIMATED)
        setPhysicsBodyShape(physics, this.body, shape)
        setPhysicsBodyPreStep(this.body, true)
    }

    dispose = () => removePhysicsBody(this.owner.game.device.physics, this.body!)
    bottom = () => this.radius
}

export class CapsuleHitbox extends Hitbox {
    radius = 0.4
    height = 2
    cc = createPhysicsCharacterController(this.owner.game.device.physics, this.owner.pos,
        { capsuleHeight: this.height, capsuleRadius: this.radius })
    body = this.cc.getBody()

    dispose = () => this.cc.dispose()
    bottom = () => this.height / 2
}
