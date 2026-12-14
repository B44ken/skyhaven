// skyshot's combo: every kill fills a bar that drains over TIME seconds (half as fast in the air). kills score their
// scrap plus style bonuses; when the bar runs dry the combo pays out as scrap. it's the only kill reward.
const TIME = 3
const BONUS = { swap: 1, fast: 1, FAST: 2, longshot: 2 }
type Tag = keyof typeof BONUS

export class Combo {
  left = 0
  kills = 0
  points = 0
  /** the latest kill's bonuses, for the hud */
  tags: Tag[] = []
  weapon = ''

  kill = (k: { scrap: number, weapon: string, speed: number, dist: number }) => {
    const tags: Tag[] = []
    if (this.kills && k.weapon != this.weapon) tags.push('swap')
    if (k.speed >= 28) tags.push('FAST')
    else if (k.speed >= 16) tags.push('fast')
    if (k.dist >= 30) tags.push('longshot')
    this.points += k.scrap + tags.reduce((s, t) => s + BONUS[t], 0)
    this.kills++
    Object.assign(this, { weapon: k.weapon, tags, left: TIME })
  }

  /** points times +10% a kill after the first, at most x2 */
  get payout() { return Math.round(this.points * Math.min(2, 1 + .1 * (this.kills - 1))) }
  get fill() { return this.left / TIME }

  /** per step: the scrap to pay when the bar runs dry, else 0 */
  tick = (dt: number, air: boolean) => {
    if (!this.kills) return 0
    this.left -= air ? dt / 2 : dt
    return this.left > 0 ? 0 : this.end()
  }

  /** close it now (bar ran out, or you went down) and return its scrap */
  end = () => {
    const pay = this.kills ? this.payout : 0
    Object.assign(this, { left: 0, kills: 0, points: 0, tags: [], weapon: '' })
    return pay
  }
}
