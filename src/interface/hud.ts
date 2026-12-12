import type { Game } from '../game'
import { save } from '../game/save'
import { Npc, next } from '../entity/quest'
import { FADE, HOLD, hits } from '../game/feedback'
import { prefs } from '../game/settings'
import { map, maps } from './map'
import { tutorial } from '../game/tutorial'
import type { Camera } from '../entity/player/camera'
import type { Vec3 } from '@babylonjs/lite'

/** where p lands on screen in css px, or undefined behind the camera */
const project = ({ freecam: { position: o, target: t, fov } }: Camera, p: Vec3) => {
  const f = [t.x - o.x, t.y - o.y, t.z - o.z], fl = Math.hypot(...f), v = [p.x - o.x, p.y - o.y, p.z - o.z]
  f.forEach((_, i) => f[i] /= fl)
  const rl = Math.hypot(f[2], f[0]), r = [f[2] / rl, 0, -f[0] / rl], u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]]
  const dot = (a: number[]) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2], z = dot(f), k = innerHeight / 2 / Math.tan(fov / 2) / z
  return z > .1 ? { x: innerWidth / 2 + dot(r) * k, y: innerHeight / 2 - dot(u) * k } : undefined
}

const line = Object.assign(document.createElement('p'), { id: 'say', hidden: true })
let hide: ReturnType<typeof setTimeout>
/** a line of dialogue as a subtitle, up long enough to read */
export const say = (text: string) => {
  Object.assign(line, { textContent: text, hidden: false })
  clearTimeout(hide)
  hide = setTimeout(() => line.hidden = true, 2000 + text.split(' ').length * 300)
}

/** Health, energy, scrap, quest objectives, the talk prompt, the combo, ammo, a crosshair ring sized to the current spread,
 *  the hitmarker, where a hit came from and damage numbers. Returns the per-tick draw. */
export const hud = (game: Game) => {
  const el = Object.assign(document.createElement('div'), { id: 'hud', innerHTML: '<i></i><b></b><em></em><span class=goal></span><span class=prompt></span><span class=combo></span><s>✕</s><u></u><span class=way></span><p class=scope></p>' })
  const [ring, ammo, hp, goal, prompt, combo, mark, hurt, way, scope] = el.children as unknown as HTMLElement[], nums = new Map<object, HTMLElement>()
  document.body.append(el, line)
  const drawMaps = maps(game, el)
  return () => {
    const w = game.player?.weapon
    if ((el.hidden = !w) || !w) return
    drawMaps()
    const r = Math.tan(w.spread()) / Math.tan(w.camera.freecam.fov / 2) * innerHeight / 2
    ring.style.width = ring.style.height = `${2 * Math.max(r, 3) * prefs.crosshair}px`
    const p = game.player!
    hp.textContent = `${Math.ceil(p.health)} hp · ${Math.floor(p.energy)} energy · ${save.scrap} scrap`
    // quests under way; with none, the giver the route sends you to
    const npcs = game.entities.filter(e => e instanceof Npc), busy = npcs.filter(n => n.quest && n.state.stage != 'offer'), to = next(game)
    // the first quest under way carries the tutorial
    const first = npcs[0], learning = first?.state.i == 0 && first.state.stage == 'go' ? tutorial(p) : ''
    goal.textContent = [learning, ...(busy.length ? busy : to ? [to] : []).map(n => n.objective())].filter(Boolean).join('\n')
    const near = npcs.find(n => n.near)
    prompt.textContent = near ? `E · talk to the ${near.name}` : ''
    // the combo running, its last kill's bonuses, then what it paid for a moment after
    const c = p.combo
    combo.textContent = c.kills ? [`${c.kills}x · ${c.payout}`, ...c.tags].join(' · ') : game.time - p.paid.at < 2 ? p.paid.text : ''
    combo.style.opacity = c.kills ? `${.4 + .6 * c.fill}` : '1'
    ammo.textContent = w.gun.melee ? '' : w.reloading ? 'reloading' : `${w.mag} / ${w.reserve}`
    mark.hidden = game.time - hits.at > .11
    // a gun with no rear sight is a real scope: look through it
    scope.hidden = !w.scoped || game.player!.loadout.irons
    // the waypoint you dropped on the map, with how far it is
    const wp = map.waypoint, at = wp && project(p.camera, { x: wp.x, y: p.pos.y, z: wp.z } as Vec3)
    way.hidden = !at
    if (wp && at) way.textContent = `◆ ${Math.round(Math.hypot(wp.x - p.pos.x, wp.z - p.pos.z))} m`, way.style.translate = `calc(${at.x}px - 50%) ${at.y}px`
    const since = game.time - p.hurtFrom.at
    hurt.hidden = since > .7
    hurt.style.opacity = `${1 - since / .7}`
    hurt.style.transform = `rotate(${p.hurtFrom.angle}deg) translateY(-90px)`
    // a number over each enemy you're hitting, fading once you stop
    for (const [e, q] of hits.nums) {
      const age = game.time - q.t, at = project(p.camera, { x: e.pos.x, y: e.pos.y + (e.head ? e.head.lift + e.head.r : e.radius) + .8, z: e.pos.z } as Vec3)
      let n = nums.get(e)
      if (age > HOLD + FADE || !game.entities.includes(e) && age > HOLD) { n?.remove(), nums.delete(e), hits.nums.delete(e); continue }
      if (!n) nums.set(e, n = el.appendChild(Object.assign(document.createElement('span'), { className: 'num' })))
      n.hidden = !at
      if (!at) continue
      n.textContent = `${Math.round(q.n)}`
      n.style.translate = `calc(${at.x}px - 50%) ${at.y}px`
      n.style.opacity = `${Math.min(1, 1 - (age - HOLD) / FADE)}`
      n.style.color = q.head ? '#ff5a5a' : ''
    }
  }
}
