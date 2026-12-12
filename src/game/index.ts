import { Entity, registry } from '../entity'
import '../entity/enemy/mine'
import '../entity/enemy/spawner'
import '../entity/island'
import '../entity/player'
import world from '../world/world.json'
import { Device } from './device'
import { Sky } from './sky'
import '../world/kinds'

export class Game {
    device = new Device()
    entities: Entity[] = []

    constructor() {
        (globalThis as any).game = this
    }

    tick = (dt: number) => this.entities.forEach(e => e.tick(dt))

    add = (ent: Entity) => {
        if (ent.node) ent.add()
        if (!ent.static) this.entities.push(ent)
    }

    remove = (e: Entity) => {
        this.entities = this.entities.filter(x => x != e)
        e.dispose()
    }

    start = async () => {
        await this.device.start()
        new Sky(this.device.scene)
        world.entities.forEach(ent => this.add(new registry[ent.type](this, ent)))
        await this.device.run(this.tick)
        return this
    }
}
