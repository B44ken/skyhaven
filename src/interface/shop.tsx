// skyshot's shop: the keeper's last line, then tabs. quests: every giver's quests by tier, taken and handed in at their
// own giver (the keeper's from here), tracked from here otherwise. weapons: buy with scrap, equip, restock. abilities:
// skills, five levels each
import { useState } from 'react'
import type { Game } from '../game'
import { commit, save, skill } from '../game/save'
import { givers, type Npc } from '../entity/quest'
import { guns, type GunName } from '../weapon/guns'
import { redraw, ui } from './ui'

// skill levels: vitality is a flat 40 a level, the rest double from 40
const skills = { vitality: '+25 max health', 'dash boost': '+1.4 m/s dash', 'jump boost': '+1 m/s jump', 'energy regen': '+2 energy/s' }
const price = (n: string) => n == 'vitality' ? 40 : 20 * 2 ** (skill(n) + 1)

const TABS = ['quests', 'weapons', 'abilities'] as const
/** the last tab picked stays picked between visits */
let last: (typeof TABS)[number] = 'quests'

type Row = { name: string, giver: Npc, beacons: number, reward: number, brief: string, state: 'ready' | 'locked' | 'go' | 'report' | 'done' }

/** every quest in the world, givers in world order */
const board = (game: Game): Row[] => givers(game).flatMap(n => n.quests.map((q, i) => ({
  name: q.name, giver: n, beacons: q.beacons.length, reward: q.reward, brief: q.brief,
  state: i < n.state.i ? 'done' : i > n.state.i ? 'locked' : n.state.stage == 'offer' ? (n.open ? 'ready' : 'locked') : n.state.stage,
})))

export function Shop({ game, keeper }: { game: Game, keeper: string | null }) {
  const rows = board(game), waiting = rows.some(q => q.giver.name == keeper && (q.state == 'ready' || q.state == 'report'))
  // work waiting at this keeper: open on it
  const [tab, setTab] = useState(waiting ? 'quests' : last)
  const pick = (t: typeof tab) => setTab(last = t)
  const w = game.player?.loadout
  const act = (name: GunName, what: string) => {
    const gun = guns[name]
    if (!w) return
    if (what == 'buy' && save.scrap >= gun.cost) save.scrap -= gun.cost, save.guns.push(name), w.equip(name)
    if (what == 'equip') w.equip(name)
    if (what == 'ammo' && save.scrap >= gun.ammo) save.scrap -= gun.ammo, w.restock(name)
    w.stash()
    commit()
    redraw()
  }

  return <div id="shop">
    <header><h2>{keeper ?? 'shop'}</h2><span>{save.scrap} scrap</span></header>
    {keeper && game.line.text && <p className="said">“{game.line.text}”</p>}
    <nav>{TABS.map(t => <button key={t} className={t == tab ? 'on' : ''} onClick={() => pick(t)}>{t}</button>)}</nav>

    {tab == 'quests' && [1, 2, 3].map(k => {
      const qs = rows.filter(q => Math.min(q.beacons, 3) == k), done = qs.filter(q => q.state == 'done').length
      return <section key={k}><h3>{k} beacon{k > 1 ? 's' : ''} · {done}/{qs.length} done{k > 1 && qs.every(q => q.state == 'locked') ? ` · opens once every ${k - 1}-beacon quest is done` : ''}</h3>
        {qs.map(q => <div key={q.name} className={`quest ${q.state}`} title={q.brief}>
          <span><b>{q.name}</b> <small>{q.giver.name}{q.giver.hint ? ` · ${q.giver.hint}` : ''}</small></span>
          <span>{q.state == 'go' ? q.giver.objective().split(': ')[1] : q.state == 'report' ? 'reward waiting' : q.state == 'done' ? 'done' : `+${q.reward} scrap`}</span>
          {q.giver.name == keeper && (q.state == 'ready' || q.state == 'report')
            ? <button onClick={() => (q.giver.advance(), redraw())}>{q.state == 'ready' ? 'take' : 'collect'}</button>
            : q.state == 'ready' && <button className={ui.tracked == q.name ? 'on' : ''} onClick={() => (ui.tracked = ui.tracked == q.name ? null : q.name, redraw())}>{ui.tracked == q.name ? 'tracking' : 'track'}</button>}
        </div>)}
      </section>
    })}

    {tab == 'weapons' && Object.entries(guns).map(([name, gun]) => {
      const owned = save.guns.includes(name), out = w?.current.name == name, b = (what: string, label: string, off = false) =>
        <button disabled={off} onClick={() => act(name as GunName, what)}>{label}</button>
      return <div key={name} className="row">
        <span>{name} · {gun.dmg}{gun.pellets > 1 ? `×${gun.pellets}` : ''} dmg{gun.melee ? ' · melee' : ` · ${gun.mag} mag`}</span>
        {owned ? <>{b('equip', out ? 'equipped' : 'equip', out)}{!gun.melee && b('ammo', `ammo ${gun.ammo}`, save.scrap < gun.ammo)}</>
          : b('buy', `buy ${gun.cost}`, save.scrap < gun.cost)}
      </div>
    })}

    {tab == 'abilities' && Object.entries(skills).map(([name, blurb]) => {
      const cost = price(name), top = skill(name) >= 5
      return <div key={name} className="row">
        <span>{name} {skill(name)}/5 · {blurb}</span>
        <button disabled={top || save.scrap < cost} onClick={() => { save.scrap -= cost, save.skills[name] = skill(name) + 1, commit(), redraw() }}>{top ? 'maxed' : `buy ${cost}`}</button>
      </div>
    })}
  </div>
}
