import { BAY, buildLevel, LEVELS, STOPS, Terrain } from '../world/Terrain'
import type { Level, LevelDef, Point } from '../world/Terrain'
import { CAPACITY, TUNING, Vehicle } from './Vehicle'
import type { DriveInput } from './Vehicle'

export { LEVELS }
export const KNOCK_SPEED = 4 // a hit harder than this (m/s) throws off the top package
const GRACE = 1 // seconds before another package can be lost
const LAND = 0.9 // seconds a dropped package spends in the air
export const starsFor = (def: LevelDef, time: number, lost: number) => [true, time <= def.par, lost === 0]

export interface Pack extends Point { id: number; age: number; from?: Point }
export type RunEvent = { type: 'pickup' | 'drop' | 'done' | 'bump' | 'knock' | 'lost' | 'found'; at: Point; power?: number; pack?: Pack; stop?: number }

/** One delivery run: the whole game without any drawing. The truck starts with every package aboard. */
export class Run {
  readonly def: LevelDef
  readonly level: Level
  readonly terrain: Terrain
  readonly vehicle = new Vehicle()
  events: RunEvent[] = []
  time = 0
  running = false
  done = false
  /** Index of the next stop. */
  stop = 0
  dropped: Pack[] = []
  /** Packages thrown off by hard hits. */
  lost = 0
  /** True once you have been far from every track for a while. */
  astray = false
  private away = 0
  private grace = 0
  private settle = 0
  private toppled = 0
  private ids = 0

  constructor(def: LevelDef) {
    this.def = def
    this.level = buildLevel(def)
    this.terrain = new Terrain(this.level)
    const s = this.level.start
    this.vehicle.reset(s.x, s.z, s.yaw)
    this.vehicle.setBoxes(CAPACITY)
  }
  get onboard() { return this.vehicle.boxes }
  /** Where the arrow points: a dropped package first, the road if you are lost, then the next delivery. */
  get target(): Point & { kind: 'pack' | 'stop' | 'road' } {
    const p = this.dropped[0]
    if (p) return { x: p.x, z: p.z, kind: 'pack' }
    if (this.astray) { const n = this.terrain.nearest(this.vehicle.position.x, this.vehicle.position.z); return { x: n.x, z: n.z, kind: 'road' } }
    return { ...this.level.stops[Math.min(this.stop, STOPS - 1)], kind: 'stop' }
  }
  private emit(type: RunEvent['type'], more: Partial<RunEvent> = {}) { this.events.push({ type, at: { x: this.vehicle.position.x, z: this.vehicle.position.z }, ...more }) }

  step(dt: number, input: DriveInput) {
    const v = this.vehicle
    if (this.done) input = { steer: 0, throttle: 0, brake: 0, handbrake: 1 }
    else if (input.throttle || input.brake) this.running = true
    if (this.running && !this.done) this.time += dt
    v.step(dt, input, this.terrain)
    this.toppled = v.up.y < 0.4 ? this.toppled + dt : 0
    if (this.toppled > 1.5 || !Number.isFinite(v.position.x)) this.recover()
    this.grace -= dt
    for (const p of this.dropped) p.age += dt
    if (this.done) return

    const { wall, bump } = v.events
    if (wall > 1) this.emit('bump', { power: wall })
    else if (bump > 0.8) this.emit('bump', { power: bump * 0.5 })
    if (wall > KNOCK_SPEED) this.knock()

    // Lost: a long way from every track for a few seconds.
    const far = this.terrain.lost(v.position.x, v.position.z)
    this.away = far ? this.away + dt : 0
    if (far && this.away > 2 && !this.astray) { this.astray = true; this.emit('lost') }
    else if (!far && this.astray) { this.astray = false; this.emit('found') }

    this.collect()
    const stop = this.level.stops[this.stop]
    if (stop && this.onboard && Math.hypot(v.position.x - stop.x, v.position.z - stop.z) < BAY && v.speed < 1.5) this.settle += dt; else this.settle = 0
    if (stop && this.settle > 0.4) {
      this.settle = 0
      v.setBoxes(this.onboard - 1); this.emit('drop', { stop: this.stop }); this.stop++
      if (this.stop === STOPS) { this.done = true; this.emit('done') }
    }
  }
  private collect() {
    const v = this.vehicle, f = v.forward
    for (const b of [...this.dropped]) {
      if (b.from && b.age < LAND || this.onboard === CAPACITY) continue
      const dx = b.x - v.position.x, dz = b.z - v.position.z
      if (Math.abs(dx * f.x + dz * f.z) > TUNING.halfLength + 0.9 || Math.abs(dx * f.z - dz * f.x) > TUNING.halfWidth + 0.9) continue
      this.dropped.splice(this.dropped.indexOf(b), 1)
      v.setBoxes(this.onboard + 1); this.emit('pickup', { pack: b })
    }
  }
  /** Throws the top package onto the nearest track, clear of the truck and of other packages. */
  private knock() {
    if (this.grace > 0 || !this.onboard) return
    const { x, z } = this.vehicle.position
    const spot = this.terrain.trackNear(x, z, 8, p => !this.dropped.some(b => Math.hypot(b.x - p.x, b.z - p.z) < 3))
    const pack = { ...spot, id: ++this.ids, age: 0, from: { x, z } }
    this.dropped.push(pack)
    this.vehicle.setBoxes(this.onboard - 1)
    this.grace = GRACE; this.lost++
    this.emit('knock', { pack })
  }
  /** Puts the truck back on the nearest track, facing along it. */
  recover() {
    const v = this.vehicle, n = this.terrain.nearest(v.position.x || 0, v.position.z || 0), pts = n.track.pts
    let at = 0, d = Infinity
    pts.forEach((p, i) => { const k = Math.hypot(p.x - n.x, p.z - n.z); if (k < d) { d = k; at = i } })
    const a = pts[Math.max(0, at - 1)], b = pts[Math.min(pts.length - 1, at + 1)], yaw = v.yaw || 0
    const along = Math.atan2(b.x - a.x, b.z - a.z), back = Math.cos(yaw - along) < 0
    v.reset(n.x, n.z, back ? along + Math.PI : along)
    this.toppled = 0; this.away = 0
  }
}

