import type { Game } from '../game'
import { commit, save } from '../game/save'
import { guns, type GunName } from '../weapon/guns'

/** Skyshot's weapon cards as rows: buy with scrap, equip, and buy ammo. Redraws whenever it's opened or used. */
export const shop = (game: Game) => {
  const el = document.createElement('ul')
  el.id = 'shop'
  const act = (name: GunName, what: string) => {
    const w = game.player?.weapon, gun = guns[name]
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
      li.append(`${name} · ${gun.dmg}${gun.pellets > 1 ? `×${gun.pellets}` : ''} dmg · ${gun.mag} mag `,
        ...owned ? [button('equip', w?.name == name ? 'equipped' : 'equip', w?.name == name), button('ammo', `ammo ${gun.ammo}`, save.scrap < gun.ammo)]
          : [button('buy', `buy ${gun.cost}`, save.scrap < gun.cost)])
      return li
    }))
  }
  return { el, draw }
}
