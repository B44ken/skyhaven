// seeded 2d value noise, smoothstepped, summed over octaves
const hash = (seed: number, x: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed, 2147483647)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

const value = (seed: number, x: number, z: number) => {
  const xi = Math.floor(x), zi = Math.floor(z), u = x - xi, v = z - zi
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v)
  const a = hash(seed, xi, zi), b = hash(seed, xi + 1, zi), c = hash(seed, xi, zi + 1), d = hash(seed, xi + 1, zi + 1)
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv
}

/** roughly -1..1 */
export const fbm = (seed: number, x: number, z: number, octaves = 4) => {
  let sum = 0, amp = 1, norm = 0
  for (let i = 0; i < octaves; i++, x *= 2, z *= 2, amp /= 2) sum += (value(seed + i, x, z) * 2 - 1) * amp, norm += amp
  return sum / norm
}

export const rng = (seed: number) => () => (seed = (seed + 0x6d2b79f5) | 0, hash(seed, 1, 2))
