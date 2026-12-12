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
import '../world/kinds'

const RESPAWN = 20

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
        this.later = this.later.filter(l => l.at > this.time || void l.run())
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

    /** things to do once time passes at */
    later: { at: number, run: () => void }[] = []

    /** an entity from the world file, remembered so a killed enemy comes back at home RESPAWN s later, as in skyshot */
    spawn = (props: { type: string }) => {
        const e = new registry[props.type](this, structuredClone(props))
        e.from = props
        this.add(e)
    }

    remove = (e: Entity) => {
        if (e.from && e.blast && e.health <= 0) this.later.push({ at: this.time + RESPAWN, run: () => this.spawn(e.from!) })
        this.entities = this.entities.filter(x => x != e)
        if (e == this.player) this.player = undefined
        e.dispose()
    }

    start = async () => {
        await this.device.start()
        new Sky(this.device.scene)
        menu(this)
        world.entities.forEach(this.spawn)
        await this.device.run(this.tick)
        return this
    }
}
