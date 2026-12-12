// skyshot's maps: a heading-up minimap (RANGE m to the rim) with the live quest pinned to its edge, and M for a
// north-up map of the whole sky where a click drops a waypoint
import type { Game } from '../game'
import { Beacon, Npc, next } from '../entity/quest'
import { Pad } from '../entity/pad'
import { islands } from '../entity/island'

/** each island's footprint, low to high */
const boxes = islands.map(({ pos: { x, y, z }, size: [w, h, d] }) => ({ min: { x: x - w / 2, y: y - h / 2, z: z - d / 2 }, max: { x: x + w / 2, y: y + h / 2, z: z + d / 2 } })).sort((a, b) => a.max.y - b.max.y)
import { Enemy } from '../entity/enemy'

const RANGE = 140, NEAR = 60
export const map = { open: false, waypoint: undefined as { x: number, z: number } | undefined }

type View = { toScreen: (x: number, z: number) => [number, number], k: number }

const draw = (game: Game, g: CanvasRenderingContext2D, W: number, H: number, v: View, mini: boolean) => {
  const p = game.player!, u = devicePixelRatio, R = W / 2, { toScreen, k } = v
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, W, H)
  g.save()
  if (mini) g.beginPath(), g.arc(R, R, R - 1, 0, Math.PI * 2), g.fillStyle = '#0004', g.fill(), g.clip()
  // islands: lighter above you, dimmer far below
  for (const { min, max } of boxes) {
    const dh = max.y - (p.pos.y - 1), c = [toScreen(min.x, min.z), toScreen(max.x, min.z), toScreen(max.x, max.z), toScreen(min.x, max.z)]
    g.globalAlpha = dh > 3 ? .45 : dh < -12 ? .35 : .85
    g.fillStyle = dh > 3 ? '#fff' : dh < -3 ? '#8a90a0' : '#d4dde4'
    g.beginPath(), c.forEach(([x, y]) => g.lineTo(x, y)), g.closePath(), g.fill()
  }
  g.globalAlpha = 1
  const dot = (x: number, z: number, r: number, color: string) => {
    const [sx, sy] = toScreen(x, z)
    g.fillStyle = color, g.beginPath(), g.arc(sx, sy, r * u, 0, Math.PI * 2), g.fill()
  }
  for (const e of game.entities) {
    if (e instanceof Pad) dot(e.pos.x, e.pos.z, mini ? 2 : Math.max(3, 1.5 * k / u), '#7eeaff')
    else if (e instanceof Enemy && !(e instanceof Beacon) && e.health > 0 && (!mini || Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < NEAR)) dot(e.pos.x, e.pos.z, 2.2, '#ff4d5e')
  }
  g.restore()
  // what you're after stays on the rim, so its direction always reads
  const pin = (x: number, z: number, mark: (x: number, y: number) => void) => {
    let [sx, sy] = toScreen(x, z)
    const dx = sx - R, dy = sy - R, l = Math.hypot(dx, dy), max = R - 8 * u
    if (mini && l > max) sx = R + dx / l * max, sy = R + dy / l * max
    mark(sx, sy)
  }
  for (const e of game.entities) if (e instanceof Beacon && e.health > 0) pin(e.pos.x, e.pos.z, (x, y) => { g.fillStyle = '#ffb92e', g.beginPath(), g.arc(x, y, 5 * u, 0, Math.PI * 2), g.fill() })
  const to = next(game)
  for (const n of game.entities) if (n instanceof Npc && (n == to && n.state.stage == 'offer' || n.state.stage == 'report' || !mini)) pin(n.pos.x, n.pos.z, (x, y) => {
    const waiting = n == to && n.state.stage == 'offer' || n.state.stage == 'report'
    g.fillStyle = waiting ? '#ffd36b' : '#c9d3f2', g.beginPath(), g.arc(x, y, 6 * u, 0, Math.PI * 2), g.fill()
    g.fillStyle = '#1a1420', g.font = `bold ${10 * u}px system-ui`, g.textAlign = 'center', g.textBaseline = 'middle'
    if (waiting) g.fillText('!', x, y + .5 * u)
    if (!mini) g.fillStyle = '#fff', g.fillText(n.name, x, y - 14 * u)
  })
  if (map.waypoint) pin(map.waypoint.x, map.waypoint.z, (x, y) => {
    const r = 6 * u
    g.fillStyle = '#7eeaff', g.strokeStyle = '#0b1a26', g.lineWidth = r / 4
    g.beginPath(), g.moveTo(x, y - r), g.lineTo(x + r, y), g.lineTo(x, y + r), g.lineTo(x - r, y), g.closePath(), g.fill(), g.stroke()
  })
  // you, pointing the way you face
  const [px, py] = toScreen(p.pos.x, p.pos.z)
  g.save(), g.translate(px, py), g.rotate(mini ? 0 : -p.camera.yaw), g.scale(u, u)
  g.fillStyle = '#fff', g.beginPath(), g.moveTo(0, -7), g.lineTo(5, 5), g.lineTo(0, 2), g.lineTo(-5, 5), g.fill()
  g.restore()
}

/** the minimap in the corner, and the big map while it's open; returns the per-frame draw */
export const maps = (game: Game, hud: HTMLElement) => {
  const mini = hud.appendChild(Object.assign(document.createElement('canvas'), { className: 'minimap' }))
  const big = document.body.appendChild(Object.assign(document.createElement('canvas'), { id: 'map', hidden: true }))
  let fit = { k: 1, cx: 0, cz: 0, W: 0, H: 0 }
  const size = (c: HTMLCanvasElement) => {
    const W = Math.round(c.clientWidth * devicePixelRatio), H = Math.round(c.clientHeight * devicePixelRatio)
    if (c.width != W || c.height != H) c.width = W, c.height = H
    return [W, H]
  }
  const toggle = (open: boolean) => {
    big.hidden = !(map.open = open)
    if (open) return document.exitPointerLock(), requestAnimationFrame(frame)
    game.device.canvas.requestPointerLock()
    // the menu shows if the mouse isn't taken back
    document.dispatchEvent(new Event('pointerlockchange'))
  }
  addEventListener('keydown', e => {
    if (e.code == 'KeyM' && game.player && (map.open || document.pointerLockElement == game.device.canvas)) toggle(!map.open)
    else if (e.code == 'Escape' && map.open) toggle(false)
  })
  // left-handed: facing north (-z) puts -x on the right, so x runs right to left
  big.onmousedown = e => {
    const { k, cx, cz, W, H } = fit, x = cx - (e.offsetX * devicePixelRatio - W / 2) / k, z = cz + (e.offsetY * devicePixelRatio - H / 2) / k
    map.waypoint = e.button == 2 || (map.waypoint && Math.hypot(map.waypoint.x - x, map.waypoint.z - z) * k < 12 * devicePixelRatio) ? undefined : { x, z }
  }
  big.oncontextmenu = e => e.preventDefault()
  const drawMini = () => {
    const p = game.player
    if (!p) return
    const [W] = size(mini), R = W / 2, k = R / RANGE, c = Math.cos(p.camera.yaw), s = Math.sin(p.camera.yaw)
    // heading up: forward (sin yaw, -cos yaw) points up the screen, screen right is (-cos yaw, -sin yaw)
    draw(game, mini.getContext('2d')!, W, W, { k, toScreen: (x, z) => {
      const dx = x - p.pos.x, dz = z - p.pos.z
      return [R + (-c * dx - s * dz) * k, R - (s * dx - c * dz) * k]
    } }, true)
  }
  // the game is paused under the big map, so it draws itself while open
  const frame = () => {
    if (!map.open || !game.player) return
    requestAnimationFrame(frame)
    const [BW, BH] = size(big)
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const { min, max } of boxes) x0 = Math.min(x0, min.x), x1 = Math.max(x1, max.x), z0 = Math.min(z0, min.z), z1 = Math.max(z1, max.z)
    const pad = 40 * devicePixelRatio, bk = Math.min((BW - 2 * pad) / (x1 - x0 || 1), (BH - 2 * pad) / (z1 - z0 || 1))
    fit = { k: bk, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, W: BW, H: BH }
    draw(game, big.getContext('2d')!, BW, BH, { k: bk, toScreen: (x, z) => [BW / 2 - (x - fit.cx) * bk, BH / 2 + (z - fit.cz) * bk] }, false)
  }
  return drawMini
}
