import { addToScene, vec3 } from '@babylonjs/lite'
import type { Game } from '../game'
import world from '../world/world.json'
import { Entity, ManagedNode, registry } from './index'
import { padMeshes, type Palette } from './island/model'

type Props = { pos: { x: number, y: number, z: number }, size: number[], dir: number[], speed: number, up: number, theme?: string }

/** launch pad: standing on it flings you along dir (speeds authored at gravity 25, scaled to ours so the arc keeps its shape) */
class Pad extends Entity {
  cooldown = 0

  constructor(game: Game, public props: Props) {
    super(game, props)
    const [dx, , dz] = props.dir, [sx, sz] = props.size, sideways = Math.abs(dx) > Math.abs(dz)
    this.rot = vec3(0, Math.atan2(-dx, -dz), 0)
    this.node = new ManagedNode(this)
    const palette = { ...world.palette, ...(world.themes as Record<string, object>)[props.theme ?? ''] } as Palette
    padMeshes(game.device.engine, palette, sideways ? sz : sx, sideways ? sx : sz).forEach(this.node.child)
  }

  // no hitbox: pads can't be shot
  add = () => addToScene(this.game.device.scene, this.node.root)

  tick(dt: number) {
    this.node.tick(dt)
    this.cooldown = Math.max(0, this.cooldown - dt)
    const p = this.game.entities.find(e => e instanceof registry.Player)
    if (!p || this.cooldown || !p.grounded) return
    const { pos: { x, y, z }, size: [sx, sz], dir: [dx, , dz], speed, up } = this.props
    const feet = p.pos.y - (p.hitbox?.bottom() ?? 1), l = Math.hypot(dx, dz), k = Math.sqrt(20 / 25)
    if (Math.abs(p.pos.x - x) > sx / 2 || Math.abs(p.pos.z - z) > sz / 2 || Math.abs(feet - y) > .8) return
    p.vel = vec3(dx / l * speed * k, Math.max(p.vel.y, up * k), dz / l * speed * k)
    p.grounded = false
    this.cooldown = .7
  }
}

registry.Pad = Pad
