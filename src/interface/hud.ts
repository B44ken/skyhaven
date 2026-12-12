import type { Game } from '../game'
import { save } from '../game/save'

/** Health, energy, scrap, ammo and a crosshair ring sized to the current spread. Returns the per-tick draw. */
export const hud = (game: Game) => {
  const el = Object.assign(document.createElement('div'), { id: 'hud', innerHTML: '<i></i><b></b><em></em>' })
  const [ring, ammo, hp] = el.children as unknown as HTMLElement[]
  document.body.append(el)
  return () => {
    const w = game.player?.weapon
    if ((el.hidden = !w) || !w) return
    const r = Math.tan(w.spread()) / Math.tan(w.camera.freecam.fov / 2) * innerHeight / 2
    ring.style.width = ring.style.height = `${2 * Math.max(r, 3)}px`
    const p = game.player!
    hp.textContent = `${Math.ceil(p.health)} hp · ${Math.floor(p.energy)} energy · ${save.scrap} scrap`
    ammo.textContent = w.reloading ? 'reloading' : `${w.mag} / ${w.reserve}`
  }
}
