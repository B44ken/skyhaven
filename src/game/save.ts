const KEY = 'skyhaven'
const fresh = () => ({ v: 1, scrap: 0, guns: ['pistol'], gun: 'pistol', ammo: {} as Record<string, number>, quests: {} as Record<string, { i: number, stage: 'offer' | 'go' | 'report' }>, spawn: 0, skills: {} as Record<string, number> })

const load = () => {
  try {
    const s = JSON.parse(localStorage[KEY])
    return s.v == 1 ? { ...fresh(), ...s } as ReturnType<typeof fresh> : fresh()
  } catch { return fresh() }
}

export const save = load()
/** shop skill levels: vitality, dash, jump, regen */
export const skill = (n: string) => save.skills[n] ?? 0
export const commit = () => { localStorage[KEY] = JSON.stringify(save) }
