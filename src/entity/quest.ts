// quests, as in skyshot: a giver lights beacons; each sends enemies at you until it's shot down. all dark: report back, get paid.
// each giver runs their own quests in order; their stage is saved under their name, and a quest under way relights on load.
import { lengthVec3, subtractVec3, vec3, type SceneNode, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../game'
import { commit, save } from '../game/save'
import { say } from '../interface/hud'
import { find, model } from '../render/models'
import { Entity, ManagedNode, registry } from './index'

export type QuestDef = { name: string, spawns: string[], reward: number, brief: string, outro: string, beacons: Vec3[] }

/** a beacon sends spawns while you're this close, bursting this often (sooner once its spawns are all gone) */
const RANGE = 70, EVERY = 8, IDLE = 2, LIFT = 3
/** spawns per burst and alive at once per beacon, by how many beacons the quest lights */
const tier = (n: number) => ({ burst: [2, 3, 5][Math.min(n, 3) - 1], cap: [6, 8, 10][Math.min(n, 3) - 1] })

class BeaconNode extends ManagedNode {
  spin: SceneNode[]
  constructor(owner: Beacon) {
    super(owner)
    const look = model('beacon')
    look.scaling.set(2.2, 2.2, 2.2)
    look.position.y = -LIFT
    this.child(look)
    this.spin = ['core', 'ring0', 'ring1'].map(n => find(look, n)!)
  }

  tick() {
    const t = this.owner.game.time, [core, a, b] = this.spin
    core.rotation.y = t * 4.2
    a.rotation.z = t * 3.9
    b.rotation.z = -t * 4.9
    super.tick()
  }
}

/** big, tough, harmless itself: sends its quest's spawns at you until it's shot down */
export class Beacon extends Entity {
  health = 800
  radius = 1.6
  scrap = 12
  node: ManagedNode = new BeaconNode(this)
  spawns: Entity[] = []
  wait = 1
  quiet = 0
  sent = 0
  declare kinds: string[]
  declare burst: number
  declare cap: number

  constructor(game: Game, props: { pos: Vec3, kinds: string[], burst: number, cap: number }) {
    super(game, { ...props, pos: vec3(props.pos.x, props.pos.y + LIFT, props.pos.z) })
  }

  tick(dt: number) {
    super.tick(dt)
    const { game } = this, p = game.player
    this.spawns = this.spawns.filter(e => game.entities.includes(e))
    this.quiet = this.spawns.length ? 0 : this.quiet + dt
    if (this.health <= 0 || !p || lengthVec3(subtractVec3(p.pos, this.pos)) > RANGE) return
    if (this.quiet < IDLE && (this.wait -= dt) > 0) return
    const n = Math.min(this.burst, this.cap - this.spawns.length)
    if (n <= 0) return
    this.wait = EVERY
    this.quiet = 0
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, kind = this.kinds[this.sent++ % this.kinds.length]
      const e = new registry[kind](game, { pos: vec3(this.pos.x + Math.cos(a) * 6, this.pos.y - LIFT + 2.5, this.pos.z + Math.sin(a) * 6) })
      game.add(e)
      this.spawns.push(e)
    }
  }
}

class NpcNode extends ManagedNode {
  constructor(owner: Npc) {
    super(owner)
    this.child(model('npc'))
  }
}

/** someone to talk to (E, up close): turns to face you, and hands out their quests one at a time */
export class Npc extends Entity {
  health = Infinity
  radius = .6
  node: ManagedNode = new NpcNode(this)
  beacons: Beacon[] = []
  declare name: string
  declare quests: QuestDef[]
  declare done?: string
  hurt = () => {}

  constructor(game: Game, props: { pos: Vec3, name: string, quests: QuestDef[], done?: string }) {
    super(game, props)
    if (this.state.stage == 'go' && this.quest) this.light(this.quest)
  }

  get state() { return save.quests[this.name] ??= { i: 0, stage: 'offer' } }
  get quest(): QuestDef | undefined { return this.quests[this.state.i] }
  get near() { return !!this.game.player && lengthVec3(subtractVec3(this.game.player.pos, this.pos)) < 2.8 }
  get left() { return this.beacons.filter(b => b.health > 0).length }

  set = (stage: 'offer' | 'go' | 'report') => { this.state.stage = stage; commit() }

  light = (q: QuestDef) => {
    const t = tier(q.beacons.length)
    this.beacons = q.beacons.map(pos => new Beacon(this.game, { pos, kinds: q.spawns, ...t }))
    this.beacons.forEach(this.game.add)
  }

  /** beacons and their spawns leave quietly: no scrap */
  drop = () => {
    for (const b of this.beacons) [b, ...b.spawns].forEach(e => this.game.entities.includes(e) && e.remove())
    this.beacons = []
  }

  talk = () => {
    const q = this.quest
    if (!q) return say(this.done ?? 'Nothing left for you here. Go explore.')
    if (this.state.stage == 'offer') return this.set('go'), this.light(q), say(q.brief)
    if (this.state.stage == 'go') return say(this.objective())
    this.drop()
    save.scrap += q.reward
    this.state.i++
    this.set('offer')
    say(`${q.outro} (+${q.reward} scrap)`)
  }

  /** the quest under way is lost: everything it lit goes out, and it's back on offer */
  fail = (why: string) => {
    if (this.state.stage != 'go') return
    this.drop()
    this.set('offer')
    say(why)
  }

  objective = () => {
    const q = this.quest, s = this.state.stage
    if (!q) return ''
    if (s == 'offer') return `talk to the ${this.name}`
    return s == 'go' ? `${q.name}: shoot down ${this.left} beacon${this.left > 1 ? 's' : ''}` : `${q.name}: report back`
  }

  tick(dt: number) {
    super.tick(dt)
    const p = this.game.player
    if (p && this.near) {
      this.rot.y = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z)
      if (this.game.input.pressed.has('KeyE')) this.talk()
    }
    if (this.state.stage == 'go' && this.beacons.length && !this.left) {
      this.set('report')
      say(this.beacons.length > 1 ? "That's all of them dark. Come back to me." : "It's dark. Come back to me.")
    }
  }
}

registry.Npc = Npc
