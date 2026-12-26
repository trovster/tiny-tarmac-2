import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import type { MeshLambertMaterial } from 'three'
import type { Object3D } from 'three'
import { BAY, WORLD } from './Terrain'
import type { Level, Point } from './Terrain'
import { Batch, flat, seeded, shade, snowy } from './Shapes'

const SAND = 0xd9b57a, DIRT = 0xb48a58, RUT = 0x9c7646, TARMAC = 0x4a4b52, LINE = 0xf3ead6, ROCK = 0xa6785a, YELLOW = 0xffbe3d, RED = 0xdf3b30
export const DOCK = 0.02

/** Flat ribbons laid on the ground along a line: roads, ruts and dashes. */
class Strips {
  private pos: number[] = []
  private col: number[] = []
  add(pts: Point[], width: number, y: number, colour: number, offset = 0, dash?: [on: number, off: number]) {
    const c = new Color(colour); let run = 0
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, h = width / 2, o = offset
      const on = !dash || run % (dash[0] + dash[1]) < dash[0]; run += l
      if (!on) continue
      const e = 0.12, ax = a.x - dx / l * e, az = a.z - dz / l * e, bx = b.x + dx / l * e, bz = b.z + dz / l * e
      const q = [[ax + nx * (o + h), az + nz * (o + h)], [ax + nx * (o - h), az + nz * (o - h)], [bx + nx * (o - h), bz + nz * (o - h)], [bx + nx * (o + h), bz + nz * (o + h)]]
      for (const k of [0, 2, 1, 0, 3, 2]) { this.pos.push(q[k][0], y, q[k][1]); this.col.push(c.r, c.g, c.b) }
    }
    return this
  }
  mesh(snow: boolean) {
    const g = new BufferGeometry(), n = this.pos.length / 3
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3))
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(Array.from({ length: n }, () => [0, 1, 0]).flat()), 3))
    const m = new Mesh(g, snow ? snowy() : flat()); m.receiveShadow = true; m.frustumCulled = false
    return m
  }
}

export function dispose(o: Object3D) {
  o.traverse(c => { const m = c as Mesh; m.geometry?.dispose(); const mat = m.material; if (mat) (Array.isArray(mat) ? mat : [mat]).forEach(x => x.dispose()) })
}

/** Everything you see of a level: sand, roads, rocks, cacti, the depot, the delivery huts and the walls of rock round the edge. */
export class Scenery {
  readonly root = new Group()
  private glow: Mesh[] = []
  constructor(level: Level) {
    const { def } = level, rand = seeded(def.seed * 7 + 1), snow = def.snow > 0, solid = snow ? snowy : flat

    // Sand, patchy.
    const ground = new PlaneGeometry((WORLD.x + 160) * 2, (WORLD.z + 160) * 2, 90, 60).rotateX(-Math.PI / 2), p = ground.attributes.position, cols = new Float32Array(p.count * 3), sand = new Color(SAND)
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), n = Math.sin(x * 0.021 + Math.sin(z * 0.017) * 2) * Math.sin(z * 0.025 + Math.sin(x * 0.013) * 2); sand.clone().multiplyScalar(0.9 + n * 0.09 + (rand() - 0.5) * 0.05).toArray(cols, i * 3) }
    ground.setAttribute('color', new BufferAttribute(cols, 3))
    const floor = new Mesh(ground, solid()); floor.receiveShadow = true
    this.root.add(floor)

    // Roads: tarmac with edge lines and a dashed centre, dirt with two ruts.
    const road = new Strips(), dirt = new Strips()
    for (const t of level.tracks) {
      if (t.kind === 'tarmac') road.add(t.pts, t.width, 0.04, TARMAC).add(t.pts, 0.22, 0.05, LINE, t.width / 2 - 0.55).add(t.pts, 0.22, 0.05, LINE, -(t.width / 2 - 0.55)).add(t.pts, 0.22, 0.05, LINE, 0, [3, 5])
      else dirt.add(t.pts, t.width, 0.025, DIRT).add(t.pts, 0.75, 0.03, RUT, 1.3).add(t.pts, 0.75, 0.03, RUT, -1.3)
    }
    this.root.add(dirt.mesh(false), road.mesh(false))
    if (snow) for (const m of this.root.children.slice(1)) ((m as Mesh).material as MeshLambertMaterial).color.setRGB(1.25, 1.3, 1.5)
    if (snow) (floor.material as MeshLambertMaterial).color.setRGB(1.5, 1.7, 2.4)

    // Rocks, cacti, mesas.
    const rocks = new Batch(), cacti = new Batch(), mesas = new Batch()
    for (const r of level.rocks) rocks.blob(shade(ROCK, 0.8 + (r.seed % 100) / 250), r.r, { x: r.x, z: r.z, y: -r.r * 0.25, sy: r.height / r.r, sx: 1 + (r.seed % 7) / 20, ry: r.seed % 6 }, 1)
    for (const c of level.cacti) {
      const h = 1.6 + rand() * 1.6, g = shade(0x4f8a4a, 0.85 + rand() * 0.3)
      cacti.cylinder(g, 0.3, h, { x: c.x, z: c.z }, 7, 0.26).blob(g, 0.3, { x: c.x, y: h, z: c.z })
      if (rand() > 0.4) cacti.cylinder(g, 0.2, 0.9, { x: c.x + 0.55, y: h * 0.45, z: c.z }, 6).cylinder(g, 0.16, 0.7, { x: c.x + 0.55, y: h * 0.45 + 0.9, z: c.z }, 6)
    }
    for (let i = 0; i < 56; i++) { // a wall of mesas outside the edge
      const t = i / 56 * Math.PI * 2, s = 1 / Math.max(Math.abs(Math.cos(t)) / (WORLD.x + 28), Math.abs(Math.sin(t)) / (WORLD.z + 28)), w = 40 + rand() * 50, h = 22 + rand() * 40
      mesas.taper(shade(0xb86f4e, 0.75 + rand() * 0.4), w, h, w * (0.7 + rand() * 0.5), w * 0.7, w * 0.5, { x: Math.cos(t) * s, y: -2, z: Math.sin(t) * s, ry: rand() * 3 })
    }
    for (const b of [rocks, cacti, mesas]) { const m = b.mesh(solid()); this.root.add(m) }

    // The depot at the start, and a hut at every delivery.
    const s = level.start, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), lx = fz, lz = -fx, depot = new Batch()
    for (const side of [-1, 1]) depot.box(side < 0 ? 0xc9c1b2 : 0xb7a98f, 18, 6, 12, { x: s.x + lx * side * 17, z: s.z + lz * side * 17, ry: s.yaw + Math.PI / 2 }).gable(0x8a5a3c, 0x7a4c32, 18, 2, 12, { x: s.x + lx * side * 17, y: 6, z: s.z + lz * side * 17, ry: s.yaw + Math.PI / 2 })
    depot.box(YELLOW, 0.4, 5, 0.4, { x: s.x + fx * -9 + lx * 8, z: s.z + fz * -9 + lz * 8 }).box(RED, 6, 1.6, 0.3, { x: s.x + fx * -9 + lx * 8, y: 5, z: s.z + fz * -9 + lz * 8, ry: s.yaw })
    level.stops.forEach(p => { // a hut with a bay marked in front of it, facing the road
      const away = Math.atan2(p.x - level.road[0].x, p.z - level.road[0].z)
      depot.box(0xe4d3b0, 7, 4, 6, { x: p.x + 10, z: p.z - 6 }).gable(0xa24a38, 0x8a3c2c, 7, 1.8, 6, { x: p.x + 10, y: 4, z: p.z - 6 }).box(YELLOW, 0.3, 3.4, 0.3, { x: p.x + 3.6, z: p.z + 3.4 }).box(YELLOW, 2.2, 0.9, 0.2, { x: p.x + 3.6, y: 3.4, z: p.z + 3.4, ry: away })
      for (let k = 0; k < 20; k += 2) { const a = k / 20 * Math.PI * 2, b = (k + 1.2) / 20 * Math.PI * 2, r = (q: number, d: number): [number, number] => [Math.cos(q) * d, Math.sin(q) * d]; depot.poly(YELLOW, [r(a, BAY - 0.5), r(b, BAY - 0.5), r(b, BAY), r(a, BAY)], { x: p.x, z: p.z, y: 0.07 }) }
    })
    this.root.add(depot.mesh(solid()))

    // Dead ends: a striped barrier and cones, with the cones starting well before it.
    const signs = new Batch()
    for (const t of level.tracks) if (t.shut) {
      const { at: e, yaw, kind } = t.shut, fx2 = Math.sin(yaw), fz2 = Math.cos(yaw), sx = fz2, sz = -fx2
      if (kind === 'roadblock') {
        for (let k = -3; k <= 2; k++) signs.box(k % 2 ? 0xffffff : RED, 2.1, 0.5, 0.35, { x: e.x + sx * (k + 0.5) * 2.1, y: 0.9, z: e.z + sz * (k + 0.5) * 2.1, ry: yaw + Math.PI / 2 })
        for (const s2 of [-6.4, 6.4]) signs.box(0x4a4b52, 0.3, 1.5, 0.3, { x: e.x + sx * s2, z: e.z + sz * s2 })
      }
      for (let k = 0; k < 4; k++) for (const side of [-1, 1]) signs.cone(0xff7a1c, 0.34, 0.9, { x: e.x - fx2 * (14 + k * 4) + sx * side * 2.6, z: e.z - fz2 * (14 + k * 4) + sz * side * 2.6 }, 7).cylinder(0xffffff, 0.2, 0.18, { x: e.x - fx2 * (14 + k * 4) + sx * side * 2.6, y: 0.5, z: e.z - fz2 * (14 + k * 4) + sz * side * 2.6 }, 7)
    }
    this.root.add(signs.mesh(solid()))

    if (snow) { // pines at the huts and the depot, and a handful in the wild
      const pines = new Batch(), put = (x: number, z: number, k = 1) => { for (let i = 0; i < 3; i++) pines.cone(0x2f6f46, (3.6 - i * 0.9) * k, 3.4 * k, { x, y: (1 + i * 2.2) * k, z }, 8); pines.cylinder(0x5a3b2a, 0.35 * k, 1.2 * k, { x, z }, 6); pines.blob(YELLOW, 0.5 * k, { x, y: 8.5 * k, z }) }
      put(s.x - fx * 12 + lx * 9, s.z - fz * 12 + lz * 9, 1.1); level.stops.forEach(p => put(p.x + 14, p.z + 2, 0.85))
      for (const c of level.cacti.slice(0, 40)) put(c.x, c.z, 0.7 + rand() * 0.4)
      this.root.add(pines.mesh(solid()))
    }
    // Lamps for the night, drawn bright whatever the light.
    const lamps = new Batch()
    level.stops.forEach(p => lamps.blob(0xffe3a6, 0.5, { x: p.x + 3.6, y: 3.6, z: p.z + 3.4 }))
    lamps.blob(0xffe3a6, 0.6, { x: s.x - fx * 9 + lx * 8, y: 5.6, z: s.z - fz * 9 + lz * 8 })
    const lit = lamps.mesh(new MeshBasicMaterial({ vertexColors: true }), false); lit.visible = false
    this.glow.push(lit); this.root.add(lit)
  }
  /** glow: 0 by day, 1 at night. */
  mood(glow: number) { for (const m of this.glow) m.visible = glow > 0 }
}
