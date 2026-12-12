// pistols, rifles and shotguns: pellets traced straight out through the spread, the instant you fire
import { addVec3, crossVec3, dotVec3, normalizeVec3, physicsRaycast, scaleVec3, subtractVec3, vec3, type Vec3 } from '@babylonjs/lite'
import { Enemy } from '../entity/enemy'
import { dealt } from '../game/feedback'
import { Weapon } from './weapon'

const tri = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5
// damage by range: 1x to 40m, .4x at 100m, .2x from 200m on
const falloff = (d: number) => d <= 40 ? 1 : d <= 100 ? 1 - .6 * (d - 40) / 60 : d >= 200 ? .2 : .4 - .2 * (d - 100) / 100
const raySphere = (o: Vec3, d: Vec3, c: Vec3, r: number) => {
  const oc = subtractVec3(o, c), b = dotVec3(oc, d), h = b * b - dotVec3(oc, oc) + r * r, t = -b - Math.sqrt(h)
  return h >= 0 && t > 0 ? t : Infinity
}

export class HitscanWeapon extends Weapon {
  fire() {
    const { game, gun, camera } = this, eye = camera.eyePos()
    this.mag--
    const f = camera.dir(), r = vec3(Math.cos(camera.yaw), 0, Math.sin(camera.yaw)), u = crossVec3(r, f)
    const spread = this.spread()
    this.heat += gun.bloom
    camera.feel(gun)
    // a headshot pellet counts twice; the nearest pellet on a target sets its range
    const hits = new Map<Enemy, number>(), range = new Map<Enemy, number>(), heads = new Set<Enemy>()
    for (let i = 0; i < gun.pellets; i++) {
      const d = normalizeVec3(addVec3(f, addVec3(scaleVec3(r, tri() * spread), scaleVec3(u, tri() * spread))))
      // enemy hitboxes are triggers, which rays skip unless asked; anything else a ray meets just stops the pellet
      const ray = physicsRaycast(game.device.physics, addVec3(eye, d), addVec3(eye, scaleVec3(d, 600)), { shouldHitTriggers: true })
      let t = ray.hasHit ? ray.hitDistance + 1 : Infinity, head = false
      let e = ray.hasHit ? game.entities.find((e): e is Enemy => e instanceof Enemy && e.hitbox?.body === ray.body) : undefined
      for (const q of game.entities) if (q instanceof Enemy && q.head) {
        const th = raySphere(eye, d, addVec3(q.pos, vec3(0, q.head.lift, 0)), q.head.r)
        if (th < t) t = th, e = q, head = true
      }
      if (!e) continue
      hits.set(e, (hits.get(e) ?? 0) + (head ? 2 : 1))
      range.set(e, Math.min(range.get(e) ?? Infinity, t))
      if (head) heads.add(e)
    }
    // each pellet nudges what it hits along the shot
    for (const [e, n] of hits) {
      const d = n * gun.dmg * falloff(range.get(e)!)
      e.impulse = addVec3(e.impulse, scaleVec3(f, n * .5))
      dealt(e, d, heads.has(e))
      e.hurt(d)
    }
  }
}
