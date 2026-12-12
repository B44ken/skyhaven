import type { Game } from '../game'
import { save } from '../game/save'
import { Npc, next } from '../entity/quest'

const line = Object.assign(document.createElement('p'), { id: 'say', hidden: true })
let hide: ReturnType<typeof setTimeout>
/** a line of dialogue as a subtitle, up long enough to read */
export const say = (text: string) => {
  Object.assign(line, { textContent: text, hidden: false })
  clearTimeout(hide)
  hide = setTimeout(() => line.hidden = true, 2000 + text.split(' ').length * 300)
}

/** Health, energy, scrap, quest objectives, the talk prompt, the combo, ammo and a crosshair ring sized to the current spread. Returns the per-tick draw. */
export const hud = (game: Game) => {
  const el = Object.assign(document.createElement('div'), { id: 'hud', innerHTML: '<i></i><b></b><em></em><span class=goal></span><span class=prompt></span><span class=combo></span>' })
  const [ring, ammo, hp, goal, prompt, combo] = el.children as unknown as HTMLElement[]
  document.body.append(el, line)
  return () => {
    const w = game.player?.weapon
    if ((el.hidden = !w) || !w) return
    const r = Math.tan(w.spread()) / Math.tan(w.camera.freecam.fov / 2) * innerHeight / 2
    ring.style.width = ring.style.height = `${2 * Math.max(r, 3)}px`
    const p = game.player!
    hp.textContent = `${Math.ceil(p.health)} hp · ${Math.floor(p.energy)} energy · ${save.scrap} scrap`
    // quests under way; with none, the giver the route sends you to
    const npcs = game.entities.filter(e => e instanceof Npc), busy = npcs.filter(n => n.quest && n.state.stage != 'offer'), to = next(game)
    goal.textContent = (busy.length ? busy : to ? [to] : []).map(n => n.objective()).join('\n')
    const near = npcs.find(n => n.near)
    prompt.textContent = near ? `E · talk to the ${near.name}` : ''
    // the combo running, its last kill's bonuses, then what it paid for a moment after
    const c = p.combo
    combo.textContent = c.kills ? [`${c.kills}x · ${c.payout}`, ...c.tags].join(' · ') : game.time - p.paid.at < 2 ? p.paid.text : ''
    combo.style.opacity = c.kills ? `${.4 + .6 * c.fill}` : '1'
    ammo.textContent = w.gun.melee ? '' : w.reloading ? 'reloading' : `${w.mag} / ${w.reserve}`
  }
}
