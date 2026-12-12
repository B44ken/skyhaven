import {
    createPhysicsBody, createPhysicsCharacterController, createPhysicsShape, PhysicsMotionType, PhysicsShapeType,
    getPhysicsBodyShape, removePhysicsBody, setPhysicsBodyPreStep, setPhysicsBodyShape, setPhysicsShapeFilterMembershipMask, setPhysicsShapeIsTrigger, PhysicsBody,
} from '@babylonjs/lite'
import type { Entity } from './index'
import { PLAYER } from '../game/space'

export class Hitbox {
    body?: PhysicsBody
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
}

export class CapsuleHitbox extends Hitbox {
    radius = .38
    height = 1.78
    cc = Object.assign(createPhysicsCharacterController(this.owner.game.device.physics, this.owner.pos,
        { capsuleHeight: this.height, capsuleRadius: this.radius }),
        { keepDistance: .035, keepContactTolerance: .08, maxSlopeCosine: .58, dynamicFriction: 0, staticFriction: 0, maxCharacterSpeedForSolver: 80 })
    body = this.cc.getBody()

    constructor(owner: Entity) {
        super(owner)
        setPhysicsShapeFilterMembershipMask(owner.game.device.physics, getPhysicsBodyShape(this.body)!, PLAYER)
    }

    dispose = () => this.cc.dispose()
}
