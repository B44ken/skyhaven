// tuning from skyshot's src/weapon/*.ts. gap: seconds between shots, spread/bloom: radians, refills: spare mags
export type Gun = { dmg: number, gap: number, pellets: number, spread: number, bloom: number, mag: number, refills: number, reload: number, zoom: number }

export const guns = {
  pistol: { dmg: 30, gap: .2, pellets: 1, spread: .03, bloom: .04, mag: 10, refills: 2, reload: 1.2, zoom: 1.2 },
  deagle: { dmg: 80, gap: .2, pellets: 1, spread: .01, bloom: .05, mag: 10, refills: 3, reload: 1.6, zoom: 1.6 },
  rifle: { dmg: 30, gap: .12, pellets: 1, spread: .03, bloom: .025, mag: 24, refills: 3, reload: 1.8, zoom: 1.6 },
  smg: { dmg: 20, gap: .04, pellets: 1, spread: .03, bloom: .012, mag: 40, refills: 3, reload: 1.4, zoom: 1 },
  ak: { dmg: 40, gap: .1, pellets: 1, spread: .01, bloom: .022, mag: 30, refills: 3, reload: 1.6, zoom: 1.6 },
  shotgun: { dmg: 8, gap: .6, pellets: 30, spread: .1, bloom: 0, mag: 4, refills: 4, reload: 1.4, zoom: 1 },
  sniper: { dmg: 320, gap: 1.1, pellets: 1, spread: 0, bloom: 0, mag: 4, refills: 4, reload: 2.2, zoom: 2.4 },
} satisfies Record<string, Gun>
