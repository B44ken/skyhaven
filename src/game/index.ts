import type { Vec3 } from '@babylonjs/lite'
import { Entity, registry } from '../entity'
import { Boom } from '../entity/boom'
import { Enemy } from '../entity/enemy'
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
import { Input } from '../interface/input'
import { mountUi, openShop } from '../interface/ui'
import world from '../world/world.json'
import { Device } from './device'
import { Sky } from './sky'
import '../world/kinds'

export class Game {
    device = new Device()
    input = new Input(this.device.canvas)
    entities: Entity[] = []
    player?: Player
    time = 0
    paused = true
    /** what someone last said, as a subtitle up until `until` (ms, real time) */
    line = { text: '', until: 0 }
    /** redraws the ui after each step */
    draw = mountUi(this)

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

    /** a line of dialogue, up long enough to read */
    say = (text: string) => { this.line = { text, until: performance.now() + 2000 + text.split(' ').length * 300 } }

    /** a shopkeeper's shop, with the quest board on top */
    shop = (keeper: string) => openShop(this, keeper)

    /** a blast's flash, r m across at its widest */
    boom = (pos: Vec3, r: number) => this.add(new Boom(this, { pos, r }))

    add = (ent: Entity) => {
        if (ent instanceof Player) this.player = ent
        if (ent.node) ent.add()
        if (!ent.static) this.entities.push(ent)
    }

    /** things to do once time passes at */
    later: { at: number, run: () => void }[] = []

    /** an entity from the world file; an enemy remembers it, to come back home after it's killed */
    spawn = (props: { type: string }) => {
        const e = new registry[props.type](this, structuredClone(props))
        if (e instanceof Enemy) e.from = props
        this.add(e)
    }

    remove = (e: Entity) => {
        this.entities = this.entities.filter(x => x != e)
        if (e == this.player) this.player = undefined
        e.dispose()
    }

    start = async () => {
        await this.device.start()
        new Sky(this.device.scene)
        world.entities.forEach(this.spawn)
        await this.device.run(this.tick)
        return this
    }
}
