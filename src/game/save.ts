const KEY = 'skyhaven'
const fresh = () => ({ v: 1, scrap: 0, guns: ['pistol'], gun: 'pistol', ammo: {} as Record<string, number>, quests: {} as Record<string, { i: number, stage: 'offer' | 'go' | 'report' }>, spawn: 0 })

const load = () => {
  try {
    const s = JSON.parse(localStorage[KEY])
    return s.v == 1 ? { ...fresh(), ...s } as ReturnType<typeof fresh> : fresh()
  } catch { return fresh() }
}

export const save = load()
export const commit = () => { localStorage[KEY] = JSON.stringify(save) }
