// skyshot's tutorial: during the first quest, one line at a time on top of the objective, each gone once you've done it
import type { Player } from '../entity/player'
import type { Jump, Dash } from '../entity/player/abilities'

const STEPS: { text: string, done: (p: Player, from: string) => boolean }[] = [
  { text: 'Space to jump, then Space again in the air to double jump', done: p => !p.grounded && !(p.abilities.jump as Jump).canDouble && p.vel.y > 2 },
  { text: 'Shift to dash. It costs energy; kills refill it', done: p => (p.abilities.dash as Dash).active() },
  { text: '1 and 2 swap between your fists and pistol', done: (p, from) => p.weapon.name != from },
  { text: 'Hold right mouse to aim: a tighter cone, a closer view', done: p => p.camera.zoom > 1 },
  { text: 'Every kill gives your air jump back: chain them and you never touch the ground', done: () => false },
]
let step = 0, from = ''

/** the line to show now, or '' once they're all done */
export const tutorial = (p: Player) => {
  from ||= p.weapon.name
  if (step < STEPS.length && STEPS[step].done(p, from)) step++
  return STEPS[step]?.text ?? ''
}
