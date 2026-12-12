import type { Game } from '../game'

/** Paused whenever the mouse isn't captured, so Esc pauses and a click resumes. */
export const menu = (game: Game) => {
  const el = Object.assign(document.createElement('div'), { id: 'menu', textContent: 'paused · click to play' })
  document.body.append(el)
  const sync = () => el.hidden = !(game.paused = document.pointerLockElement != game.device.canvas)
  document.addEventListener('pointerlockchange', sync)
  sync()
}
