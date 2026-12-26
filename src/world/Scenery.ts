import { Color, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three'
import type { BufferGeometry, Material, Object3D } from 'three'
import type { Post } from '../game/Vehicle'
import { glow } from '../game/Effects'
import type { Mood } from './Levels'
import { blot, ENDS, MARKS, mesa, PLACES, signpost } from './Places'
import type { Moving, Strata } from './Places'
import { Batch, flat, Grid, seeded, shade, snowy } from './Shapes'
import type { Colour } from './Shapes'
import { BAY, closest, spline, TOWN, WORLD } from './Terrain'
import type { Level, Point, Terrain, Track } from './Terrain'
import { town, YELLOW } from './Town'
import type { Kit } from './Town'

type XZ = [number, number]

/** The colours of each desert. */
interface Theme { sand: number; hollow: number; crest: number; relief: number; dirt: number; rut: number; tarmac: number; line: number; rock: Strata; strata: Strata; bush: readonly number[]; cactus: number }
const THEMES: Record<Mood, Theme> = {
  noon: { sand: 0xdfb877, hollow: 0xcb9c5e, crest: 0xefcf95, relief: 1, dirt: 0xb68550, rut: 0x8f633a, tarmac: 0x4c4c54, line: 0xf0e6d0, rock: [0xa87a58, 0xb98d68, 0x946a4c], strata: [0xa9694a, 0xcb8f62, 0xb5744f, 0xdfb07c, 0xa66346, 0xd39a68], bush: [0x8f9a50, 0xa7a35c, 0x7a8a48, 0xb59a55], cactus: 0x5f9450 },
  dusk: { sand: 0xd9935c, hollow: 0xbd7046, crest: 0xeab07a, relief: 1.25, dirt: 0xa4623c, rut: 0x7c452c, tarmac: 0x504a52, line: 0xf0dcc4, rock: [0xa85a3c, 0xbb6d48, 0x8d4730], strata: [0x9c4a32, 0xc26f46, 0xa9553a, 0xdc9560, 0x93422e, 0xcf8152], bush: [0x8a8a4c, 0xa3854a, 0x747a42], cactus: 0x6b8a48 },
  canyon: { sand: 0xc98d62, hollow: 0xac6f4a, crest: 0xdca87c, relief: 1.1, dirt: 0x9b6644, rut: 0x744a32, tarmac: 0x4a4a52, line: 0xeadfcc, rock: [0x9a563a, 0xb06a48, 0x84452f], strata: [0x8f4530, 0xb8694a, 0xe0b48a, 0x9f5238, 0xc98058, 0x86402c], bush: [0x7d9450, 0x93a058, 0x667f42], cactus: 0x5a8c4c },
  night: { sand: 0xbfa98c, hollow: 0xa08a74, crest: 0xd6c3a4, relief: 1.2, dirt: 0x8f7862, rut: 0x6d5a4b, tarmac: 0x4c4e5a, line: 0xf6efe0, rock: [0x857467, 0x978677, 0x6f6057], strata: [0x77645a, 0x94806f, 0x836f62, 0xab9682, 0x6d5b52, 0x9c8875], bush: [0x84905c, 0x98986a, 0x707e50], cactus: 0x5f8f5c },
  christmas: { sand: 0xe6ecf8, hollow: 0xc3cfe6, crest: 0xffffff, relief: 0.9, dirt: 0xb3a59c, rut: 0x8d7f78, tarmac: 0x62656f, line: 0xf6f3ec, rock: [0x8b8a94, 0x9d9ca6, 0x777682], strata: [0x80798a, 0x9d97a6, 0x8a8394, 0xb2aebb, 0x787284, 0xa39dac], bush: [0x6c8a62, 0x7f9a72, 0x5c7a56], cactus: 0x2f6f46 },
}

/**
 * Sand that looks blown into dunes and ripples, though the ground is flat: the light is bent as if it had slopes. Worked out for
 * each pixel, so it is sharp at any distance and costs no geometry.
 */
function sand({ sand, hollow, crest, relief }: Theme) {
  const m = new MeshLambertMaterial()
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { cSand: { value: new Color(sand) }, cHollow: { value: new Color(hollow) }, cCrest: { value: new Color(crest) }, relief: { value: relief } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position.xz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vAt; uniform vec3 cSand, cHollow, cCrest; uniform float relief;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      // Long dunes lying across the wind, sharp along the crest.
      float dunes(vec2 p) { vec2 q = vec2(p.x * 0.028 + p.y * 0.012, p.y * 0.058 - p.x * 0.02); float n = noise(q + noise(p * 0.02) * 1.6); return 1.0 - abs(2.0 * n - 1.0); }`)
      .replace('#include <color_fragment>', `
        float dune = dunes(vAt), patchy = noise(vAt * 0.045 + 7.0), windy = smoothstep(0.45, 0.62, noise(vAt * 0.05 + 40.0)) * smoothstep(0.1, 0.5, dune);
        float wave = vAt.y * 4.6 + vAt.x * 1.5 + noise(vAt * 0.32) * 6.0 + noise(vAt * 0.09) * 12.0;
        float steps = floor(patchy * 6.0) / 6.0 * 0.6 + patchy * 0.4; // soft patches with a hint of an edge, to sit with the flat-shaded models
        diffuseColor.rgb = mix(cHollow, cSand, smoothstep(0.08, 0.55, dune * 0.62 + steps * 0.5));
        diffuseColor.rgb = mix(diffuseColor.rgb, cCrest, smoothstep(0.72, 0.98, dune) * 0.6);
        diffuseColor.rgb *= 0.97 + 0.06 * noise(vAt * 1.7) - windy * 0.07 * smoothstep(0.2, 0.9, sin(wave));`)
      .replace('#include <normal_fragment_maps>', `
        vec2 slope = vec2(dunes(vAt + vec2(0.6, 0.0)) - dune, dunes(vAt + vec2(0.0, 0.6)) - dune) * 5.2 * relief;
        slope += vec2(0.3, 0.95) * cos(wave) * windy * 0.2;
        normal = normalize((viewMatrix * vec4(normalize(vec3(-slope.x, 1.0, -slope.y)), 0.0)).xyz);`)
  }
  return m
}

/** A line across the map, smoothed, that flat strips can be laid along: by distance from its start, and off to one side. */
class Path {
  readonly pts: Point[]
  readonly length: number
  private d: number[] = [0]
  private nx: number[] = []
  private nz: number[] = []
  constructor(line: Point[]) {
    const p = this.pts = spline(line, 1.7)
    for (let i = 1; i < p.length; i++) this.d.push(this.d[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z))
    this.length = this.d[p.length - 1]
    p.forEach((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; this.nx.push(-(b.z - a.z) / l); this.nz.push((b.x - a.x) / l) })
  }
  /** Where you are `d` metres along and `side` metres to the right. */
  at(d: number, side = 0) {
    let i = 1; while (i < this.pts.length - 1 && this.d[i] < d) i++
    const t = Math.max(0, Math.min(1, (d - this.d[i - 1]) / (this.d[i] - this.d[i - 1] || 1))), a = this.pts[i - 1], b = this.pts[i], nx = this.nx[i - 1] + (this.nx[i] - this.nx[i - 1]) * t, nz = this.nz[i - 1] + (this.nz[i] - this.nz[i - 1]) * t
    return { x: a.x + (b.x - a.x) * t + nx * side, z: a.z + (b.z - a.z) * t + nz * side, yaw: Math.atan2(nz, -nx) }
  }
  /** Lays a strip in one unbroken piece. rough: how far its edges wander (m). */
  lay(g: Grid, colour: Colour, width: number, y: number, side = 0, from = 0, to = this.length, rough = 0, rand: () => number = Math.random) {
    const ds = [from, ...this.d.filter(d => d > from + 0.2 && d < to - 0.2), to], edge = (s: number): XZ[] => { let w = 0; return ds.map(d => { w = w * 0.6 + (rand() - 0.5) * rough; const p = this.at(d, side + s * (width / 2 + w)); return [p.x, p.z] }) }
    const a = edge(-1), b = edge(1)
    for (let i = 0; i < ds.length - 1; i += 14) { // in short pieces, so what is out of sight isn't drawn
      const n = Math.min(ds.length, i + 15), [x, z] = a[i], near = (e: XZ[]) => e.slice(i, n).map(([u, v]): XZ => [u - x, v - z])
      g.at(x, z).band(colour, near(a), near(b), y)
    }
  }
}

export function dispose(o: Object3D) {
  o.traverse(c => { const m = c as Mesh; m.geometry?.dispose(); (m as InstancedMesh).isInstancedMesh && (m as InstancedMesh).dispose(); for (const x of [m.material ?? []].flat() as Material[]) { (x as MeshBasicMaterial).map?.dispose(); x.dispose() } })
}

const m4 = new Matrix4(), q = new Quaternion(), e3 = new Euler(), v3 = new Vector3(), s3 = new Vector3()

/** Saguaros, or pines in the snow. They topple when the truck hits them. */
class Cacti {
  readonly meshes: InstancedMesh[]
  private posts: Post[]
  private state: { kind: number; size: number; yaw: number; tilt: number; speed: number }[]
  constructor(posts: Post[], models: BufferGeometry[], material: Material, rand: () => number) {
    this.posts = posts
    this.state = posts.map(() => { const kind = Math.floor(rand() * models.length); return { kind, size: 0.8 + rand() * 0.55, yaw: rand() * 6.28, tilt: 0, speed: 0 } })
    this.meshes = models.map(g => { const m = new InstancedMesh(g, material, 60); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(DynamicDrawUsage); return m })
  }
  private put(i: number) {
    const p = this.posts[i], s = this.state[i], fall = new Quaternion().setFromAxisAngle(v3.set(p.dz, 0, -p.dx), s.tilt)
    const m = this.meshes[s.kind]
    if (m.count < 60) m.setMatrixAt(m.count++, m4.compose(v3.set(p.x, 0, p.z), fall.multiply(q.setFromEuler(e3.set(0, s.yaw, 0))), s3.setScalar(s.size)))
  }
  /** Draws only the ones near enough to be seen. */
  update(dt: number, focus: Point, reach: number) {
    for (const m of this.meshes) { m.count = 0; m.instanceMatrix.needsUpdate = true }
    this.posts.forEach((p, i) => {
      const s = this.state[i]
      if (p.down && s.tilt < 1.5) { s.speed += (3 + Math.sin(s.tilt) * 14) * dt; s.tilt = Math.min(1.5, s.tilt + s.speed * dt) }
      if (Math.abs(p.x - focus.x) < reach + 8 && Math.abs(p.z - focus.z) < reach + 8) this.put(i)
    })
  }
}
/** Traffic cones: they go over at a touch and slide off, so they are drawn one at a time, only near enough to be seen. */
class Cones {
  readonly mesh: InstancedMesh
  private posts: Post[]
  private state: { tilt: number; speed: number; slide: number }[]
  constructor(posts: Post[], material: Material) {
    this.posts = posts
    this.state = posts.map(() => ({ tilt: 0, speed: 0, slide: 0 }))
    const c = new Batch().box(0x2f3138, 0.74, 0.08, 0.74).cylinder(0xf07a22, 0.28, 0.4, { y: 0.08 }, 9, 0.2).cylinder(0xf6f1e4, 0.21, 0.24, { y: 0.44 }, 9, 0.15).cylinder(0xf07a22, 0.15, 0.3, { y: 0.66 }, 9, 0.06)
    this.mesh = new InstancedMesh(c.geometry(), material, Math.max(1, posts.length)); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  }
  update(dt: number, focus: Point, reach: number) {
    let n = 0
    this.posts.forEach((p, i) => {
      const t = this.state[i]
      if (p.down) { // over it goes, with one bounce, and a slide the way the truck was heading
        t.slide = Math.min(1, t.slide + dt * 1.6)
        if (t.tilt < 1.5 || t.speed < 0) {
          t.speed += (5 + 16 * Math.sin(Math.min(1.5, t.tilt))) * dt * 2.5; t.tilt += t.speed * dt
          if (t.tilt > 1.5) { t.tilt = 1.5; t.speed = t.speed > 2 ? -t.speed * 0.28 : 0 }
        }
      } else if (p.wobble) { t.speed += Math.min(3, p.wobble); p.wobble = 0 }
      else { t.speed += (-t.tilt * 260 - t.speed * 3.2) * dt; t.tilt += t.speed * dt }
      if (Math.abs(p.x - focus.x) > reach + 8 || Math.abs(p.z - focus.z) > reach + 8) return
      const far = t.slide * (2 - t.slide) * 3, y = Math.sin(Math.PI * t.slide) * 1.1 + (p.down ? 0.2 * t.slide : 0)
      const lean = new Quaternion().setFromAxisAngle(v3.set(p.dz, 0, -p.dx).normalize(), p.dx || p.dz ? t.tilt : 0)
      this.mesh.setMatrixAt(n++, m4.compose(v3.set(p.x + p.dx * far, y, p.z + p.dz * far), lean.multiply(q.setFromEuler(e3.set(0, t.slide * 5, 0))), s3.setScalar(1)))
    })
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true
  }
}
const saguaro = (green: Colour, arms: [turn: number, y: number, up: number][]) => {
  const b = new Batch(), column = (r: number, h: number, x: number, y: number, z: number) => {
    b.cylinder(green, r, h, { x, y, z }, 9, r * 0.92).blob(shade(green, 1.12), r * 0.93, { x, y: y + h, z })
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; b.box(shade(green, 0.72), 0.06, h, 0.06, { x: x + Math.cos(a) * r, y, z: z + Math.sin(a) * r }).box(shade(green, 0.78), r * 0.9, 0.05, 0.05, { x: x + Math.cos(a) * r * 0.45, y: y + h + r * 0.78, z: z + Math.sin(a) * r * 0.45, ry: -a, rz: -0.5 }) }
    for (let i = 0; i < 3; i++) b.blob(i ? 0xf6e7ee : 0xe8728f, 0.11, { x: x + Math.cos(i * 2.1) * r * 0.4, y: y + h + r * 0.86, z: z + Math.sin(i * 2.1) * r * 0.4 }, 0)
  }
  column(0.42, 3.6, 0, 0, 0)
  for (const [a, y, up] of arms) { const x = Math.cos(a), z = Math.sin(a); b.cylinder(shade(green, 0.9), 0.25, 1.05, { x: x * 0.25, y, z: z * 0.25, ry: -a, rz: -Math.PI / 2 }, 8); column(0.29, up, x * 1.2, y - 0.1, z * 1.2) }
  return b.geometry()
}
const pine = (green: Colour, h: number) => {
  const b = new Batch().cylinder(0x5a3b2a, 0.24, 1, {}, 6)
  for (let i = 0; i < 4; i++) { const r = (2 - i * 0.44) * h, y = (0.7 + i * 1.05) * h; b.cone(shade(green, 0.82 + i * 0.09), r, 1.9 * h, { y, ry: i * 0.5 }, 9).cone(0xeef3ff, r * 0.82, 1.5 * h, { y: y + 0.42 * h, ry: i * 0.5 }, 9) }
  return b.geometry()
}

/** Everything you see of a level that stands still, and a few things that don't. */
export class Scenery {
  readonly root = new Group()
  private lit: Object3D[] = []
  private glass = new MeshLambertMaterial({ vertexColors: true })
  private pools: MeshBasicMaterial[] = []
  private moving: Moving[] = []
  private cacti: Cacti
  private cones: Cones
  /** The colour of dust off the tracks. */
  readonly dust: number

  constructor(terrain: Terrain) {
    const { level } = terrain, { def } = level, theme = THEMES[def.mood], rand = seeded(def.seed * 7 + 1), solid = def.snow > 0 ? snowy : flat, z0 = level.start.z, paint = solid()
    const signs = new Group(), kit: Kit = { ground: new Grid(), solid: new Grid(), glass: new Grid(), lit: new Grid(), rand, pick: list => list[Math.floor(rand() * list.length)], signs: [signs], lamps: [] }
    this.dust = def.snow ? 0xf4f6fb : new Color(theme.sand).lerp(new Color(0xffffff), 0.15).getHex()

    const floor = new Mesh(new PlaneGeometry((WORLD.x + 200) * 2, (WORLD.z + 200) * 2).rotateX(-Math.PI / 2), sand(theme)); floor.receiveShadow = true
    this.root.add(floor, signs)
    this.water(level, kit, theme, terrain); this.rails(level.rail, kit, terrain)
    this.roads(level.tracks, kit, theme)
    town(kit, z0, level.road)

    // Buildings at the deliveries, landmarks, and whatever shuts the dead ends.
    const spot = (at: Point, ry: number, size = 1) => ({ kit, b: kit.solid.put(at, ry), g: kit.glass.put(at, ry), l: kit.lit.put(at, ry), f: kit.ground.put(at, ry), at, ry, strata: theme.strata, paint, moving: this.moving, root: this.root, size })
    for (const s of level.stops) {
      PLACES[s.place](spot(s.at, s.yaw))
      const g = kit.ground.at(s.x, s.z)
      for (let k = 0; k < 24; k += 2) { const a = k / 24 * Math.PI * 2, b = (k + 1.25) / 24 * Math.PI * 2, r = (t: number, d: number): XZ => [Math.cos(t) * d, Math.sin(t) * d]; g.poly(YELLOW, [r(a, BAY - 0.55), r(b, BAY - 0.55), r(b, BAY), r(a, BAY)], { y: 0.066 }) }
    }
    for (const s of level.signs) this.moving.push(signpost(s, this.root))
    for (const s of level.sites) MARKS[s.kind](spot(s, s.yaw, s.size))
    for (const { shut } of level.tracks) if (shut) {
      ENDS[shut.kind](spot(shut.at, shut.yaw))
    }
    this.poles(level.poles, kit)

    // Rock: boulders with rubble round them, and a wall of mesas all round the edge of the world.
    for (const r of level.rocks) {
      const b = kit.solid.at(r.x, r.z), c = theme.rock[r.seed % theme.rock.length], turn = r.seed % 6
      b.blob(shade(c, 0.86 + (r.seed % 40) / 160), r.r, { y: r.r * 0.05, sy: r.height / r.r * 0.8, sx: 1 + (r.seed % 7) / 24, ry: turn, rx: (r.seed % 5) / 9 }, 1)
      b.blob(shade(c, 1.06), r.r * 0.62, { x: Math.cos(turn) * r.r * 0.62, y: r.r * 0.1, z: Math.sin(turn) * r.r * 0.62, sy: 0.8, ry: turn * 2 }, 1)
      for (let i = 0; i < 4; i++) { const a = turn + i * 1.7, d = r.r * (1.15 + rand() * 0.5), s = 0.14 + rand() * 0.34; b.blob(shade(c, 0.8 + rand() * 0.35), s, { x: Math.cos(a) * d, y: s * 0.4, z: Math.sin(a) * d, sy: 0.75, ry: a }, 0) }
    }
    for (let i = 0; i < 62; i++) {
      const t = i / 62 * Math.PI * 2, r = 20 + rand() * 22, s = 1 / Math.max(Math.abs(Math.cos(t)) / (WORLD.x + r * 0.95), Math.abs(Math.sin(t)) / (WORLD.z + r * 0.95)), x = Math.cos(t) * s, z = Math.sin(t) * s
      if (x < TOWN.east && Math.abs(z - z0) < TOWN.reach + r) continue
      mesa(kit.solid.at(x, z), r, 14 + rand() * 18, rand, theme.strata)
    }

    this.clutter(terrain, kit, theme)
    const green = theme.cactus
    this.cacti = new Cacti(level.cacti, def.snow ? [pine(green, 1), pine(shade(green, 0.86), 1.3), pine(shade(green, 1.15), 0.7)] : [saguaro(green, [[0.3, 1.5, 1.2], [3.5, 1.1, 1.7]]), saguaro(shade(green, 0.92), [[1.8, 1.7, 0.9]]), saguaro(shade(green, 1.08), [[0, 1.2, 1.5], [2.2, 1.9, 0.8], [4.2, 1.5, 1.3]]), saguaro(shade(green, 0.98), [])], paint, rand)
    this.root.add(...this.cacti.meshes)
    this.cones = new Cones(level.cones, paint); this.root.add(this.cones.mesh)

    this.root.add(...kit.ground.meshes(flat(), false), ...kit.solid.meshes(paint), ...kit.glass.meshes(this.glass, false))
    this.lit = kit.lit.meshes(new MeshBasicMaterial({ vertexColors: true }), false); this.root.add(...this.lit)
    // Pools of light under the lamps at night.
    for (const l of kit.lamps) {
      const material = glow(64, 64, l.colour ?? 0xffa84a, (u, v) => 0.75 * Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2) ** 1.7), m = new Mesh(new PlaneGeometry(l.r * 2, l.r * 2).rotateX(-Math.PI / 2), material)
      m.position.set(l.x, 0.12, l.z); this.pools.push(material); this.lit.push(m); this.root.add(m)
    }
  }

  /** Tarmac with patches, streaks, cracks and drifts of sand; dirt with ruts and a stony crown. */
  private roads(tracks: Track[], { ground: g, rand }: Kit, t: Theme) {
    const soft = new Color(t.sand).lerp(new Color(t.dirt), 0.42), verge = new Color(t.dirt).lerp(new Color(t.sand), 0.25), dusty = new Color(t.tarmac).lerp(new Color(t.sand), 0.42)
    for (const k of tracks) {
      const p = new Path(k.pts), L = p.length
      if (k.kind === 'dirt') {
        p.lay(g, soft, k.width + 2.6, 0.02, 0, 0, L, 0.75, rand); p.lay(g, t.dirt, k.width, 0.024, 0, 0, L, 0.4, rand)
        for (const s of [-1.28, 1.28]) for (let d = 0; d < L;) { const l = 7 + rand() * 16; p.lay(g, shade(t.rut, 0.94 + rand() * 0.14), 0.62 + rand() * 0.24, 0.028, s, d, Math.min(L, d + l), 0.16, rand); d += l + (rand() < 0.3 ? rand() * 2.5 : 0) }
        for (let d = 2; d < L; d += 3 + rand() * 6) p.lay(g, shade(t.dirt, 1.1 + rand() * 0.1), 0.5 + rand() * 0.6, 0.027, (rand() - 0.5) * 0.6, d, Math.min(L, d + 1.5 + rand() * 4), 0.35, rand)
        for (let d = 1; d < L; d += 1.1) { const q = p.at(d, (rand() < 0.5 ? -1 : 1) * (k.width / 2 - 0.4 + rand() * 1.5)), s = 0.1 + rand() * 0.2; g.at(q.x, q.z).blob(shade(t.rock[0], 0.8 + rand() * 0.4), s, { y: 0.05, sy: 0.6, ry: rand() * 6 }, 0) }
        if (k.role !== 'spur' || !k.shut) continue
        // Tyre marks that swing round and head back: a clue, if you look for it.
        for (const s of [-1.1, 1.1]) for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI, c = p.at(Math.max(0, L - 34)); g.at(c.x, c.z).quad(shade(t.rut, 0.7), 0.34, 1.1, Math.cos(a) * (2.2 + s * 0.6), Math.sin(a) * (2.2 + s * 0.6), 0.031, -a) }
        continue
      }
      p.lay(g, soft, k.width + 5, 0.008, 0, 0, L, 0.9, rand); p.lay(g, verge, k.width + 2, 0.012, 0, 0, L, 0.45, rand)
      const gate = TOWN.east - k.pts[0].x // inside the yard there is only concrete
      p.lay(g, t.tarmac, k.width, 0.04, 0, gate, L, 0.16, rand)
      for (let d = gate; d < L - 8; d += 2.5 + rand() * 5) p.lay(g, shade(t.tarmac, 0.82 + rand() * 0.34), 0.6 + rand() * 2.2, 0.0425 + rand() * 0.002, (rand() - 0.5) * 5.4, d, d + 1.5 + rand() * 6) // repairs
      for (const s of [-2.9, -1.2, 1.2, 2.9]) for (let d = gate + rand() * 9; d < L - 14; d += 9 + rand() * 18) p.lay(g, shade(t.tarmac, 0.78), 0.32, 0.0452, s + (rand() - 0.5) * 0.3, d, d + 4 + rand() * 9) // worn by tyres
      for (let d = gate; d < L - 5; d += 6 + rand() * 9) { // cracks
        let s = (rand() - 0.5) * 5, at = p.at(d, s)
        for (let i = 0; i < 5; i++) { s += (rand() - 0.5) * 1.6; const to = p.at(d += 0.5 + rand() * 0.8, s), l = Math.hypot(to.x - at.x, to.z - at.z); g.at(at.x, at.z).quad(shade(t.tarmac, 0.6), 0.07, l, (to.x - at.x) / 2, (to.z - at.z) / 2, 0.0462, Math.atan2(to.x - at.x, to.z - at.z)); at = to }
      }
      for (const s of [-1, 1]) for (let d = gate + 2; d < L;) { const l = 8 + rand() * 26; p.lay(g, shade(t.line, 0.86 + rand() * 0.14), 0.2, 0.05, s * (k.width / 2 - 0.5), d, Math.min(L, d + l)); d += l + rand() * 1.4 }
      for (let d = gate + 4; d < L - 4; d += 8) p.lay(g, shade(t.line, 0.88 + rand() * 0.12), 0.2, 0.05, 0, d, d + 3.2)
      for (let d = 4; d < L - 4; d += 4 + rand() * 10) { // sand blown over the edges
        const s = rand() < 0.5 ? -1 : 1, q = p.at(d, s * (k.width / 2 + 0.3)), l = 1.4 + rand() * 3.4, w = 0.5 + rand() * 1.1
        if (q.x > TOWN.east + 4) g.at(q.x, q.z).poly(shade(t.sand, 0.95 + rand() * 0.07), blot(1, 12, rand, 0.22).map(([u, v]): XZ => [u * w, v * l]), { y: 0.054 + rand() * 0.003, ry: q.yaw })
      }
      // A turning circle where the road runs out.
      const e = p.at(L), end = g.at(e.x, e.z)
      end.poly(verge, blot(9.4, 22, rand, 0.12), { y: 0.0122 }).disc(t.tarmac, 8, 0, 0, 0.0402, 24)
      for (let i = 0; i < 6; i++) end.quad(shade(t.tarmac, 0.84 + rand() * 0.3), 1 + rand() * 3, 0.8 + rand() * 2, (rand() - 0.5) * 8, (rand() - 0.5) * 8, 0.0426 + i * 0.0004, rand() * 3)
    }
    // Dust and tyre marks where the dirt meets the tarmac, at one turning in three.
    const road = tracks[0].pts; let turning = 0
    for (const k of tracks) if (k.kind === 'dirt') for (const [a, b] of [[k.pts[0], k.pts[2]], [k.pts[k.pts.length - 1], k.pts[k.pts.length - 3]]]) {
      if (closest(road, a.x, a.z).d > 1 || turning++ % 3) continue
      const ry = Math.atan2(b.x - a.x, b.z - a.z), x = Math.sin(ry), z = Math.cos(ry), f = g.at(a.x, a.z)
      f.poly(dusty, blot(1, 18, rand, 0.2).map(([u, v]): XZ => [u * 4.6, v * 3]), { x: x * 2.6, y: 0.0472, z: z * 2.6, ry }).poly(verge, blot(1, 18, rand, 0.18).map(([u, v]): XZ => [u * 3.9, v * 2.1]), { x: x * 4.1, y: 0.0535, z: z * 4.1, ry })
      for (const s of [-1.28, 1.28]) f.quad(shade(t.rut, 0.9), 0.55, 6, x * 3.4 + z * s, z * 3.4 - x * s, 0.0545, ry)
    }
    // Where the road crosses itself, one set of lines gives way to the other.
    const fine = tracks[0].pts
    for (let i = 0; i < fine.length; i++) for (let j = i + 12; j < fine.length; j++) if (Math.hypot(fine[i].x - fine[j].x, fine[i].z - fine[j].z) < 1.6) { const c = fine[i], n = fine[i + 1], ry = Math.atan2(n.x - c.x, n.z - c.z); g.at(c.x, c.z).quad(shade(t.tarmac, 1.02), 9.4, 9.4, 0, 0, 0.0505, ry); for (const a of [0, 1, 2, 3]) { const w = ry + a * Math.PI / 2; g.at(c.x, c.z).quad(t.line, 3.4, 0.4, Math.sin(w) * 5.6 + Math.cos(w) * 2, Math.cos(w) * 5.6 - Math.sin(w) * 2, 0.0512, w) } }
  }

  /** A shallow river, its banks, and stone bridges over it. */
  private water({ river, parapets }: Level, { ground: g, solid, rand }: Kit, t: Theme, terrain: Terrain) {
    if (!river.length) return
    const p = new Path(river), L = p.length
    p.lay(g, shade(t.sand, 0.82), 22, 0.002, 0, 0, L, 2.4, rand); p.lay(g, shade(0x9a9a5a, 0.95), 18, 0.003, 0, 0, L, 2.6, rand); p.lay(g, shade(t.sand, 1.12), 15, 0.004, 0, 0, L, 1.4, rand)
    // The water covers dirt tracks, which ford it, and the sandy verges of the road, but not the road.
    p.lay(g, 0x5fa9ae, 11.5, 0.031, 0, 0, L, 0.8, rand); p.lay(g, 0x3f8e9c, 8, 0.032, 0, 0, L, 1.2, rand); p.lay(g, 0x2f7788, 4, 0.033, 0.6, 0, L, 1.6, rand)
    // Glints on the water. Each grows, drifts a few metres downstream and fades, over and over.
    const glints = Array.from({ length: Math.floor(L / 0.8) }, (_, i) => ({ ...p.at(i * 0.8, (rand() - 0.5) * 9.6), wide: 0.1 + rand() * 0.09, long: 1 + rand() * 2.6, pace: 0.22 + rand() * 0.16, from: rand() }))
    const lines = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshLambertMaterial(), glints.length), across = new Vector3(0, 1, 0)
    lines.frustumCulled = false; lines.receiveShadow = true; lines.instanceMatrix.setUsage(DynamicDrawUsage)
    glints.forEach((_, i) => lines.setColorAt(i, new Color(rand() < 0.4 ? 0xe4f6f4 : 0x9fd6d8)))
    const flow: Moving = (time, focus, reach) => glints.forEach((l, i) => {
      if (Math.abs(l.x - focus.x) > reach + 12 || Math.abs(l.z - focus.z) > reach + 12) return
      const t = (time * l.pace + l.from) % 1, on = (t - 0.5) * 11
      lines.setMatrixAt(i, m4.compose(v3.set(l.x + Math.sin(l.yaw) * on, 0.034, l.z + Math.cos(l.yaw) * on), q.setFromAxisAngle(across, l.yaw), s3.set(l.wide, 1, l.long * Math.sin(Math.PI * t)))); lines.instanceMatrix.needsUpdate = true
    })
    flow(0, river[0], Infinity); this.moving.push(flow); this.root.add(lines)
    for (let d = 0; d < L; d += 1.3) { const q = p.at(d, (rand() < 0.5 ? -1 : 1) * (5 + rand() * 3.4)), s = 0.2 + rand() ** 2 * 0.8, b = solid.at(q.x, q.z); if (terrain.nearest(q.x, q.z).d < 1.6) continue; rand() < 0.45 ? b.blob(shade(t.rock[1], 0.8 + rand() * 0.4), s, { y: s * 0.3, sy: 0.7, ry: rand() * 6 }, 0) : reeds(b, shade(0x7f9a4c, 0.8 + rand() * 0.4), rand) }
    const stone = new Color(t.rock[1]).lerp(new Color(0xd9cdb8), 0.55)
    for (const w of parapets) {
      const l = Math.hypot(w.x1 - w.x0, w.z1 - w.z0) + 0.3, b = solid.put({ x: (w.x0 + w.x1) / 2, z: (w.z0 + w.z1) / 2 }, Math.atan2(w.x1 - w.x0, w.z1 - w.z0))
      b.box(shade(stone, 0.72), 1.5, 0.036, l).box(shade(stone, 0.84), 0.6, 0.75, l).box(shade(stone, 1.06), 0.8, 0.16, l, { y: 0.75 }).box(shade(stone, 0.95), 1.1, 1.15, 1.1, { z: l / 2 }).box(shade(stone, 1.12), 1.3, 0.16, 1.3, { y: 1.15, z: l / 2 })
    }
  }
  /** Sleepers and rails on a bed of stones. */
  private rails(rail: Point[], { ground: g, solid, rand }: Kit, terrain: Terrain) {
    if (!rail.length) return
    const p = new Path(rail), L = p.length
    p.lay(g, 0x8f8478, 5, 0.013, 0, 0, L, 0.7, rand); p.lay(g, 0x7a7068, 3.6, 0.014, 0, 0, L, 0.5, rand)
    for (let d = 0.5; d < L; d += 1) { const q = p.at(d), on = terrain.kindAt(q.x, q.z) !== 'sand'; solid.at(q.x, q.z).box(shade(on ? 0x8a6f55 : 0x6b4f3a, 0.8 + rand() * 0.35), 2.7, on ? 0.02 : 0.1, on ? 0.9 : 0.42, { y: on ? 0.05 : 0, ry: q.yaw }) }
    for (const s of [-0.78, 0.78]) { p.lay(g, 0x5d5a5c, 0.26, 0.108, s); p.lay(g, 0xc9ced2, 0.1, 0.112, s) }
  }
  private poles(poles: Point[], { solid }: Kit) {
    poles.forEach((p, i) => {
      const n = poles[i + 1] ?? poles[i - 1], ry = Math.atan2(n.x - p.x, n.z - p.z), b = solid.put(p, ry)
      b.cylinder(0x6b4f3a, 0.2, 7.4, {}, 7, 0.14).box(0x5b4230, 2.6, 0.18, 0.2, { y: 6.7 }).box(0x5b4230, 1.8, 0.16, 0.18, { y: 5.9 })
      for (const x of [-1.15, -0.5, 0.5, 1.15]) b.cylinder(0xb8d4cf, 0.1, 0.24, { x, y: 6.88 }, 6)
      const q = poles[i + 1], l = q ? Math.hypot(q.x - p.x, q.z - p.z) : 99
      if (l < 50) for (const x of [-1.15, 1.15]) for (const [a, c] of [[0, 1], [1, 2], [2, 3]]) { const sag = (k: number) => 7 - (k ? k === 3 ? 0 : 0.8 : 0), za = l * a / 3, zc = l * c / 3, ya = sag(a), yc = sag(c); b.box(0x2f2a28, 0.035, 0.035, Math.hypot(zc - za, yc - ya), { x, y: (ya + yc) / 2, z: (za + zc) / 2, rx: -Math.atan2(yc - ya, zc - za) }) }
    })
  }

  /** The small stuff: thickest beside the tracks, where you will see it. */
  private clutter(terrain: Terrain, { solid, ground: g, rand, pick }: Kit, t: Theme) {
    const { level } = terrain, { def } = level, z0 = level.start.z, snow = def.snow > 0, dry = [0xc9ad6a, 0xb59a55, 0xd8c07c], wide = level.sites.filter(s => ['pond', 'playa', 'oasis', 'saucer'].includes(s.kind))
    for (let i = 0; i < 9000; i++) {
      const x = (rand() - 0.5) * 2 * (WORLD.x + 10), z = (rand() - 0.5) * 2 * (WORLD.z + 10), near = terrain.nearest(x, z).d
      if (near < 0.9 || rand() > (near < 40 ? 1 : 0.42) || x < TOWN.east + 1 && Math.abs(z - z0) < TOWN.reach + 1) continue
      if (level.river.length && closest(level.river, x, z).d < 9 || level.rail.length && closest(level.rail, x, z).d < 3 || wide.some(s => Math.hypot(s.x - x, s.z - z) < s.size * 1.1) || level.signs.some(s => Math.hypot(s.x - x, s.z - z) < 3.6) || level.stops.some(s => Math.hypot(s.x - x, s.z - z) < BAY + 1.6 || Math.hypot(s.at.x - x, s.at.z - z) < 14)) continue
      if (terrain.wallsNear(x, z).some(w => closest([{ x: w.x0, z: w.z0 }, { x: w.x1, z: w.z1 }], x, z).d < w.r + 0.8)) continue
      const b = solid.at(x, z), k = rand(), ry = rand() * 6.28, long = 1 + rand() * 2.2
      if (snow) {
        if (k < 0.3) for (let j = 0; j < 4; j++) b.blob(j < 2 ? 0xf4f8ff : shade(pick(t.bush), 0.9), 0.3 + rand() * 0.45, { x: (rand() - 0.5) * 1.2, y: 0.12 + (j < 2 ? 0.25 : 0), z: (rand() - 0.5) * 1.2, sy: 0.7, ry }, 0)
        else if (k < 0.42) dead(b, 0x6b5546, rand)
        else if (k < 0.62) g.at(x, z).poly(shade(0xffffff, 0.94 + rand() * 0.06), blot(1, 12, rand, 0.25).map(([u, v]): XZ => [u * long, v * 0.9]), { y: 0.006, ry })
        else if (k < 0.8) for (let j = 0; j < 3; j++) { const s = 0.15 + rand() * 0.4; b.blob(shade(pick(t.rock), 0.9 + rand() * 0.2), s, { x: (rand() - 0.5) * 1.8, y: s * 0.4, z: (rand() - 0.5) * 1.8, sy: 0.7, ry }, 0) }
        else if (k < 0.9) reeds(b, shade(0xb8a06a, 0.9 + rand() * 0.3), rand)
        else for (let j = 0; j < 7; j++) g.at(x, z).quad(0xb4c0da, 0.14, 0.26, j * 0.5 * Math.sin(ry) + (j % 2 ? 0.14 : 0), j * 0.5 * Math.cos(ry), 0.007, ry) // footprints
        continue
      }
      if (k < 0.2) { // a bush
        const c = pick(t.bush), r = 0.35 + rand() * 0.55
        g.at(x, z).poly(shade(t.hollow, 0.92), blot(r * 1.9, 8, rand, 0.3), { y: 0.0055 })
        for (let j = 0; j < 6; j++) { const a = j * 1.05 + ry, d = j ? r * 0.75 : 0; b.blob(shade(c, 0.78 + rand() * 0.42), r * (j ? 0.55 : 0.8), { x: Math.cos(a) * d, y: r * (j ? 0.35 : 0.6), z: Math.sin(a) * d, sy: 0.8, ry: a, rx: rand() }, 0) }
      } else if (k < 0.38) reeds(b, shade(rand() < 0.7 ? pick(dry) : pick(t.bush), 0.85 + rand() * 0.3), rand)
      else if (k < 0.5) for (let j = 0; j < 5; j++) { const s = 0.1 + rand() ** 2 * 0.55; b.blob(shade(pick(t.rock), 0.82 + rand() * 0.36), s, { x: (rand() - 0.5) * 2.4, y: s * 0.35, z: (rand() - 0.5) * 2.4, sy: 0.7, ry: rand() * 6 }, 0) }
      else if (k < 0.58) { // agave: a star of spikes
        const c = shade(rand() < 0.5 ? 0x7fa07a : t.cactus, 0.9 + rand() * 0.25), n = 11, r = 0.7 + rand() * 0.6
        for (let j = 0; j < n; j++) { const a = j / n * 6.28 + ry, up = j % 2 ? 0.55 : 0.25; b.cone(shade(c, j % 2 ? 1.12 : 0.86), 0.17 * r, r * 1.35, { x: Math.sin(a) * 0.12, y: 0.08, z: Math.cos(a) * 0.12, ry: a, rx: Math.PI / 2 - up }, 4) }
        if (rand() < 0.25) b.cylinder(0x8a9a5a, 0.06, 2.6, { y: 0.2 }, 5).blob(0xe8c25a, 0.24, { y: 2.8, sy: 1.8 }, 0)
      } else if (k < 0.66) { // prickly pear
        const c = shade(t.cactus, 1.02 + rand() * 0.2)
        for (let j = 0; j < 7; j++) { const a = ry + j * 0.9, d = j < 2 ? 0.2 : 0.42 + rand() * 0.3, y = j < 3 ? 0.3 : 0.75; b.blob(shade(c, 0.82 + rand() * 0.32), 0.36, { x: Math.cos(a) * d, y, z: Math.sin(a) * d, sx: 0.45, ry: a, rz: 0.5 }, 0); if (j % 2) b.blob(0xd8436a, 0.09, { x: Math.cos(a) * (d + 0.12), y: y + 0.34, z: Math.sin(a) * (d + 0.12) }, 0) }
      } else if (k < 0.73) { const s = 0.32 + rand() * 0.3; for (const [u, v, m] of [[0, 0, 1], [s * 1.7, s * 0.4, 0.75], [-s * 0.5, s * 1.6, 0.6]]) { b.blob(shade(t.cactus, 0.95), s * m, { x: u, y: s * m * 0.7, z: v }, 1).blob(0xf2c14e, s * m * 0.3, { x: u, y: s * m * 1.6, z: v, sy: 0.5 }, 0); for (let j = 0; j < 6; j++) b.box(shade(t.cactus, 1.35), 0.04, 0.04, s * m * 1.3, { x: u + Math.sin(j * 1.05) * s * m * 0.55, y: s * m * 1.42, z: v + Math.cos(j * 1.05) * s * m * 0.55, ry: j * 1.05, rx: 0.6 }) } } // barrel cactus
      else if (k < 0.78) dead(b, shade(0x8a7058, 0.85 + rand() * 0.3), rand)
      else if (k < 0.8) { b.blob(0xf0e6cf, 0.26, { y: 0.16, sz: 1.4, ry }, 0); for (const s of [-1, 1]) b.cone(0xe2d6bb, 0.08, 0.7, { x: s * 0.2 * Math.cos(ry), y: 0.24, z: -s * 0.2 * Math.sin(ry), ry, rz: -s * 1.2 }, 5); b.box(0xf0e6cf, 0.2, 0.12, 0.4, { x: Math.sin(ry) * 0.4, y: 0.06, z: Math.cos(ry) * 0.4, ry }) } // skull
      else if (k < 0.9) g.at(x, z).poly(rand() < 0.5 ? shade(t.hollow, 0.93 + rand() * 0.1) : shade(t.crest, 0.94 + rand() * 0.06), blot(1, 12, rand, 0.25).map(([u, v]): XZ => [u * long, v * 0.9]), { y: 0.003 + rand() * 0.002, ry })
      else { const c = pick([0xf2c14e, 0xe8728f, 0xf4ead6, 0xb884d0]), f = g.at(x, z); for (let j = 0; j < 7; j++) { const u = (rand() - 0.5) * 2, v = (rand() - 0.5) * 2; f.disc(shade(0x8f9a50, 0.9), 0.2, u, v, 0.006, 5).disc(c, 0.12, u, v, 0.009, 5) } } // flowers
    }
  }

  /** glow: 0 by day, 1 at night. */
  mood(night: number) {
    for (const m of this.lit) m.visible = true
    this.pools.forEach(p => { p.opacity = night ** 2; p.visible = night > 0 })
    this.glass.color.set(night ? 0x6b5a48 : 0xffffff); this.glass.emissive.set(0xffb04a).multiplyScalar(night)
  }
  update(dt: number, time: number, focus: Point, reach: number) { for (const f of this.moving) f(time, focus, reach); this.cacti.update(dt, focus, reach); this.cones.update(dt, focus, reach) }
}

/** A tuft of stiff grass. */
function reeds(b: Batch, c: Colour, rand: () => number) { const n = 7 + Math.floor(rand() * 5), h = 0.5 + rand() * 0.5; for (let j = 0; j < n; j++) { const a = j / n * 6.28 + rand(); b.cone(shade(c, 0.8 + rand() * 0.4), 0.075, h, { x: Math.sin(a) * 0.1, z: Math.cos(a) * 0.1, ry: a, rx: 0.5 + rand() * 0.55 }, 3) } }
/** A bush that has lost its leaves. */
function dead(b: Batch, c: Colour, rand: () => number) { for (let j = 0; j < 6; j++) { const a = j * 1.05 + rand() * 0.6, l = 0.9 + rand() * 0.9, t = 0.6 + rand() * 0.6; b.cylinder(c, 0.07, l, { ry: a, rx: t }, 4, 0.03); b.cylinder(shade(c, 1.12), 0.045, l * 0.6, { x: Math.sin(a) * Math.sin(t) * l * 0.6, y: Math.cos(t) * l * 0.6, z: Math.cos(a) * Math.sin(t) * l * 0.6, ry: a + 0.8, rx: t + 0.2 }, 4, 0.02) } }
