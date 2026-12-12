import type { Vec3 } from '@babylonjs/lite'
import { Entity, registry } from '../entity'
import { Boom } from '../entity/boom'
import '../entity/enemy/drone'
import '../entity/enemy/golem'
import '../entity/enemy/mine'
import '../entity/enemy/sniper'
import '../entity/enemy/spawner'
import '../entity/island'
import '../entity/pad'
import '../entity/pickup'
import '../entity/quest'
import { Player } from '../entity/player'
import { hud } from '../interface/hud'
import { Input } from '../interface/input'
import { menu } from '../interface/menu'
import world from '../world/world.json'
import { Device } from './device'
import { Sky } from './sky'

export class Game {
    device = new Device()
    input = new Input(this.device.canvas)
    entities: Entity[] = []
    /** box bounds of the islands, for wallrunning */
    solids: { min: Vec3, max: Vec3 }[] = []
    player?: Player
    time = 0
    paused = false
    draw = hud(this)

    constructor() {
        (globalThis as any).game = this
    }

    tick = (dt: number) => {
        if (this.paused) return this.input.clear()
        this.time += dt
        this.entities.forEach(e => e.tick(dt))
        this.draw()
        this.input.clear()
    }

    /** a blast's flash, r m across at its widest */
    boom = (pos: Vec3, r: number) => this.add(new Boom(this, { pos, r }))

    add = (ent: Entity) => {
        if (ent instanceof Player) this.player = ent
        if (ent.node) ent.add()
        if (!ent.static) this.entities.push(ent)
    }

    remove = (e: Entity) => {
        this.entities = this.entities.filter(x => x != e)
        if (e == this.player) this.player = undefined
        e.dispose()
    }

    start = async () => {
        await this.device.start()
        new Sky(this.device.scene)
        menu(this)
        world.entities.forEach(ent => this.add(new registry[ent.type](this, ent)))
        await this.device.run(this.tick)
        return this
    }
}
