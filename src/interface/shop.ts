import type { Game } from '../game'
import { commit, save, skill } from '../game/save'
import { guns, type GunName } from '../weapon/guns'

// skill levels: vitality is a flat 40 a level, the rest double from 40
const skills = { vitality: '+25 max health', 'dash boost': '+1.4 m/s dash', 'jump boost': '+1 m/s jump', 'energy regen': '+2 energy/s' }
const price = (n: string) => n == 'vitality' ? 40 : 20 * 2 ** (skill(n) + 1)

/** Skyshot's weapon cards as rows: buy with scrap, equip, and buy ammo; then skills, five levels each. Redraws whenever it's opened or used. */
export const shop = (game: Game) => {
  const el = document.createElement('ul')
  el.id = 'shop'
  const act = (name: GunName, what: string) => {
    const w = game.player?.loadout, gun = guns[name]
    if (!w) return
    if (what == 'buy' && save.scrap >= gun.cost) save.scrap -= gun.cost, save.guns.push(name), w.equip(name)
    if (what == 'equip') w.equip(name)
    if (what == 'ammo' && save.scrap >= gun.ammo) save.scrap -= gun.ammo, w.restock(name)
    w.stash()
    commit()
    draw()
  }
  const draw = () => {
    const w = game.player?.weapon
    el.replaceChildren(Object.assign(document.createElement('li'), { textContent: `${save.scrap} scrap` }), ...Object.entries(guns).map(([name, gun]) => {
      const li = document.createElement('li'), owned = save.guns.includes(name), button = (what: string, label: string, off = false) =>
        Object.assign(document.createElement('button'), { textContent: label, disabled: off, onclick: () => act(name as GunName, what) })
      li.append(`${name} · ${gun.dmg}${gun.pellets > 1 ? `×${gun.pellets}` : ''} dmg${gun.melee ? ' · melee' : ` · ${gun.mag} mag`} `,
        ...owned ? [button('equip', w?.name == name ? 'equipped' : 'equip', w?.name == name), ...gun.melee ? [] : [button('ammo', `ammo ${gun.ammo}`, save.scrap < gun.ammo)]]
          : [button('buy', `buy ${gun.cost}`, save.scrap < gun.cost)])
      return li
    }), ...Object.entries(skills).map(([name, blurb]) => {
      const li = document.createElement('li'), cost = price(name), top = skill(name) >= 5
      li.append(`${name} ${skill(name)}/5 · ${blurb} `, Object.assign(document.createElement('button'), {
        textContent: top ? 'maxed' : `buy ${cost}`, disabled: top || save.scrap < cost,
        onclick: () => { save.scrap -= cost, save.skills[name] = skill(name) + 1, commit(), draw() },
      }))
      return li
    }))
  }
  return { el, draw }
}
