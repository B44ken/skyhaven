import type { Game } from '../game'
import { shop } from './shop'
import { map } from './map'
import { DEFAULTS, keep, prefs, ROWS } from '../game/settings'

/** a slider or a checkbox per setting, saved as you change it */
const settings = () => {
  const el = Object.assign(document.createElement('div'), { id: 'settings' })
  for (const [k, label, min, max, step] of ROWS) {
    const input = document.createElement('input')
    if (min == undefined) Object.assign(input, { type: 'checkbox', checked: prefs[k] })
    else Object.assign(input, { type: 'range', min, max, step, value: `${prefs[k]}` })
    const out = document.createElement('output'), show = () => out.textContent = min == undefined ? '' : `${prefs[k]}`
    input.oninput = () => { Object.assign(prefs, { [k]: min == undefined ? input.checked : +input.value }), show(), keep() }
    show()
    el.append(Object.assign(document.createElement('label'), { title: `default ${DEFAULTS[k]}` }))
    el.lastElementChild!.append(`${label} `, input, out)
  }
  return el
}

/** Paused whenever the mouse isn't captured, so Esc pauses and opens the shop, and a click on the game resumes. */
export const menu = (game: Game) => {
  const el = Object.assign(document.createElement('div'), { id: 'menu', innerHTML: '<p>paused · click to play</p>' }), s = shop(game)
  el.append(s.el, settings())
  el.onmousedown = e => e.target == el && game.device.canvas.requestPointerLock()
  document.body.append(el)
  const sync = () => {
    game.paused = document.pointerLockElement != game.device.canvas
    el.hidden = !game.paused || map.open
    if (!el.hidden) s.draw()
  }
  document.addEventListener('pointerlockchange', sync)
  sync()
}
