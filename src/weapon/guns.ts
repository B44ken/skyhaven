// tuning from skyshot's src/weapon/*.ts. gap: seconds between shots, spread/bloom: radians, refills: spare mags,
// cost: scrap to buy, ammo: scrap for another mag * refills rounds
export type Gun = { dmg: number, gap: number, pellets: number, spread: number, bloom: number, mag: number, refills: number, reload: number, zoom: number, cost: number, ammo: number }

export const guns = {
  pistol: { dmg: 30, gap: .2, pellets: 1, spread: .03, bloom: .04, mag: 10, refills: 2, reload: 1.2, zoom: 1.2, cost: 0, ammo: 2 },
  deagle: { dmg: 80, gap: .2, pellets: 1, spread: .01, bloom: .05, mag: 10, refills: 3, reload: 1.6, zoom: 1.6, cost: 240, ammo: 3 },
  rifle: { dmg: 30, gap: .12, pellets: 1, spread: .03, bloom: .025, mag: 24, refills: 3, reload: 1.8, zoom: 1.6, cost: 240, ammo: 6 },
  smg: { dmg: 20, gap: .04, pellets: 1, spread: .03, bloom: .012, mag: 40, refills: 3, reload: 1.4, zoom: 1, cost: 400, ammo: 6 },
  ak: { dmg: 40, gap: .1, pellets: 1, spread: .01, bloom: .022, mag: 30, refills: 3, reload: 1.6, zoom: 1.6, cost: 720, ammo: 7 },
  shotgun: { dmg: 8, gap: .6, pellets: 30, spread: .1, bloom: 0, mag: 4, refills: 4, reload: 1.4, zoom: 1, cost: 240, ammo: 4 },
  sniper: { dmg: 320, gap: 1.1, pellets: 1, spread: 0, bloom: 0, mag: 4, refills: 4, reload: 2.2, zoom: 2.4, cost: 240, ammo: 5 },
} satisfies Record<string, Gun>

export type GunName = keyof typeof guns
