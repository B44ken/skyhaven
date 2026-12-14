// skyshot's look and display settings, kept apart from the save; the rest of the tuning is fixed
const KEY = 'skyhaven-settings'
export const DEFAULTS = { sensitivity: 1, invertY: false, fov: 120, gunFov: 50, shake: 1, crosshair: 1 }
export const prefs: typeof DEFAULTS = (() => { try { return { ...DEFAULTS, ...JSON.parse(localStorage[KEY]) } } catch { return { ...DEFAULTS } } })()
export const keep = () => { localStorage[KEY] = JSON.stringify(prefs) }

/** label, then min, max and step for a slider, or none for a toggle */
export const ROWS: [keyof typeof DEFAULTS, string, number?, number?, number?][] = [
  ['sensitivity', 'mouse sensitivity', .25, 2.5, .05], ['invertY', 'invert vertical look'], ['fov', 'world fov', 60, 120, 1],
  ['gunFov', 'gun fov', 40, 90, 1], ['shake', 'camera shake', 0, 2, .05], ['crosshair', 'crosshair size', .5, 2, .05],
]
