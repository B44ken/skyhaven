// the ui: the hud while you play; the menu (shop and settings) whenever the mouse is let go; a shopkeeper's shop with
// the quest board; the big map. the game pauses whenever the mouse isn't captured, and a click on the game resumes.
import './style.css'
import { useEffect, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import type { Game } from '../game'
import { DEFAULTS, keep, prefs, ROWS } from '../game/settings'
import { Hud } from './hud'
import { BigMap } from './map'
import { Shop } from './shop'

/** what's open: the shop's keeper (null: the plain menu shop), the quest you're tracking, and the big map */
export const ui = { keeper: null as string | null, tracked: null as string | null, map: false }
const subs = new Set<() => void>()
let rev = 0
/** redraw everything that reads the game or the ui */
export const redraw = () => { rev++; subs.forEach(f => f()) }
/** re-render on every redraw */
export const useRedraw = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => rev)

const capture = (game: Game) => game.device.canvas.requestPointerLock()

export const openShop = (game: Game, keeper: string) => {
  ui.keeper = keeper
  document.exitPointerLock()
  redraw()
}

export const toggleMap = (game: Game, open: boolean) => {
  ui.map = open
  if (open) document.exitPointerLock()
  else capture(game)
  redraw()
}

/** Mounts the ui; returns the per-step redraw. */
export const mountUi = (game: Game) => {
  createRoot(document.body.appendChild(document.createElement('div'))).render(<App game={game} />)
  return redraw
}

function App({ game }: { game: Game }) {
  useRedraw()
  useEffect(() => {
    const sync = () => {
      game.paused = document.pointerLockElement != game.device.canvas
      if (!game.paused) ui.keeper = null
      redraw()
    }
    const key = (e: KeyboardEvent) => {
      if (e.code == 'KeyM' && game.player && (ui.map || !game.paused)) toggleMap(game, !ui.map)
      else if (e.code == 'Escape' && ui.map) toggleMap(game, false)
    }
    document.addEventListener('pointerlockchange', sync)
    addEventListener('keydown', key)
    sync()
    return () => (document.removeEventListener('pointerlockchange', sync), removeEventListener('keydown', key))
  }, [game])

  return <>
    <Hud game={game} />
    {ui.map ? <BigMap game={game} />
      : game.paused && <div id="menu" onMouseDown={e => e.target == e.currentTarget && capture(game)}>
        <p>paused · click to play</p>
        <Shop game={game} keeper={ui.keeper} />
        {!ui.keeper && <Settings />}
      </div>}
  </>
}

/** a slider or a checkbox per setting, saved as you change it */
function Settings() {
  const set = (k: keyof typeof prefs, v: number | boolean) => { Object.assign(prefs, { [k]: v }), keep(), redraw() }
  return <div id="settings">
    {ROWS.map(([k, label, min, max, step]) => <label key={k} title={`default ${DEFAULTS[k]}`}>
      {label}
      {min == undefined
        ? <input type="checkbox" checked={!!prefs[k]} onChange={e => set(k, e.target.checked)} />
        : <><input type="range" min={min} max={max} step={step} value={+prefs[k]} onChange={e => set(k, +e.target.value)} /><output>{`${prefs[k]}`}</output></>}
    </label>)}
  </div>
}
