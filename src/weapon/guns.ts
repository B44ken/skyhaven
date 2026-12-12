// tuning from skyshot's src/weapon/*.ts. gap: seconds between shots, spread/bloom: radians, refills: spare mags,
// cost: scrap to buy, ammo: scrap for another mag * refills rounds,
// kick/shake: how hard each shot punches the view
export type Gun = { dmg: number, gap: number, pellets: number, spread: number, bloom: number, mag: number, refills: number, reload: number, zoom: number, cost: number, ammo: number, kick: number, shake: number }

export const guns = {
  pistol: { dmg: 30, gap: .2, pellets: 1, spread: .03, bloom: .04, mag: 10, refills: 2, reload: 1.2, zoom: 1.2, cost: 0, ammo: 2, kick: .3, shake: .03 },
  deagle: { dmg: 80, gap: .2, pellets: 1, spread: .01, bloom: .05, mag: 10, refills: 3, reload: 1.6, zoom: 1.6, cost: 240, ammo: 3, kick: .6, shake: .06 },
  rifle: { dmg: 30, gap: .12, pellets: 1, spread: .03, bloom: .025, mag: 24, refills: 3, reload: 1.8, zoom: 1.6, cost: 240, ammo: 6, kick: .3, shake: .04 },
  smg: { dmg: 20, gap: .04, pellets: 1, spread: .03, bloom: .012, mag: 40, refills: 3, reload: 1.4, zoom: 1, cost: 400, ammo: 6, kick: .16, shake: .02 },
  ak: { dmg: 40, gap: .1, pellets: 1, spread: .01, bloom: .022, mag: 30, refills: 3, reload: 1.6, zoom: 1.6, cost: 720, ammo: 7, kick: .4, shake: .05 },
  shotgun: { dmg: 8, gap: .6, pellets: 30, spread: .1, bloom: 0, mag: 4, refills: 4, reload: 1.4, zoom: 1, cost: 240, ammo: 4, kick: 1, shake: .1 },
  sniper: { dmg: 320, gap: 1.1, pellets: 1, spread: 0, bloom: 0, mag: 4, refills: 4, reload: 2.2, zoom: 2.4, cost: 240, ammo: 5, kick: 1.3, shake: .14 },
} satisfies Record<string, Gun>

export type GunName = keyof typeof guns
