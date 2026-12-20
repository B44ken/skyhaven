// quests, as in skyshot: a giver lights beacons; each sends enemies at you until it's shot down. all dark: report back, get paid.
// each giver runs their own quests in order; their stage is saved under their name, and a quest under way relights on load.
import { lengthVec3, physicsRaycast, subtractVec3, vec3, type SceneNode, type Vec3 } from '@babylonjs/lite'
import type { Game } from '../game'
import { commit, save } from '../game/save'
import { find, model } from '../render/models'
import { Entity, ManagedNode, registry } from './index'
import { Enemy } from './enemy'

export type QuestDef = { name: string, spawns: string[], reward: number, brief: string, outro: string, beacons: Vec3[] }

/** a beacon sends spawns while you're this close, bursting this often (sooner once its spawns are all gone) */
const RANGE = 70, EVERY = 8, IDLE = 2, LIFT = 3
/** once you've reached the fight, farther than LEAVE from every lit beacon for GRACE seconds and it's lost */
const LEAVE = 110, GRACE = 6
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
export class Beacon extends Enemy {
  blast = 1.6
  health = 800
  radius = 1.6
  scrap = 12
  node: ManagedNode = new BeaconNode(this)
  spawns: Enemy[] = []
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
      const kind = this.kinds[this.sent++ % this.kinds.length], pos = this.spot(registry[kind].lift)
      if (!pos) continue
      const e = new registry[kind](game, { pos, hunts: true }) as Enemy
      game.add(e)
      this.spawns.push(e)
    }
  }

  /** a point on a 6m ring round it: 2.5m up for fliers, or on the ground there for anything that stands (a few tries for a ground) */
  spot = (lift?: number) => {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, x = this.pos.x + Math.cos(a) * 6, z = this.pos.z + Math.sin(a) * 6, y = this.pos.y - LIFT
      if (lift == undefined) return vec3(x, y + 2.5, z)
      const ray = physicsRaycast(this.game.device.physics, vec3(x, y + 8, z), vec3(x, y - 8, z))
      if (ray.hasHit) return vec3(x, ray.hitPoint.y + lift, z)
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
  /** where they stand, in words, for anyone sent to them */
  declare hint?: string
  /** keeps the shop: talking opens it, with the quest board on top */
  declare shop?: boolean
  /** you've been within RANGE of a beacon: from then on leaving the fight loses the quest */
  reached = false
  gone = 0
  hurt = () => {}

  constructor(game: Game, props: { pos: Vec3, name: string, quests: QuestDef[], done?: string, hint?: string }) {
    super(game, props)
    if (this.state.stage == 'go' && this.quest) this.light(this.quest)
  }

  get state() { return save.quests[this.name] ??= { i: 0, stage: 'offer' } }
  get quest(): QuestDef | undefined { return this.quests[this.state.i] }
  get near() { return !!this.game.player && lengthVec3(subtractVec3(this.game.player.pos, this.pos)) < 2.8 }
  get left() { return this.beacons.filter(b => b.health > 0).length }

  set = (stage: 'offer' | 'go' | 'report') => { this.state.stage = stage; commit() }

  /** the world opens a tier at a time: this giver's next quest waits until every quest with fewer beacons is done */
  get open() {
    const q = this.quest
    return !q || givers(this.game).every(n => n.quests.every((d, i) => i < n.state.i || d.beacons.length >= q.beacons.length))
  }

  /** what the next hand-in is, in words, for whoever's sent to them */
  get sendoff() { return `The ${this.name} needs you${this.hint ? `: ${this.hint}` : ''}.` }

  light = (q: QuestDef) => {
    this.reached = false
    this.gone = 0
    const t = tier(q.beacons.length)
    this.beacons = q.beacons.map(pos => new Beacon(this.game, { pos, kinds: q.spawns, ...t }))
    this.beacons.forEach(this.game.add)
  }

  /** beacons and their spawns leave quietly: no scrap */
  drop = () => {
    for (const b of this.beacons) [b, ...b.spawns].forEach(e => this.game.entities.includes(e) && e.remove())
    this.beacons = []
  }

  /** E up close: a shopkeeper greets you and opens the shop, where their quests are taken and handed in; anyone else
   *  moves their quest along. The very first quest (the tutorial) starts straight away. */
  talk = () => {
    const q = this.quest, s = this.state.stage
    if (!this.shop || s == 'offer' && this.state.i == 0 && this == givers(this.game)[0]) return this.advance()
    const to = next(this.game)
    if (s == 'offer' && q && !this.open) this.game.say(`The ${to?.name} needs you next${to?.hint ? `: ${to.hint}` : ''}.`)
    else if (s == 'offer' && q) this.game.say("I've got work for you, when you're ready. It's on the board.")
    else if (s == 'report') this.game.say("You're back. Your pay's on the board.")
    else this.advance()
    this.game.shop(this.name)
  }

  /** take the quest on offer, check on the one under way, or hand in the one that's done */
  advance = () => {
    const q = this.quest
    if (!q) return this.game.say(this.done ?? 'Nothing left for you here. Go explore.')
    if (this.state.stage == 'offer' && !this.open) return this.game.say(`Not yet, runner. ${next(this.game)?.sendoff ?? ''}`)
    if (this.state.stage == 'offer') return this.set('go'), this.light(q), this.game.say(q.brief)
    if (this.state.stage == 'go') return this.game.say(this.objective())
    this.drop()
    save.scrap += q.reward
    this.state.i++
    this.set('offer')
    this.game.say(`${q.outro} (+${q.reward} scrap)`)
  }

  /** the quest under way is lost: everything it lit goes out, and it's back on offer */
  fail = (why: string) => {
    if (this.state.stage != 'go') return
    this.drop()
    this.gone = 0
    this.set('offer')
    this.game.say(why)
  }

  objective = () => {
    const q = this.quest, s = this.state.stage
    if (!q) return ''
    if (s == 'offer') return `talk to the ${this.name}${this.hint ? ` (${this.hint})` : ''}`
    if (s == 'go' && this.gone) return `${q.name}: get back! ${Math.ceil(GRACE - this.gone)}`
    return s == 'go' ? `${q.name}: shoot down ${this.left} beacon${this.left > 1 ? 's' : ''}` : `${q.name}: report back`
  }

  tick(dt: number) {
    super.tick(dt)
    const p = this.game.player
    if (p && this.near) {
      this.rot.y = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z)
      if (this.game.input.pressed.has('KeyE')) this.talk()
    }
    if (this.state.stage != 'go' || !this.beacons.length || !p) return
    if (!this.left) {
      this.set('report')
      return this.game.say(this.beacons.length > 1 ? "That's all of them dark. Come back to me." : "It's dark. Come back to me.")
    }
    const away = Math.min(...this.beacons.filter(b => b.health > 0).map(b => lengthVec3(subtractVec3(p.pos, b.pos))))
    if (away < RANGE) this.reached = true
    if (!this.reached || away < LEAVE) return void (this.gone = 0)
    if (!this.gone) this.game.say(`You're leaving the fight! Get back to the beacon${this.left > 1 ? 's' : ''} or it's lost.`)
    if ((this.gone += dt) > GRACE) this.fail('You ran. The beacons are back to full. Come and try again.')
  }
}

export const givers = (game: Game) => game.entities.filter(e => e instanceof Npc)
/** the giver the route sends you to: whoever has the first quest not done, in the order the world lists them */
export const next = (game: Game) => givers(game).find(n => n.quest)
/** where a run picks up after you go down: the start, or the nearest beacon you've shot down for good */
export const anchors = (game: Game) => givers(game).flatMap(n => n.quests.slice(0, n.state.i).flatMap(q => q.beacons))

registry.Npc = Npc
