const KEY = 'skyhaven'
const fresh = () => ({ v: 1, scrap: 0, guns: ['fists', 'pistol'], gun: 'pistol', ammo: {} as Record<string, number>, quests: {} as Record<string, { i: number, stage: 'offer' | 'go' | 'report' }>, spawn: 0, skills: {} as Record<string, number> })

const load = () => {
  try {
    const s = JSON.parse(localStorage[KEY])
    if (s.v != 1) return fresh()
    if (!s.guns.includes('fists')) s.guns.unshift('fists')
    return { ...fresh(), ...s } as ReturnType<typeof fresh>
  } catch { return fresh() }
}

export const save = load()
/** shop skill levels: vitality, dash, jump, regen */
export const skill = (n: string) => save.skills[n] ?? 0
export const commit = () => { localStorage[KEY] = JSON.stringify(save) }
