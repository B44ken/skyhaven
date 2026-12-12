const hash = (seed: number, x: number, z: number) => {
  const h = Math.imul(Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ seed, 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

// smooth value noise, about -1..1
const value = (seed: number, x: number, z: number) => {
  const xi = Math.floor(x), zi = Math.floor(z), u = x - xi, v = z - zi, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v)
  const a = hash(seed, xi, zi), b = hash(seed, xi + 1, zi), c = hash(seed, xi, zi + 1), d = hash(seed, xi + 1, zi + 1)
  return (a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv) * 2 - 1
}

export const noise = (seed: number, x: number, z: number) => value(seed, x, z) * .6 + value(seed + 1, x * 2, z * 2) * .3 + value(seed + 2, x * 4, z * 4) * .1
