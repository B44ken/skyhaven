// health, energy, scrap, quest objectives, the talk prompt, the combo, ammo, a crosshair ring sized to the current spread,
// the hitmarker, where a hit came from, damage numbers, the waypoint, the scope, the minimap and the subtitle line
import type { Vec3 } from '@babylonjs/lite'
import type { Game } from '../game'
import { save } from '../game/save'
import { givers, next } from '../entity/quest'
import { FADE, HOLD, hits } from '../game/feedback'
import { prefs } from '../game/settings'
import { tutorial } from '../game/tutorial'
import type { Camera } from '../entity/player/camera'
import { Minimap, waypoint } from './map'
import { ui, useRedraw } from './ui'

/** where p lands on screen in css px, or undefined behind the camera */
const project = ({ freecam: { position: o, target: t, fov } }: Camera, p: Vec3) => {
  const f = [t.x - o.x, t.y - o.y, t.z - o.z], fl = Math.hypot(...f), v = [p.x - o.x, p.y - o.y, p.z - o.z]
  f.forEach((_, i) => f[i] /= fl)
  const rl = Math.hypot(f[2], f[0]), r = [f[2] / rl, 0, -f[0] / rl], u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]]
  const dot = (a: number[]) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2], z = dot(f), k = innerHeight / 2 / Math.tan(fov / 2) / z
  return z > .1 ? { x: innerWidth / 2 + dot(r) * k, y: innerHeight / 2 - dot(u) * k } : undefined
}
/** a react key per enemy */
const ids = new WeakMap<object, number>()
let last = 0
const id = (o: object) => ids.get(o) ?? (ids.set(o, ++last), last)
const at = ({ x, y }: { x: number, y: number }) => ({ translate: `calc(${x}px - 50%) ${y}px` })

/** the quests under way; with none, the one you're tracking, else the giver the route sends you to. the first quest carries the tutorial */
const goals = (game: Game) => {
  const npcs = givers(game), busy = npcs.filter(n => n.quest && n.state.stage != 'offer'), first = npcs[0]
  const learning = first?.state.i == 0 && first.state.stage == 'go' ? tutorial(game.player!) : ''
  const tracked = ui.tracked && npcs.find(n => n.quest?.name == ui.tracked && n.state.stage == 'offer')
  if (!tracked) ui.tracked = null
  const to = next(game), lines = busy.length ? busy.map(n => n.objective())
    : tracked ? [`${ui.tracked}: talk to the ${tracked.name}${tracked.hint ? ` (${tracked.hint})` : ''}`] : to ? [to.objective()] : []
  return [learning, ...lines].filter(Boolean).join('\n')
}

export function Hud({ game }: { game: Game }) {
  useRedraw()
  const p = game.player, w = p?.weapon
  if (!p || !w) return null
  const { time } = game, c = p.combo, since = time - p.hurtFrom.at
  const r = Math.tan(w.spread()) / Math.tan(w.camera.freecam.fov / 2) * innerHeight / 2
  const near = givers(game).find(n => n.near)
  const wp = waypoint.at, way = wp && project(p.camera, { x: wp.x, y: p.pos.y, z: wp.z } as Vec3)
  // a number over each enemy you're hitting, fading once you stop
  const nums = [...hits.nums].flatMap(([e, q]) => {
    const age = time - q.t
    if (age > HOLD + FADE || !game.entities.includes(e) && age > HOLD) return hits.nums.delete(e), []
    const s = project(p.camera, { x: e.pos.x, y: e.pos.y + (e.head ? e.head.lift + e.head.r : e.radius) + .8, z: e.pos.z } as Vec3)
    return s ? [<span key={id(e)} className="num" style={{ ...at(s), opacity: Math.min(1, 1 - (age - HOLD) / FADE), color: q.head ? '#ff5a5a' : undefined }}>{Math.round(q.n)}</span>] : []
  })

  return <div id="hud">
    <i style={{ width: 2 * Math.max(r, 3) * prefs.crosshair, height: 2 * Math.max(r, 3) * prefs.crosshair }} />
    <b>{w.gun.melee ? '' : w.reloading ? 'reloading' : `${w.mag} / ${w.reserve}`}</b>
    <em>{Math.ceil(p.health)} hp · {Math.floor(p.energy)} energy · {save.scrap} scrap</em>
    <span className="goal">{goals(game)}</span>
    {near && <span className="prompt">E · talk to the {near.name}</span>}
    <span className="combo" style={{ opacity: c.kills ? .4 + .6 * c.fill : 1 }}>
      {c.kills ? [`${c.kills}x · ${c.payout}`, ...c.tags].join(' · ') : time - p.paid.at < 2 ? p.paid.text : ''}
    </span>
    {time - hits.at <= .11 && <s>✕</s>}
    {since <= .7 && <u style={{ opacity: 1 - since / .7, transform: `rotate(${p.hurtFrom.angle}deg) translateY(-90px)` }} />}
    {wp && way && <span className="way" style={at(way)}>◆ {Math.round(Math.hypot(wp.x - p.pos.x, wp.z - p.pos.z))} m</span>}
    {/* a gun with no rear sight is a real scope: look through it */}
    {w.scoped && !p.loadout.irons && <p className="scope" />}
    {nums}
    <Minimap game={game} />
    {performance.now() < game.line.until && <p id="say">{game.line.text}</p>}
  </div>
}
