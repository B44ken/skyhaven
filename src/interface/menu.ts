import type { Game } from '../game'
import { shop } from './shop'

/** Paused whenever the mouse isn't captured, so Esc pauses and opens the shop, and a click on the game resumes. */
export const menu = (game: Game) => {
  const el = Object.assign(document.createElement('div'), { id: 'menu', innerHTML: '<p>paused · click to play</p>' }), s = shop(game)
  el.append(s.el)
  el.onmousedown = e => e.target == el && game.device.canvas.requestPointerLock()
  document.body.append(el)
  const sync = () => {
    el.hidden = !(game.paused = document.pointerLockElement != game.device.canvas)
    if (game.paused) s.draw()
  }
  document.addEventListener('pointerlockchange', sync)
  sync()
}
