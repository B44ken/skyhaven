import type { Entity } from './index'

export class Ability {
    cooldown = 1.0
    lastUsed = -Infinity
    constructor(public owner: Entity) {}

    tick(dt = 0) {}
    use(dt = 0) {}

    useSafe(dt = 0) {
        const now = performance.now() / 1000
        if (now - this.lastUsed < this.cooldown) return false
        this.lastUsed = now
        this.use(dt)
        return true
    }
}
