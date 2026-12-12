import { Entity, registry } from '../index'
import { Mine } from './mine'

class MineSpawner extends Entity {
    tick() {
        if(this.game.entities.filter(e => e instanceof Mine).length == 0)
            this.game.add(new Mine(this.game, { type: 'Mine', pos: this.pos }))
    }
}

registry.MineSpawner = MineSpawner