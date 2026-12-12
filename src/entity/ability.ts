import type { Entity } from './index'

export class Ability<E extends Entity = Entity> {
    cooldown = 1.0
    lastUsed = -Infinity
    constructor(public owner: E) {}

    tick(dt = 0) {}
    use(dt = 0) {}

    useSafe(dt = 0) {
        const now = this.owner.game.time
        if (now - this.lastUsed < this.cooldown) return false
        this.lastUsed = now
        this.use(dt)
        return true
    }
}
