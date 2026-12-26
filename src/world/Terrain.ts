import type { Ground, Post, Surface, Wall } from '../game/Vehicle'

export interface Point { x: number; z: number }
export type Mood = 'noon' | 'dusk' | 'canyon' | 'night' | 'christmas'
export interface LevelDef {
  id: string; name: string; mood: Mood
  seed: number
  /** Dirt tracks that cut a corner of the main road, and how many of them end at a roadblock or a rock fall. */
  shortcuts: number; deadEnds: number
  rocks: number
  /** 0 to 1: how much of the grip snow takes away. */
  snow: number
  /** The bot's time (s) on the main road, checked by tests/play.mjs. Beat it for the second star. */
  par: number
}
export const LEVELS: LevelDef[] = [
  { id: 'dust', name: 'Dust Road', mood: 'noon', seed: 7, shortcuts: 1, deadEnds: 0, rocks: 40, snow: 0, par: 140 },
  { id: 'mesa', name: 'Mesa Run', mood: 'dusk', seed: 19, shortcuts: 2, deadEnds: 1, rocks: 55, snow: 0, par: 140 },
  { id: 'canyon', name: 'Canyon Pass', mood: 'canyon', seed: 31, shortcuts: 3, deadEnds: 2, rocks: 70, snow: 0, par: 135 },
  { id: 'night', name: 'Night Haul', mood: 'night', seed: 43, shortcuts: 3, deadEnds: 2, rocks: 60, snow: 0, par: 145 },
  { id: 'christmas', name: 'Christmas', mood: 'christmas', seed: 25, shortcuts: 3, deadEnds: 1, rocks: 55, snow: 0.45, par: 145 },
]

export const WORLD = { x: 370, z: 250 } // half sizes (m): the walls of rock stand here
export const STOPS = 5
export const BAY = 6.5 // radius of a delivery bay (m)
export const LOST = 34 // metres from the nearest track before you count as lost
const SURFACE: Record<'tarmac' | 'dirt' | 'sand', Surface> = { tarmac: { grip: 1, drag: 1 }, dirt: { grip: 0.88, drag: 3 }, sand: { grip: 0.7, drag: 11 } }
export type SurfaceKind = keyof typeof SURFACE

export interface Track { kind: 'tarmac' | 'dirt'; width: number; pts: Point[]; /** Where a dead end is shut. */ shut?: { at: Point; yaw: number; kind: 'roadblock' | 'rockfall' } }
export interface Rock { x: number; z: number; r: number; height: number; seed: number }
export interface Level {
  def: LevelDef
  tracks: Track[]
  /** The main road, start to finish. */
  road: Point[]
  stops: Point[]
  start: Point & { yaw: number }
  rocks: Rock[]
  walls: Wall[]
  /** For the bot: down the main road, round every delivery loop. */
  route: Point[]
  cacti: Point[]
}

const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 } // Park-Miller
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

/** Catmull-Rom through the control points, a point about every `step` metres. */
export function spline(ctrl: Point[], step: number): Point[] {
  const out: Point[] = [], n = ctrl.length
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrl[Math.max(i - 1, 0)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(i + 2, n - 1)], m = Math.max(2, Math.ceil(dist(p1, p2) / step))
    for (let k = 0; k < m; k++) {
      const t = k / m, t2 = t * t, t3 = t2 * t, f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z) })
    }
  }
  out.push(ctrl[n - 1])
  return out
}
export const length = (pts: Point[]) => pts.reduce((s, p, i) => i ? s + dist(pts[i - 1], p) : 0, 0)
/** The point `d` metres along a line, and which way it is heading. */
export function along(pts: Point[], d: number): Point & { yaw: number } {
  let left = Math.max(0, d)
  for (let i = 1; i < pts.length; i++) {
    const l = dist(pts[i - 1], pts[i])
    if (left <= l || i === pts.length - 1) { const t = Math.min(1, left / (l || 1)), a = pts[i - 1], b = pts[i]; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(b.x - a.x, b.z - a.z) } }
    left -= l
  }
  return { ...pts[0], yaw: 0 }
}
const slice = (pts: Point[], from: number, to: number) => {
  const out: Point[] = [along(pts, from)]; let d = 0
  for (let i = 1; i < pts.length; i++) { d += dist(pts[i - 1], pts[i]); if (d > from && d < to) out.push(pts[i]) }
  out.push(along(pts, to))
  return out.map(({ x, z }) => ({ x, z }))
}
const line = (a: Point, b: Point, wobble = 0, step = 8): Point[] => {
  const l = dist(a, b), n = Math.max(2, Math.round(l / step)), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, w = Math.sin(t * Math.PI * 2) * wobble * Math.sin(t * Math.PI); return { x: a.x + (b.x - a.x) * t + nx * w, z: a.z + (b.z - a.z) * t + nz * w } })
}

/** Closest point of a line to (x, z). */
export function closest(pts: Point[], x: number, z: number) {
  let best = { d: Infinity, x: 0, z: 0 }
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l)) : 0
    const px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz)
    if (d < best.d) best = { d, x: px, z: pz }
  }
  return best
}

export function buildLevel(def: LevelDef): Level {
  const next = seeded(def.seed), pick = (lo: number, hi: number) => lo + next() * (hi - lo)
  // The main road swings from side to side across the desert.
  const ctrl: Point[] = Array.from({ length: 6 }, (_, i) => ({ x: -320 + i * 128, z: i === 0 ? 0 : (i % 2 ? 1 : -1) * pick(95, 150) }))
  const road = spline(ctrl, 6), total = length(road)
  const tracks: Track[] = [{ kind: 'tarmac', width: 8.4, pts: road }]
  const stops: Point[] = [], route: Point[] = []
  // Deliveries sit on a loop off the road: in at one end, out at the other, so nobody has to turn round.
  let at = 0;
  [0.16, 0.34, 0.52, 0.72, 0.92].forEach((f, i) => {
    const d = f * total, side = i % 2 ? 1 : -1, a = along(road, d), b = along(road, d + 48), c = along(road, d + 24)
    const stop = { x: c.x + Math.cos(c.yaw) * side * 26, z: c.z - Math.sin(c.yaw) * side * 26 }
    stops.push(stop)
    tracks.push({ kind: 'dirt', width: 5.4, pts: line(a, stop, 3) }, { kind: 'dirt', width: 5.4, pts: line(stop, b, -3) })
    route.push(...slice(road, at, d), ...line(a, stop, 3), ...line(stop, b, -3)); at = d + 48
  })
  route.push(...slice(road, at, total - 4))
  // Shortcuts cut the corners where the road is longest compared with the straight line.
  const W = 260, windows: { a: number; gain: number }[] = []
  for (let a = 30; a + W < total - 30; a += 15) { const p = along(road, a), q = along(road, a + W); windows.push({ a, gain: W - dist(p, q) }) }
  const chosen: typeof windows = []
  for (const w of windows.sort((x, y) => y.gain - x.gain)) if (chosen.length < def.shortcuts && chosen.every(c => Math.abs(c.a - w.a) > W + 30)) chosen.push(w)
  chosen.sort((x, y) => y.gain - x.gain).forEach((w, i) => {
    const p = along(road, w.a), q = along(road, w.a + W), dead = i >= chosen.length - def.deadEnds
    if (!dead) { tracks.push({ kind: 'dirt', width: 5.6, pts: line(p, q, 9) }); return }
    const full = line(p, q, 9), cut = Math.floor(full.length * (0.5 + next() * 0.12)), pts = full.slice(0, cut + 1), end = pts[pts.length - 1], prev = pts[pts.length - 2]
    tracks.push({ kind: 'dirt', width: 5.6, pts, shut: { at: end, yaw: Math.atan2(end.x - prev.x, end.z - prev.z), kind: i % 2 ? 'roadblock' : 'rockfall' } })
  })

  // Solid things: the rock walls round the edge, cuttings either side of every dead end, the blockage, scattered boulders.
  const walls: Wall[] = [], rocks: Rock[] = []
  const rock = (x: number, z: number, r: number) => { rocks.push({ x, z, r, height: r * (0.9 + next() * 0.7), seed: Math.floor(next() * 1e6) }); walls.push({ x0: x, z0: z, x1: x, z1: z, r: r * 0.92 }) }
  const edge = (x0: number, z0: number, x1: number, z1: number) => walls.push({ x0, z0, x1, z1, r: 4 })
  edge(-WORLD.x, -WORLD.z, WORLD.x, -WORLD.z); edge(-WORLD.x, WORLD.z, WORLD.x, WORLD.z); edge(-WORLD.x, -WORLD.z, -WORLD.x, WORLD.z); edge(WORLD.x, -WORLD.z, WORLD.x, WORLD.z)
  for (const t of tracks) if (t.shut) {
    const { at: e, yaw } = t.shut, fx = Math.sin(yaw), fz = Math.cos(yaw), sx = fz, sz = -fx
    for (let s = -34; s <= 12; s += 4.2) for (const side of [-1, 1]) rock(e.x + fx * s + sx * side * 7.4, e.z + fz * s + sz * side * 7.4, 2.4 + next() * 0.7)
    for (let s = -6; s <= 6; s += 4) rock(e.x + fx * 13 + sx * s, e.z + fz * 13 + sz * s, 2.8) // the way on, closed
    if (t.shut.kind === 'rockfall') for (const s of [-4.2, 0, 4.2]) rock(e.x + sx * s, e.z + sz * s, 2.5 + next() * 0.4)
    else walls.push({ x0: e.x - sx * 6.4, z0: e.z - sz * 6.4, x1: e.x + sx * 6.4, z1: e.z + sz * 6.4, r: 0.7 })
  }
  const s0 = along(road, 0), dfx = Math.sin(s0.yaw), dfz = Math.cos(s0.yaw)
  for (const side of [-1, 1]) { const cx = s0.x + dfz * side * 17, cz = s0.z - dfx * side * 17; walls.push({ x0: cx - dfx * 3, z0: cz - dfz * 3, x1: cx + dfx * 3, z1: cz + dfz * 3, r: 6 }) } // the depot sheds
  const clear = (p: Point, gap: number) => tracks.every(t => closest(t.pts, p.x, p.z).d > gap) && stops.every(s => dist(s, p) > 16) && dist(p, road[0]) > 40
  const scatter = (n: number, ok: (p: Point) => boolean) => { const out: Point[] = []; for (let tries = 0; out.length < n && tries < n * 30; tries++) { const p = { x: pick(-WORLD.x + 12, WORLD.x - 12), z: pick(-WORLD.z + 12, WORLD.z - 12) }; if (ok(p)) out.push(p) } return out }
  for (const p of scatter(def.rocks, p => clear(p, 13))) rock(p.x, p.z, 1.2 + next() * 2)
  const cacti = scatter(70, p => clear(p, 7))
  return { def, tracks, road, stops, start: { x: s0.x, z: s0.z, yaw: s0.yaw }, rocks, walls, route, cacti }
}

/** The desert as the truck feels it. */
export class Terrain implements Ground {
  readonly level: Level
  /** Walls that move, if anything ever does. */
  movers: Wall[] = []
  private posts: Post[] = []
  constructor(level: Level) { this.level = level }
  heightAt() { return 0 }
  postsNear() { return this.posts }
  wallsNear(x: number, z: number) { return this.level.walls.filter(w => x > Math.min(w.x0, w.x1) - 6 && x < Math.max(w.x0, w.x1) + 6 && z > Math.min(w.z0, w.z1) - 6 && z < Math.max(w.z0, w.z1) + 6) }
  /** The nearest track, how far off it is and where. ponytail: checks every segment (a few hundred); add a grid if levels get much bigger. */
  nearest(x: number, z: number) {
    let best = { d: Infinity, x: 0, z: 0, track: this.level.tracks[0] }
    for (const t of this.level.tracks) { const c = closest(t.pts, x, z); if (c.d - t.width / 2 < best.d) best = { ...c, d: c.d - t.width / 2, track: t } }
    return best
  }
  kindAt(x: number, z: number): SurfaceKind {
    const n = this.nearest(x, z)
    return n.d > 0 ? 'sand' : n.track.kind
  }
  surfaceAt(x: number, z: number): Surface {
    const s = SURFACE[this.kindAt(x, z)], snow = this.level.def.snow
    return snow ? { grip: s.grip * (1 - snow * 0.6), drag: s.drag * (1 + snow * 0.4) } : s
  }
  /** Whether a point is further than LOST from every track. */
  lost(x: number, z: number) { return this.nearest(x, z).d > LOST }
  /** A spot on a track at least `min` metres away, nearest first, that isn't in a closed dead end and passes the test. */
  trackNear(x: number, z: number, min: number, ok: (p: Point) => boolean = () => true): Point {
    let best: Point = this.level.start, d = Infinity
    for (const t of this.level.tracks) {
      const pts = t.shut ? t.pts.slice(0, -4) : t.pts
      for (const p of pts) { const k = dist(p, { x, z }); if (k >= min && k < d && ok(p)) { best = p; d = k } }
    }
    return best
  }
}
