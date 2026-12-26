import { Group, Mesh, Vector3 } from 'three'
import type { Material } from 'three'
import type { End, Mark, Place } from './Levels'
import { Batch, flat, shade } from './Shapes'
import type { Colour } from './Shapes'
import { place as turned } from './Terrain'
import type { Point, Sign } from './Terrain'
import { car, flatRoof, onRoof, words, YELLOW } from './Town'
import type { Kit } from './Town'

const RED = 0xdf3b30, CREAM = 0xf3ead6, WOOD = 0x8a6547, DARKWOOD = 0x5f4531, STEEL = 0x8f949c, DARK = 0x26272d, RUST = 0x9a5633, CLAY = 0xcf9a68, STRAW = 0xe0bd62, CANVAS = 0xe6d8b4
/** Rock, from the bottom of a cliff to the top. */
export type Strata = readonly Colour[]
/** Things that move: called every frame with the time in seconds, and what the camera is looking at. */
export type Moving = (time: number, focus: Point, reach: number) => void
interface Spot { kit: Kit; b: Batch; g: Batch; l: Batch; /** Paint on the ground. */ f: Batch; at: Point; ry: number; strata: Strata; paint: Material; moving: Moving[]; root: Group; size: number }
type Draw = (s: Spot) => void

/** Lettering on a roof or the ground at a local (x, z), turned whichever way round can be read from the south. */
const sign = ({ kit, at, ry }: Spot, text: string, colour: string, width: number, x: number, z: number, y: number, turn = 0) => { const p = turned(at, ry, x, z), a = ry + turn; words(kit, text, colour, width, p.x, p.z, Math.cos(a) < -0.01 ? a + Math.PI : a, y) }
const light = ({ kit, at, ry }: Spot, x: number, z: number, r = 7, colour?: number) => { const p = turned(at, ry, x, z); kit.lamps.push({ ...p, r, colour }) }
/** A loose ring of corners, for rocks, pools and patches. */
export const blot = (r: number, n: number, rand: () => number, rough = 0.25): [number, number][] => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, d = r * (1 - rough / 2 + rand() * rough); return [Math.cos(a) * d, Math.sin(a) * d] })

/** A flat-topped hill in bands of colour, stepping in towards the top, with fallen rock round its feet. */
export function mesa(b: Batch, r: number, h: number, rand: () => number, strata: Strata, x = 0, z = 0) {
  const n = Math.max(9, Math.round(r * 0.55)), shape = blot(1, n, rand, 0.26), layers = 6
  let y = -0.2, k = 1
  for (let i = 0; i < layers; i++) {
    const t = h * (i === 0 ? 0.16 : (0.7 + rand() * 0.6) / layers), slope = i % 2 ? 0.985 : 0.95, colour = shade(strata[i % strata.length], 0.92 + rand() * 0.14)
    const ring = shape.map(([u, v], j): [number, number] => { const w = r * k * (1 + Math.sin(j * 2.4 + i * 1.7) * 0.025); return [u * w, v * w] })
    b.prism(colour, ring, t, { x, y, z }, slope, shade(strata[(i + 1) % strata.length], 1.04))
    y += t; k *= slope * (i % 2 ? 0.9 : 0.965)
  }
  const top = shade(strata[layers % strata.length], 1.08)
  for (let i = 0; i < Math.ceil(r / 3); i++) { const a = rand() * 6.3, d = r * k * 0.75 * Math.sqrt(rand()); b.poly(shade(top, 0.86 + rand() * 0.22), blot(r * (0.06 + rand() * 0.13), 7, rand, 0.5), { x: x + Math.cos(a) * d, y: y + 0.03 + i * 0.004, z: z + Math.sin(a) * d }) }
  for (let i = 0; i < Math.ceil(r / 4); i++) { const a = rand() * 6.3, d = r * k * 0.7 * Math.sqrt(rand()); b.blob(rand() < 0.5 ? 0x7f8a4a : shade(strata[0], 1.05), 0.4 + rand() * 0.6, { x: x + Math.cos(a) * d, y: y + 0.1, z: z + Math.sin(a) * d, sy: 0.7, ry: rand() * 6 }, 0) }
  for (let i = 0; i < r * 1.1; i++) { const a = rand() * 6.3, d = r * (0.97 + rand() * 0.16), s = 0.4 + rand() ** 2 * 1.9; b.blob(shade(strata[Math.floor(rand() * 2)], 0.8 + rand() * 0.3), s, { x: x + Math.cos(a) * d, y: s * 0.2, z: z + Math.sin(a) * d, sy: 0.75, ry: rand() * 6, rx: rand() }, 0) }
}

/** A pitched-roof building with its ridge along x, courses on the roof, and a chimney. */
function house({ b, g, kit: { rand } }: Spot, w: number, d: number, h: number, rise: number, wall: Colour, roof: Colour, x = 0, z = 0, { chimney = true, courses = 5, logs = false } = {}) {
  b.box(wall, w, h, d, { x, z })
  if (logs) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box(shade(wall, i % 2 ? 0.8 : 1.12), w + 0.5, h / 5 - 0.06, 0.16, { x, y: i * h / 5, z: z + s * (d / 2 + 0.05) })
  b.gable(roof, wall, w + 1, rise, d + 1.4, { x, y: h, z })
  for (const s of [-1, 1]) {
    for (let i = 1; i <= courses; i++) onRoof(b, shade(roof, 0.8), w + 1, 0.08, x, i / (courses + 0.6), s, h, rise, d + 1.4, 0.04, z)
    for (let i = 0; i < 7; i++) onRoof(b, shade(roof, 0.84 + rand() * 0.34), 0.7 + rand() * 1.4, 0.5, x + (rand() - 0.5) * (w - 1), 0.15 + rand() * 0.7, s, h, rise, d + 1.4, 0.05, z) // odd tiles
    for (let u = -w / 2 + 1.4; u < w / 2 - 0.6; u += 2.9) g.box(0x54707f, 1.1, 1.1, 0.12, { x: x + u, y: 1.1, z: z + s * (d / 2 + 0.03) })
  }
  b.box(shade(roof, 0.68), w + 1.1, 0.16, 0.34, { x, y: h + rise - 0.05, z })
  if (chimney) b.box(0x9b7b66, 0.95, rise + 0.9, 0.95, { x: x + w * 0.3, y: h, z: z - d * 0.16 }).box(0x7b5f4e, 1.2, 0.18, 1.2, { x: x + w * 0.3, y: h + rise + 0.9, z: z - d * 0.16 }).box(DARK, 0.5, 0.05, 0.5, { x: x + w * 0.3, y: h + rise + 1.08, z: z - d * 0.16 })
}
/** A lean-to roof on posts along the front of a building. */
function porch({ b }: Spot, w: number, z: number, colour: Colour, x = 0) {
  b.box(WOOD, w, 0.22, 2.2, { x, z: z + 1 })
  for (let i = 0; i < w; i += 0.7) b.box(shade(WOOD, 0.8), 0.05, 0.23, 2.2, { x: x - w / 2 + i, z: z + 1 })
  b.box(colour, w + 0.4, 0.1, 2.5, { x, y: 2.5, z: z + 1.05, rx: 0.2 })
  for (let i = 0; i < w / 0.8; i++) b.box(shade(colour, 0.82), 0.06, 0.13, 2.5, { x: x - w / 2 + i * 0.8, y: 2.51, z: z + 1.05, rx: 0.2 })
  for (const u of [-w / 2 + 0.2, 0, w / 2 - 0.2]) b.box(DARKWOOD, 0.16, 2.3, 0.16, { x: x + u, z: z + 2 })
}
const barrel = (b: Batch, x: number, z: number, colour: Colour = WOOD, y = 0) => b.cylinder(colour, 0.42, 1, { x, y, z }, 9).cylinder(shade(colour, 0.7), 0.45, 0.1, { x, y: y + 0.7, z }, 9).cylinder(shade(colour, 1.2), 0.34, 0.03, { x, y: y + 1, z }, 9)
const crate = (b: Batch, x: number, z: number, s = 0.9, ry = 0.2, y = 0) => b.box(0xb98a57, s, s * 0.8, s, { x, y, z, ry }).box(0x8d6238, s * 1.03, 0.08, s * 0.16, { x, y: y + s * 0.77, z, ry }).box(0x8d6238, s * 0.16, 0.08, s * 1.03, { x, y: y + s * 0.77, z, ry })
const fence = (b: Batch, x0: number, z0: number, x1: number, z1: number, colour: Colour = WOOD) => {
  const l = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0), n = Math.round(l / 2.2)
  for (let i = 0; i <= n; i++) b.box(shade(colour, 0.8), 0.2, 1.15, 0.2, { x: x0 + (x1 - x0) * i / n, z: z0 + (z1 - z0) * i / n })
  for (const y of [0.45, 0.85]) b.box(colour, l, 0.12, 0.08, { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, ry })
}
const bale = (b: Batch, x: number, z: number, ry = 0) => b.cylinder(STRAW, 0.75, 1.3, { x: x - Math.cos(ry) * 0.65, y: 0.75, z: z + Math.sin(ry) * 0.65, ry, rz: -Math.PI / 2 }, 10).cylinder(shade(STRAW, 0.8), 0.77, 0.12, { x: x - Math.cos(ry) * 0.06, y: 0.75, z: z + Math.sin(ry) * 0.06, ry, rz: -Math.PI / 2 }, 10)
/** Corrugated iron: strips of slightly different rust. */
function tin({ b, kit: { rand, pick } }: Spot, w: number, d: number, h: number, rise: number, wall: Colour, x = 0, z = 0) {
  b.box(wall, w, h, d, { x, z })
  for (let u = -w / 2; u < w / 2; u += 0.8) b.box(shade(wall, 0.8), 0.07, h, d + 0.08, { x: x + u, z })
  b.gable(0x8b8076, shade(wall, 0.9), w + 0.8, rise, d + 1.2, { x, y: h, z })
  for (const s of [-1, 1]) for (let u = -w / 2; u < w / 2; u += 1) onRoof(b, shade(pick([0x9a8f84, 0x8b8076, RUST, 0xa8745a, 0x7d7872]), 0.9 + rand() * 0.2), 0.94, (d / 2 + 0.6) * 1.05, x + u + 0.5, 0.5, s, h, rise, d + 1.2, 0.05, z)
}

export const PLACES: Record<Place, Draw> = {
  ranch(s) {
    const { b, f, kit } = s
    house(s, 14, 7, 3.2, 2.5, 0xe4d3b0, 0xa24a38, 0, -2); porch(s, 14, 1.5, 0x8a3c2c)
    tin(s, 4.6, 4.6, 2.6, 1.2, 0xb0563f, -12, -1)
    fence(b, -17, 5, -6, 5); fence(b, 9, 3, 17, 3); fence(b, 17, 3, 17, -8); fence(b, -17, 5, -17, -8); fence(b, -17, -8, 17, -8)
    f.poly(0x9aa055, blot(4, 9, kit.rand, 0.3), { x: 12.4, y: 0.035, z: -3 })
    for (const [x, z] of [[11, -4], [14, -2], [12.4, -6]]) { b.box(kit.pick([0xf0e8d8, 0x6b4632, 0x3b3330]), 0.9, 0.8, 1.7, { x, y: 0.6, z, ry: x }).box(0xf0e8d8, 0.92, 0.3, 0.6, { x, y: 1.12, z, ry: x }).box(0x6b4632, 0.5, 0.5, 0.6, { x: x + Math.sin(x) * 1.1, y: 1, z: z + Math.cos(x) * 1.1, ry: x }) } // cattle
    b.box(0x8f949c, 2.4, 0.5, 0.9, { x: -7.5, z: 3.4 }).box(0x7fc0cc, 2.1, 0.04, 0.6, { x: -7.5, y: 0.47, z: 3.4 }) // trough
    light(s, 0, 3)
  },
  fuel(s) {
    const { b, g, l, f, kit } = s
    f.quad(0x8d8a86, 25, 15, 0, 0.5, 0.034); for (let i = 0; i < 9; i++) f.quad(shade(0x747170, 0.8 + kit.rand() * 0.3), 1 + kit.rand() * 2.5, 0.8 + kit.rand() * 2, (kit.rand() - 0.5) * 21, (kit.rand() - 0.5) * 11, 0.037)
    b.box(CREAM, 11, 3.6, 6, { z: -4 }); flatRoof(b, g, kit, 11, 6, 3.6, CREAM, 0, -4, 0x7b766f)
    g.box(0x7fa9b4, 8, 1.8, 0.1, { y: 0.7, z: -0.98 }); b.box(RED, 11.1, 0.5, 0.2, { y: 3, z: -0.96 })
    b.box(CREAM, 13, 0.45, 6.6, { y: 4.7, z: 2.8 }).box(RED, 13.2, 0.3, 0.5, { y: 4.95, z: 5.9 }).box(RED, 13.2, 0.3, 0.5, { y: 4.95, z: -0.3 }).box(RED, 0.5, 0.3, 6.7, { x: 6.4, y: 4.95, z: 2.8 }).box(RED, 0.5, 0.3, 6.7, { x: -6.4, y: 4.95, z: 2.8 })
    for (const x of [-4, 4]) { b.box(STEEL, 0.3, 4.7, 0.3, { x, z: 3 }).box(0xc4bbae, 1.3, 0.2, 3.2, { x, z: 3 }); for (const z of [2, 4]) b.box(RED, 0.8, 1.5, 0.5, { x, y: 0.2, z }) }
    sign(s, 'LAST GAS', '#df3b30', 8.4, 0, 2.8, 5.18)
    b.cylinder(0xd9d4c8, 1.1, 4.4, { x: 8.4, y: 1.2, z: -6, rz: -Math.PI / 2 }, 12); l.box(0xffe3a6, 9, 0.08, 0.3, { y: 4.62, z: 2.8 })
    for (let i = 0; i < 4; i++) b.cylinder(DARK, 0.5, 0.25, { x: -7.6, y: i * 0.25, z: -3 }, 12)
    light(s, 0, 4, 11)
  },
  barn(s) {
    const { b, kit: { rand } } = s, red = 0xa8372c, roof = 0x6d6670
    b.box(red, 13, 4, 10, { x: -2, z: -1 })
    for (const z of [-1, 1]) { onRoof(b, roof, 13.8, 3.4, -2, 0.78, z, 4, 3.6, 11.4, 0.16, -1) }
    b.gable(roof, red, 13.8, 3.6, 11.4, { x: -2, y: 4, z: -1 })
    for (const v of [-1, 1]) { for (let i = 0; i < 9; i++) onRoof(b, shade(roof, 0.8 + rand() * 0.4), 1.4, 6.1, -8.1 + i * 1.53, 0.5, v, 4.05, 3.6, 11.4, 0.05, -1); b.box(CREAM, 13.1, 0.25, 0.1, { x: -2, y: 3.6, z: -1 + v * 5.02 }) }
    b.box(shade(roof, 0.7), 13.9, 0.2, 0.4, { x: -2, y: 7.58, z: -1 }); for (const x of [-6, -2, 2]) b.box(STEEL, 0.9, 0.7, 0.9, { x, y: 7.5, z: -1 }).cone(shade(STEEL, 0.7), 0.8, 0.5, { x, y: 8.2, z: -1 }, 6)
    b.cylinder(0xc9c4b8, 2.7, 8.4, { x: 9, z: -2 }, 16); for (let i = 1; i < 6; i++) b.cylinder(shade(0xc9c4b8, 0.82), 2.75, 0.14, { x: 9, y: i * 1.5, z: -2 }, 16)
    b.blob(0xb4b6ba, 2.7, { x: 9, y: 8.4, z: -2, sy: 0.55 }, 2).cylinder(shade(STEEL, 0.8), 0.35, 0.5, { x: 9, y: 9.6, z: -2 }, 8)
    b.box(shade(red, 0.7), 3.4, 3.2, 0.12, { x: -2, z: 4.05 }); for (const a of [-0.75, 0.75]) b.box(CREAM, 4.2, 0.2, 0.06, { x: -2, y: 1.5, z: 4.13, rz: a })
    for (const [x, z, a] of [[-10.5, 2, 0.3], [-10.8, 0, 1.4], [-10.4, -2.4, 0.2], [4.4, 5.2, 0.9]]) bale(b, x, z, a)
    fence(b, -14, 5.6, -8.6, 5.6); light(s, -2, 5)
  },
  diner(s) {
    const { b, g, l, f } = s
    f.quad(0x6b6a6e, 28, 14, 0, 1, 0.034); for (let i = 0; i < 7; i++) f.quad(0xd8d2c4, 0.14, 3.6, -11.4 + i * 2.5, 5, 0.04)
    b.box(0xc3c9cf, 17, 2.6, 6.4, { z: -1 }).box(RED, 17.1, 0.4, 6.5, { y: 1, z: -1 }).taper(0xd8dde2, 17.2, 0.9, 6.8, 16, 4.6, { y: 2.9, z: -1 }).box(0xeef1f3, 16, 0.08, 4.4, { y: 3.8, z: -1 })
    for (let i = 0; i < 11; i++) b.box(0xa8b0b8, 0.1, 0.1, 4.6, { x: -7.5 + i * 1.5, y: 3.84, z: -1 })
    g.box(0x7fa9b4, 15, 1, 6.6, { y: 1.5, z: -1 })
    b.box(RED, 8.6, 0.16, 2.6, { y: 4, z: -1 }); sign(s, 'DINER', '#fff6e4', 7, 0, -1, 4.24); l.box(0xff5a4a, 17.3, 0.12, 0.12, { y: 2.95, z: 2.36 }).box(0x6fe0e6, 17.3, 0.12, 0.12, { y: 2.75, z: 2.4 })
    b.box(STEEL, 1.4, 0.9, 1.4, { x: 6.6, y: 3.8, z: -1 }).cylinder(DARK, 0.5, 0.05, { x: 6.6, y: 4.7, z: -1 }, 10)
    b.cylinder(STEEL, 0.2, 6, { x: 11, z: 1 }, 8).box(RED, 3.4, 2, 0.4, { x: 11, y: 5.6, z: 1 }).cylinder(0xd9a55b, 1.2, 0.5, { x: 11, y: 7.7, z: 1 }, 14).cylinder(0x8d4a30, 1.24, 0.24, { x: 11, y: 8.2, z: 1 }, 14).blob(0xe0a75c, 1.2, { x: 11, y: 8.4, z: 1, sy: 0.5 }) // a burger on a pole
    car(b, 0x4b8f8a, -9.6, 5, 0); car(b, 0xd8c3a0, -4.6, 5, Math.PI)
    light(s, 0, 4, 10, 0xff7a5a); light(s, 11, 2, 6)
  },
  motel(s) {
    const { b, g, l, f, kit } = s, wall = 0xe9c9a0, teal = 0x3f8f86
    f.quad(0x6b6a6e, 30, 15, 0, 1, 0.034); for (let i = 0; i < 8; i++) f.quad(0xd8d2c4, 0.14, 3.4, -5.6 + i * 2.6, 3.4, 0.04)
    b.box(wall, 27, 3.2, 6, { z: -3 }); flatRoof(b, g, kit, 27, 6, 3.2, wall, 0, -3, 0x8c8478); b.box(teal, 27.2, 0.2, 1.7, { y: 2.9, z: 0.8 })
    for (let i = 0; i < 7; i++) { const x = -5 + i * 2.6; b.box(i % 2 ? RED : teal, 0.95, 2.1, 0.1, { x, z: 0.05 }); g.box(0x54707f, 1, 1, 0.1, { x: x + 1.2, y: 1, z: 0.05 }); b.box(CREAM, 0.12, 2.9, 0.12, { x: x + 0.6, z: 1.5 }).box(0xb9bcbe, 0.9, 0.5, 0.7, { x, y: 3.3, z: -4.6 }) }
    b.box(shade(wall, 1.06), 6, 3.6, 6, { x: -10.5, z: 2.5 }).taper(teal, 7.2, 1.4, 7.2, 2, 2, { x: -10.5, y: 3.6, z: 2.5 })
    b.cylinder(0x7fc0cc, 2.6, 0.06, { x: 17, y: 0.04, z: -2, sx: 1.2 }, 16).cylinder(0xeee7d8, 3, 0.04, { x: 17, y: 0.02, z: -2, sx: 1.2 }, 16)
    sign(s, 'MOTEL', '#fff6e4', 8, 5, -3, 3.4); l.box(0xff6fae, 27.3, 0.14, 0.14, { y: 3.1, z: 1.66 })
    car(b, 0xc98a3c, -4.3, 3.6, 0); car(b, 0x4b6fa5, 6.1, 3.4, Math.PI)
    light(s, 3, 3, 11, 0xff8ab8); light(s, -10, 7, 6)
  },
  trading(s) {
    const { b, l } = s
    house(s, 13, 7, 3, 2, 0xb58a5e, 0x7d5d43, 0, -1.5, { chimney: true, courses: 7 }); porch(s, 13, 2, 0x5b6f86)
    b.box(0xc99a68, 9, 1.9, 0.3, { y: 3.1, z: 2.1 }); sign(s, 'TRADING POST', '#fff6e4', 8.4, 0, 3.2, 2.9)
    for (let i = 0; i < 4; i++) b.box([RED, 0x3f8f86, YELLOW, 0x4b6fa5][i], 1.2 - i * 0.1, 1.2, 1.2 - i * 0.1, { x: 8.6, y: i * 1.2, z: 2.6, ry: i * 0.3 }) // totem
    b.box(YELLOW, 3, 0.2, 0.5, { x: 8.6, y: 4.4, z: 2.6 }).box(RED, 1, 0.22, 0.52, { x: 8.6, y: 4.4, z: 2.6 })
    b.cone(CANVAS, 2.4, 4.4, { x: -10, z: 0.6 }, 9).cone(RED, 2.44, 0.7, { x: -10, y: 0.02, z: 0.6 }, 9).cone(0x3f8f86, 1.3, 2.3, { x: -10, y: 2.15, z: 0.6 }, 9); for (let i = 0; i < 4; i++) b.cylinder(DARKWOOD, 0.06, 1.2, { x: -10, y: 4, z: 0.6, rx: 0.4, ry: i * 1.6 }, 5)
    barrel(b, -5.6, 5); barrel(b, -4.6, 5.2); crate(b, 5.4, 5); crate(b, 6.4, 4.8, 0.8, 0.7); crate(b, 5.7, 5, 0.7, 0.5, 0.75)
    for (let i = 0; i < 5; i++) b.box([RED, YELLOW, 0x3f8f86, 0xc77f45, CREAM][i], 0.8, 0.04, 1.4, { x: -2 + i, y: 1.1, z: 4.6 }) // rugs on a rail
    l.blob(0xffd27a, 0.2, { x: 0, y: 2.2, z: 4 }); light(s, 0, 4)
  },
  adobe(s) {
    const { b, g, f, kit } = s, { rand } = kit, block = (w: number, d: number, h: number, x: number, z: number, y = 0, c: Colour = shade(CLAY, 0.94 + rand() * 0.14)) => {
      b.taper(c, w, h, d, w - 0.5, d - 0.5, { x, y, z }).box(shade(c, 0.8), w - 1.2, 0.06, d - 1.2, { x, y: y + h - 0.02, z })
      for (const q of [-1, 1]) b.box(shade(c, 1.1), w - 0.4, 0.4, 0.4, { x, y: y + h - 0.1, z: z + q * (d / 2 - 0.4) }).box(shade(c, 1.1), 0.4, 0.4, d - 0.4, { x: x + q * (w / 2 - 0.4), y: y + h - 0.1, z })
      for (let u = -w / 2 + 0.9; u < w / 2 - 0.4; u += 1.2) b.cylinder(DARKWOOD, 0.12, d + 1.1, { x: x + u, y: y + h - 0.6, z: z - d / 2 - 0.55, rx: Math.PI / 2 }, 6) // beam ends
      g.box(0x3f6f78, 0.8, 0.9, 0.1, { x: x + w * 0.2, y: y + 1.2, z: z + d / 2 - 0.02 })
    }
    f.poly(0xd8a878, blot(12, 14, rand, 0.2), { x: 0, y: 0.033, z: 1 })
    block(9, 8, 3.4, -3, -1); block(8, 6, 2.8, 5, -2); block(5.6, 5, 2.6, -4.2, -2, 3.3); block(3.6, 3.6, 2.2, -4.8, -2.4, 5.8)
    b.box(0x3f8f86, 1.1, 2.2, 0.12, { x: -2.4, z: 3.02 }).box(WOOD, 0.1, 4.8, 0.1, { x: 0.2, z: 3.6, rx: -0.3 }).box(WOOD, 0.1, 4.8, 0.1, { x: 0.9, z: 3.6, rx: -0.3 }); for (let i = 0; i < 7; i++) b.box(WOOD, 0.8, 0.08, 0.1, { x: 0.55, y: 0.5 + i * 0.6, z: 3.45 - i * 0.18 })
    b.blob(shade(CLAY, 1.05), 1.3, { x: 7.6, y: 0.5, z: 3.4, sy: 0.95 }, 2).box(DARK, 0.7, 0.7, 0.3, { x: 7.6, y: 0.2, z: 4.55 }) // oven
    for (let i = 0; i < 4; i++) b.cylinder(shade([0xb5603f, 0xcf9a68, 0x3f8f86, 0x8d4a30][i], 1), 0.42, 0.8, { x: -8.6 + i * 0.95, z: 3.6 + (i % 2) * 0.5 }, 9, 0.26)
    for (let i = 0; i < 6; i++) b.box(RED, 0.18, 0.7, 0.18, { x: 2.6 + i * 0.7, y: 1.6, z: 1.2 }) // chillies drying
    light(s, -1, 4)
  },
  chapel(s) {
    const { b, g, l, f, kit: { rand } } = s, wall = 0xf0e6d2, tile = 0xc0633f
    f.poly(0xd9c49a, blot(11, 14, rand, 0.15), { x: 0, y: 0.033, z: 2 })
    house(s, 12, 6.4, 4, 2.6, wall, tile, 2, -1, { chimney: false, courses: 7 })
    b.box(shade(wall, 1.03), 4.6, 7.4, 4.6, { x: -6.5, z: -1 }).box(shade(wall, 0.85), 5.1, 0.35, 5.1, { x: -6.5, y: 7.4, z: -1 })
    for (const u of [-1, 1]) for (const v of [-1, 1]) b.box(wall, 0.9, 1.9, 0.9, { x: -6.5 + u * 1.6, y: 7.7, z: -1 + v * 1.6 })
    b.cylinder(0xc9a24a, 0.8, 1, { x: -6.5, y: 8.1, z: -1 }, 10, 0.45).taper(tile, 5, 2, 5, 0.3, 0.3, { x: -6.5, y: 9.6, z: -1 }).box(DARK, 0.16, 1.6, 0.16, { x: -6.5, y: 11.5, z: -1 }).box(DARK, 0.9, 0.16, 0.16, { x: -6.5, y: 12.4, z: -1 })
    b.box(DARKWOOD, 1.7, 2.8, 0.14, { x: -6.5, z: 1.36 }); l.box(0xffd27a, 0.5, 1.6, 0.1, { x: 1, y: 1.2, z: 2.24 }).box(0x7fd4ff, 0.5, 1.6, 0.1, { x: 4, y: 1.2, z: 2.24 }); g.box(0x9a7fa6, 0.5, 1.6, 0.1, { x: 6.6, y: 1.2, z: 2.24 })
    for (let i = 0; i < 8; i++) b.box(shade(0xa9a194, 0.85 + rand() * 0.25), 0.7, 0.8, 0.2, { x: 10 + (i % 3) * 1.6, z: -3.6 + Math.floor(i / 3) * 2.2, rx: (rand() - 0.5) * 0.3, ry: (rand() - 0.5) * 0.4 })
    b.box(shade(wall, 0.9), 0.4, 1, 10, { x: 15, z: -1 }).box(shade(wall, 0.9), 6.4, 1, 0.4, { x: 12, z: -6 }); light(s, -6, 4)
  },
  camp(s) {
    const { b, l, f, kit: { rand } } = s
    f.poly(0xb58a5c, blot(12, 13, rand, 0.2), { x: 0, y: 0.033, z: 2 })
    for (const [x, z, c] of [[-7, -2, 0xe6d8b4], [0, -3, 0x6f8f5a], [7, -2, 0xd98f4a]] as const) {
      b.gable(c, shade(c, 0.7), 6, 3, 5, { x, z, ry: Math.PI / 2 }).box(shade(c, 0.8), 0.14, 0.14, 6.2, { x, y: 2.94, z }).box(DARK, 1.4, 1.7, 0.05, { x, z: z + 3.02 })
      for (const q of [-1, 1]) for (const v of [-2, 0, 2]) b.box(shade(c, 1.12), 3.7, 0.05, 0.12, { x: x + q * 1.25, y: 1.5, z: z + v, rz: -q * 0.876 })
    }
    for (let i = 0; i < 9; i++) b.blob(0x7d7872, 0.28, { x: Math.cos(i * 0.7) * 1.1, y: 0.1, z: 3.4 + Math.sin(i * 0.7) * 1.1 }, 0)
    b.cylinder(DARKWOOD, 0.12, 1.3, { x: -0.5, y: 0.2, z: 3.4, rz: -1.3 }, 6).cylinder(DARKWOOD, 0.12, 1.3, { x: 0.3, y: 0.2, z: 2.9, rx: 1.3 }, 6); l.cone(0xff9d2e, 0.45, 1, { y: 0.15, z: 3.4 }, 6).cone(0xffe08a, 0.25, 0.7, { y: 0.2, z: 3.4 }, 6)
    for (const [x, a] of [[-2.8, 1.3], [2.8, -1.3]]) b.cylinder(WOOD, 0.3, 2.2, { x, y: 0.3, z: 2.4, rx: Math.PI / 2, ry: a * 0.2 }, 8)
    for (const [x, z, c] of [[-11, 4, RED], [-12.4, 3.4, 0x3f8f86]] as const) b.taper(c, 0.8, 0.5, 4.6, 1.1, 5, { x, z, ry: 0.3 }).taper(shade(c, 0.6), 0.6, 0.06, 3.8, 0.7, 4, { x, y: 0.5, z, ry: 0.3 }) // canoes
    crate(b, 4, 4.4); crate(b, 5, 4.6, 0.8, 0.8); barrel(b, 10.8, 2); light(s, 0, 3.4, 8, 0xff9d4a)
  },
  shack(s) {
    const { b, l, kit: { rand } } = s
    tin(s, 9, 7, 2.9, 1.7, 0x9a7550, 0, -1); porch(s, 8, 2.5, RUST)
    tin(s, 3.6, 3.6, 2.2, 0.8, 0x7d6248, 8, -2)
    b.cylinder(0x4a4d55, 0.2, 2.6, { x: -3, y: 3, z: -2 }, 7).cone(DARK, 0.4, 0.35, { x: -3, y: 5.6, z: -2 }, 7)
    b.cylinder(0x8a6b4c, 1.2, 2.2, { x: -6.6, y: 1.4, z: -2 }, 11).cylinder(0x6fa3a8, 1.05, 0.03, { x: -6.6, y: 3.55, z: -2 }, 11); for (const u of [-0.8, 0.8]) for (const v of [-0.8, 0.8]) b.box(DARKWOOD, 0.2, 1.4, 0.2, { x: -6.6 + u, z: -2 + v })
    for (let i = 0; i < 12; i++) b.box(shade(WOOD, 0.8 + rand() * 0.3), 1.5, 0.14, 0.26, { x: 6.8, y: 0.02, z: 1.4 + i * 0.45 }); for (const u of [-0.5, 0.5]) b.box(STEEL, 0.1, 0.12, 5.4, { x: 6.8 + u, y: 0.14, z: 3.9 })
    cart(b, 6.8, 4.4, 0, YELLOW); barrel(b, -4.8, 3.6); crate(b, -5.9, 3.4, 1); for (let i = 0; i < 3; i++) b.box(WOOD, 0.1, 1.5, 0.1, { x: 4.6 + i * 0.4, z: 2.8, rx: -0.3 }).box(STEEL, 0.9, 0.1, 0.12, { x: 4.6 + i * 0.4, y: 1.4, z: 2.4 })
    l.blob(0xffd27a, 0.18, { x: 0, y: 2.1, z: 4.4 }); light(s, 0, 4, 6)
  },
  mill(s) {
    const { b, f, kit: { rand } } = s
    f.poly(0x8d7a6a, blot(13, 14, rand, 0.2), { x: 1, y: 0.033, z: 1 })
    tin(s, 9, 5, 7, 1.5, 0x8d6a4c, -3, -4); tin(s, 9, 4.4, 3.6, 1.2, 0x9a7550, -3, 0.6)
    b.cylinder(0x6d6670, 0.7, 9.6, { x: -6, z: -5 }, 10, 0.55).cylinder(RED, 0.62, 0.6, { x: -6, y: 9, z: -5 }, 10)
    b.box(STEEL, 1.4, 0.2, 12, { x: 4.6, y: 4.4, z: -1.2, rx: 0, ry: Math.PI / 2 - 0.12, rz: 0 }).box(DARK, 11.8, 0.06, 0.9, { x: 4.6, y: 4.62, z: -1.2, ry: -0.12 }); for (let i = 0; i < 9; i++) b.blob(0x8a6a50, 0.3, { x: 0 + i * 1.2, y: 4.75, z: -1.7 + i * 0.13 }, 0)
    for (const x of [2.6, 6, 9.4]) b.box(DARKWOOD, 0.26, 4.4, 0.26, { x, z: -0.6 }).box(DARKWOOD, 0.26, 4.4, 0.26, { x, z: -1.9 })
    b.cone(0x9a7550, 3.6, 3, { x: 9.4, z: -4 }, 11).cone(0x8a6548, 2.2, 1.8, { x: 6, z: -5.6 }, 9).cone(0xa8825a, 1.7, 1.4, { x: 10.6, z: 0.6 }, 9)
    for (let i = 0; i < 26; i++) b.box(shade(WOOD, 0.8 + rand() * 0.3), 0.26, 0.14, 1.6, { x: -9 + i * 0.7, y: 0.02, z: 4.4 }); for (const v of [-0.5, 0.5]) b.box(STEEL, 18, 0.12, 0.1, { y: 0.14, z: 4.4 + v })
    cart(b, 1, 4.4, Math.PI / 2, RUST); cart(b, 3.2, 4.4, Math.PI / 2, RUST); cart(b, 5.4, 4.4, Math.PI / 2, YELLOW); light(s, -3, 4)
  },
  dish(s) {
    const { b, g, l, f, kit } = s
    f.quad(0x8d8a86, 26, 13, 0, 0, 0.034)
    b.cylinder(0xb9bcbe, 2, 3.4, { x: -7, z: -1 }, 12, 1.5)
    const tilt = { x: -7, y: 3.6, z: -1, rx: 0.35, rz: 0.2 }
    b.cylinder(0xeceff1, 1.2, 1.9, tilt, 22, 5.2).cylinder(0xc9d0d6, 4.7, 0.02, { ...tilt, y: 5.55, z: -0.35, x: -7.36 }, 22).cylinder(0xdfe5e9, 3.2, 0.02, { ...tilt, y: 5.6, z: -0.33, x: -7.37 }, 22).cylinder(0xeceff1, 1.6, 0.02, { ...tilt, y: 5.65, z: -0.31, x: -7.38 }, 22)
    for (let i = 0; i < 3; i++) b.box(STEEL, 0.12, 3.4, 0.12, { x: -7.6 + Math.cos(i * 2.1) * 1.2, y: 5.6, z: 0.1 + Math.sin(i * 2.1) * 1.2 }); b.cylinder(RED, 0.5, 0.6, { x: -7.7, y: 8.6, z: 0.4 }, 8)
    b.box(0xd8d4ca, 9, 3.4, 8, { x: 6, z: -2 }); flatRoof(b, g, kit, 9, 8, 3.4, 0xd8d4ca, 6, -2); g.box(0x7fa9b4, 7, 1.2, 0.1, { x: 6, y: 1.3, z: 2.04 })
    b.cylinder(STEEL, 0.1, 5, { x: 9.4, y: 3.4, z: -5 }, 6); l.blob(0xff4a3a, 0.28, { x: 9.4, y: 8.5, z: -5 }).blob(0xff4a3a, 0.24, { x: -7.7, y: 9.4, z: 0.4 })
    fence(b, -13, 5.4, -2, 5.4, STEEL); light(s, 6, 4, 8, 0x9fd0ff)
  },
  hangar(s) {
    const { b, l, f, kit: { rand } } = s, tin2 = 0x9aa3a8
    f.quad(0x7d7b7c, 30, 12, 0, 4, 0.034).quad(YELLOW, 26, 0.24, 0, 5, 0.04)
    b.cylinder(tin2, 6.6, 21, { x: -10.5, y: 0, z: -4, rz: -Math.PI / 2, sx: 0.85 }, 20)
    for (let i = 0; i < 12; i++) b.cylinder(shade(tin2, 0.74 + rand() * 0.4), 6.66, 0.5, { x: -10.4 + i * 1.86, y: 0, z: -4, rz: -Math.PI / 2, sx: 0.855 }, 20)
    for (const x of [-6, 0, 6]) b.cylinder(STEEL, 0.6, 0.7, { x, y: 5.4, z: -4 }, 9).cylinder(DARK, 0.4, 0.05, { x, y: 6.1, z: -4 }, 9)
    sign(s, 'AIR', '#df3b30', 5.6, 0, 3.4, 0.06); plane(b, 14.5, 3, 0.5, 0.62, 0xe9e2d2, RED); barrel(b, -11.6, 3, RED); barrel(b, -12.6, 3.4, 0x4b6fa5); barrel(b, -11.9, 4.2, YELLOW)
    l.box(0xffe3a6, 4, 0.1, 0.2, { y: 4.6, z: 2 }); light(s, 0, 5, 9, 0x9fd0ff)
  },
  cabin(s) {
    const { b, l, kit: { rand } } = s
    house(s, 10.4, 6.6, 2.9, 3, 0x8a5f3e, 0x5b4636, 0, -1.4, { logs: true, courses: 6 }); porch(s, 9, 1.9, 0x5b4636)
    for (let i = 0; i < 14; i++) b.cylinder(shade(WOOD, 0.85 + rand() * 0.4), 0.24, 1.4, { x: 6.6 + (i % 5) * 0.5, y: 0.24 + Math.floor(i / 5) * 0.42, z: -2, rx: Math.PI / 2 }, 7)
    b.box(RED, 0.7, 0.12, 2.6, { x: -6.6, y: 0.24, z: 2.4, ry: 0.4 }).box(DARKWOOD, 0.08, 0.2, 2.8, { x: -6.9, z: 2.3, ry: 0.4 }).box(DARKWOOD, 0.08, 0.2, 2.8, { x: -6.3, z: 2.5, ry: 0.4 }) // sledge
    for (let i = 0; i < 12; i++) l.blob([0xffd27a, 0xff6a5a, 0x7fd4ff, 0x9fe08a][i % 4], 0.13, { x: -4.5 + i * 0.82, y: 2.45, z: 4.2 }, 0); light(s, 0, 4)
  },
  lodge(s) {
    const { b, g, l } = s
    house(s, 19, 8, 3.6, 3.8, 0x9a6a44, 0x7a3a30, 0, -2, { logs: true, courses: 8 }); porch(s, 12, 2, 0x7a3a30)
    for (const x of [-5.5, 0, 5.5]) { b.box(0x9a6a44, 2.2, 2.2, 2.4, { x, y: 4, z: 0.6 }).gable(shade(0x7a3a30, 1.1), 0x9a6a44, 3, 1.3, 2.8, { x, y: 6.2, z: 0.5, ry: Math.PI / 2 }); g.box(0x54707f, 1.2, 1.1, 0.1, { x, y: 4.8, z: 1.84 }) }
    for (let i = 0; i < 24; i++) l.blob([0xffd27a, 0xff6a5a, 0x7fd4ff, 0x9fe08a][i % 4], 0.14, { x: -10 + i * 0.87, y: 3.75, z: 2.9 }, 0)
    b.box(RED, 1.7, 0.7, 3, { x: 13, y: 0.4, z: 2, ry: 0.5 }).box(0x7a1d1a, 1.2, 0.3, 2.2, { x: 13, y: 0.95, z: 2, ry: 0.5 }).box(YELLOW, 0.12, 0.16, 4, { x: 12.2, y: 0.05, z: 2.4, ry: 0.5 }).box(YELLOW, 0.12, 0.16, 4, { x: 13.8, y: 0.05, z: 1.6, ry: 0.5 }) // sleigh
    light(s, 0, 4, 10); light(s, 11, 2, 5)
  },
  workshop(s) {
    const { b, g, l, f, kit: { rand, pick } } = s
    f.poly(0xdfe5f4, blot(13, 14, rand, 0.12), { x: 1, y: 0.033, z: 2 })
    house(s, 15, 8, 3.8, 3.4, 0xb8332a, 0x2f6b45, 0, -2, { courses: 7 }); b.box(CREAM, 15.1, 0.4, 8.1, { y: 3.3, z: -2 })
    b.box(0xb8332a, 3.8, 7, 3.8, { x: 11 }).taper(0x2f6b45, 4.8, 3, 4.8, 0.2, 0.2, { x: 11, y: 7 }).blob(YELLOW, 0.4, { x: 11, y: 10.2 }); g.box(0xf4ecd8, 1.8, 1.8, 0.1, { x: 11, y: 4.6, z: 1.94 })
    sign(s, 'WORKSHOP', '#fff6e4', 9, -0.5, 3.6, 0.07)
    for (const x of [-6, 6]) for (let i = 0; i < 9; i++) b.cylinder(i % 2 ? RED : 0xffffff, 0.24, 0.35, { x, y: i * 0.35, z: 4.6 }, 8) // candy canes
    for (let i = 0; i < 9; i++) { const c = pick([0x14713c, RED, 0x4b6fa5, YELLOW]), z = 0.7 + rand() * 0.6, x = -11 + (i % 3) * 1.3, v = -2 + Math.floor(i / 3) * 1.5; b.box(c, z, z * 0.8, z, { x, z: v, ry: rand() }).box(CREAM, z * 0.2, z * 0.83, z * 1.03, { x, z: v, ry: 0 }) }
    for (let i = 0; i < 18; i++) l.blob([0xffd27a, 0xff6a5a, 0x7fd4ff, 0x9fe08a][i % 4], 0.14, { x: -7.6 + i * 0.9, y: 3.95, z: 2.9 }, 0); light(s, 0, 4, 10); light(s, 11, 3, 5)
  },
}

function cart(b: Batch, x: number, z: number, ry: number, colour: Colour) { b.taper(colour, 0.9, 0.7, 1.3, 1.25, 1.7, { x, y: 0.4, z, ry }).blob(0x8a6a50, 0.6, { x, y: 1.05, z, sy: 0.5, ry }, 0); for (const u of [-0.5, 0.5]) b.cylinder(DARK, 0.25, 0.1, { x: x + u * Math.cos(ry), y: 0.3, z: z - u * Math.sin(ry), ry, rz: Math.PI / 2 }, 8) }
/** A propeller plane, nose towards +z. */
function plane(b: Batch, x: number, z: number, ry: number, k: number, body: Colour, trim: Colour, broken = false) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (u: number, v: number, y: number, more = {}) => ({ x: x + (u * c + v * s) * k, z: z + (-u * s + v * c) * k, y: y * k, ry, sx: k, sy: k, sz: k, ...more })
  const box = (colour: Colour, w: number, h: number, d: number, u: number, v: number, y: number, rz = 0) => { const p = at(u, v, y); b.box(colour, w * k, h * k, d * k, { ...p, sx: 1, sy: 1, sz: 1, rz }) }
  box(body, 2.4, 2.2, 13, 0, -1, 0.7); b.taper(shade(body, 0.92), 2.4 * k, 2.2 * k, 3 * k, 1.4 * k, 1.2 * k, { ...at(0, 5.5, 0.7), sx: 1, sy: 1, sz: 1 }); box(trim, 0.5, 0.06, 12.6, 0, -1, 2.92); box(0x2c3f4d, 1.9, 0.7, 1.6, 0, 3.6, 2.6)
  box(body, broken ? 9 : 11.4, 0.26, 3, broken ? -5.6 : -6.6, 1.6, broken ? 0.7 : 1.5, broken ? 0.09 : 0); box(body, 11.4, 0.26, 3, 6.6, 1.6, 1.5, broken ? -0.05 : 0)
  for (const u of [-1, 1]) { box(trim, 1.5, 0.28, 3.04, u * (broken && u < 0 ? 9.2 : 11), 1.6, broken && u < 0 ? 0.3 : 1.52); box(shade(body, 0.8), 1, 0.9, 2.6, u * 4.6, 2.4, 1.3); box(DARK, broken ? 0.2 : 3.4, 0.24, 0.1, u * 4.6, 3.8, 1.7) }
  box(body, 7.4, 0.2, 1.8, 0, -7.2, 2.2); box(trim, 0.24, 2.4, 1.9, 0, -7.3, 2.8)
  if (broken) { box(0x3a302a, 2.45, 2.25, 0.5, 0, -3.4, 0.68); box(0x6b6058, 1.4, 0.05, 1.2, 0.3, 0.6, 2.95) }
}

export const MARKS: Record<Mark, Draw> = {
  mesa(s) { mesa(s.b, s.size, 7 + s.size * 0.42, s.kit.rand, s.strata) },
  watertower({ b, f }) {
    f.poly(0x9aa055, [[-3, 2], [2, 3], [4, 1], [2, -3], [-2, -3]], { y: 0.03 })
    for (const u of [-1, 1]) for (const v of [-1, 1]) b.box(DARKWOOD, 0.3, 6.4, 0.3, { x: u * 1.9, z: v * 1.9 }).box(DARKWOOD, 4, 0.14, 0.14, { y: 3, z: v * 1.9, rz: u * 0.7 }).box(DARKWOOD, 0.14, 0.14, 4, { x: u * 1.9, y: 3, rx: v * 0.7 })
    b.cylinder(WOOD, 2.8, 0.3, { y: 6.3 }, 14).cylinder(0xa87a52, 2.5, 3.6, { y: 6.6 }, 14); for (const y of [7.2, 8.4, 9.6]) b.cylinder(DARK, 2.55, 0.12, { y }, 14)
    b.cone(0x7a4c3a, 2.9, 1.6, { y: 10.2 }, 14); for (let i = 0; i < 7; i++) b.box(0x5f3a2c, 0.08, 0.05, 3, { x: Math.cos(i * 0.9) * 1.4, y: 11, z: Math.sin(i * 0.9) * 1.4, ry: Math.PI / 2 - i * 0.9, rx: 0.5 }); b.blob(DARK, 0.25, { y: 11.9 })
  },
  windpump({ b, root, at, ry, moving, paint, f }) {
    f.poly(0xa8a35c, [[-4, 2], [1, 4], [5, 2], [4, -3], [-2, -3]], { y: 0.03 })
    for (const u of [-1, 1]) for (const v of [-1, 1]) b.box(STEEL, 0.16, 7.4, 0.16, { x: u * 0.75, z: v * 0.75, rx: -v * 0.09, rz: u * 0.09 }); for (const y of [2, 4, 6]) b.box(STEEL, 2 - y * 0.2, 0.1, 2 - y * 0.2, { y })
    b.cylinder(0x8f949c, 2, 0.8, { x: 4.2 }, 14).cylinder(0x6fb0b8, 1.8, 0.03, { x: 4.2, y: 0.76 }, 14)
    const r = new Batch(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; r.box(i % 3 ? 0xd9d4c8 : RED, 0.7, 2.1, 0.08, { x: -Math.sin(a) * 0.8, y: Math.cos(a) * 0.8, rz: a, ry: 0.3 }) } r.cylinder(DARK, 0.4, 0.5, { rx: Math.PI / 2 }, 9)
    const rotor = r.mesh(paint), head = new Group(), tail = new Mesh(new Batch().box(STEEL, 0.14, 0.14, 3.4, { z: -1.8 }).box(RED, 0.08, 1.5, 1.8, { y: -0.7, z: -3.6 }).geometry(), paint); tail.castShadow = true
    rotor.position.z = 0.7; head.add(rotor, tail); head.position.set(at.x, 7.7, at.z); head.rotation.set(-0.35, ry, 0, 'YXZ'); root.add(head)
    moving.push(t => { rotor.rotation.z = t * 1.7 + at.x; head.rotation.y = ry + Math.sin(t * 0.23 + at.z) * 0.5 })
  },
  pumpjack({ b, root, at, ry, moving, paint, f }) {
    f.poly(0x6f5a44, [[-2.6, 5], [2.4, 5.2], [3, -4], [-1, -5], [-3, -2]], { y: 0.03 }).poly(0x3f3630, [[-1.4, 4.8], [1, 5], [1.4, 2.6], [-0.6, 2.2]], { y: 0.034 })
    b.box(0x77757a, 2.2, 0.3, 8).box(DARK, 1.6, 1.4, 2, { y: 0.3, z: -2.8 }).box(YELLOW, 1.7, 0.3, 2.1, { y: 1.5, z: -2.8 }).cylinder(DARK, 0.3, 1.4, { y: 0.2, z: 3.6 }, 8)
    for (const u of [-1, 1]) for (const v of [-1, 1]) b.box(RED, 0.24, 4, 0.24, { x: u * 0.7, z: v * 0.9, rx: -v * 0.22 })
    const beam = new Batch().box(RED, 0.6, 0.6, 7.4, { y: -0.3 }).taper(RED, 0.7, 2.2, 1, 0.7, 0.6, { y: -1.4, z: 3.9 }).box(DARK, 1, 1.5, 1.3, { y: -0.9, z: -3.2 }).mesh(paint)
    const head = new Group(); head.add(beam); head.position.set(at.x, 4.1, at.z); head.rotation.y = ry; root.add(head)
    moving.push(t => { beam.rotation.x = Math.sin(t * 1.5 + at.x) * 0.24 })
  },
  mast(s) {
    const { b, l } = s
    for (let i = 0; i < 9; i++) for (const u of [-1, 1]) for (const v of [-1, 1]) b.box(i % 2 ? CREAM : RED, 0.16, 2, 0.16, { x: u * (1 - i * 0.09), y: i * 2, z: v * (1 - i * 0.09) })
    for (let i = 1; i < 9; i++) b.box(STEEL, 2 - i * 0.18, 0.1, 2 - i * 0.18, { y: i * 2 })
    for (const a of [0.8, 2.9, 5]) b.box(0xb9b3a8, 0.05, 0.05, 20, { x: Math.sin(a) * 7, y: 8.4, z: Math.cos(a) * 7, ry: a, rx: 0.9 }).box(0x77757a, 1.2, 0.5, 1.2, { x: Math.sin(a) * 13.5, z: Math.cos(a) * 13.5 })
    l.blob(0xff4a3a, 0.5, { y: 18.4 }); light(s, 0, 0, 7, 0xff4a3a)
  },
  plane(s) { const { b, f, kit: { rand } } = s; f.poly(0x7d6a55, blot(9, 11, rand, 0.4), { y: 0.03 }); plane(b, 0, 0, 0, 1, 0xd9d4c8, 0x4b6fa5, true); for (let i = 0; i < 8; i++) b.box(shade(0xb9b3a8, 0.8 + rand() * 0.3), 0.4 + rand(), 0.1, 0.3 + rand(), { x: (rand() - 0.5) * 18, z: (rand() - 0.5) * 18, ry: rand() * 3, rx: 0.2 }) },
  arch({ b, strata, kit: { rand } }) {
    for (const u of [-1, 1]) { let y = -0.2; for (let i = 0; i < 4; i++) { b.prism(shade(strata[i % strata.length], 0.95 + rand() * 0.1), blot(3.6 - i * 0.35, 9, rand, 0.25), 2, { x: u * (7.5 - i * 0.7), y }, 0.95); y += 2 } }
    for (let i = 0; i < 7; i++) b.prism(shade(strata[(i + 1) % strata.length], 0.95 + rand() * 0.12), blot(2.5, 8, rand, 0.25), 2.4, { x: -6 + i * 2, y: 7.4 + Math.sin(i / 6 * Math.PI) * 1.4, z: (rand() - 0.5) * 0.8 }, 0.86)
    for (let i = 0; i < 9; i++) b.blob(shade(strata[0], 0.85 + rand() * 0.2), 0.4 + rand() * 0.8, { x: (rand() - 0.5) * 20, y: 0.1, z: (rand() - 0.5) * 9, sy: 0.7, ry: rand() * 6 }, 0)
  },
  bus({ b, f, kit: { rand } }) { f.poly(0x9a7a55, blot(6, 10, rand, 0.4), { y: 0.03 }); wreckedBus(b, 0, 0, 0) },
  bones({ b }) { // something very large, a very long time ago
    const c = 0xf0e6cf
    for (let i = 0; i < 13; i++) b.blob(shade(c, 0.94), 0.5 - Math.abs(i - 5) * 0.03, { x: Math.sin(i * 0.3) * 0.6, y: 0.35, z: 5 - i * 1.05, sy: 0.8 }, 0)
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const l = 2.5 - Math.abs(i - 2.6) * 0.42, z = 2.9 - i * 1.05, x = Math.sin((i + 2) * 0.3) * 0.6; b.box(c, l, 0.2, 0.24, { x: x + s * l * 0.5, y: 0.7, z, rz: s * 0.25 }).box(c, 0.2, 0.9, 0.22, { x: x + s * l * 0.97, y: 0.1, z }) }
    b.taper(c, 1.9, 1.1, 2.4, 1.3, 1.6, { z: 6.8 }).taper(shade(c, 0.95), 1.2, 0.7, 2, 0.8, 1.6, { z: 8.7 }); for (const s of [-1, 1]) b.box(DARK, 0.45, 0.1, 0.5, { x: s * 0.45, y: 1.08, z: 6.9 }).cone(shade(c, 0.9), 0.24, 1.6, { x: s * 0.9, y: 0.8, z: 6.2, rz: -s * 0.9, rx: -0.4 }, 6)
  },
  billboard(s) { const { b } = s; for (const x of [-4, 0, 4]) b.box(DARKWOOD, 0.3, 4.4, 0.3, { x }).box(DARKWOOD, 0.2, 4, 0.2, { x, z: -1.1, rx: 0.5 }); b.box(CREAM, 10, 0.24, 3.8, { y: 3.6, z: -0.4, rx: 0.95 }).box(RED, 10.2, 0.26, 0.3, { y: 5.2, z: -1.5, rx: 0.95 }).box(0x3f8f86, 9.6, 0.26, 1.2, { y: 3.1, z: 0.4, rx: 0.95 }).cylinder(YELLOW, 1.1, 0.28, { x: 3, y: 4.3, z: -0.75, rx: 0.95 }, 14) },
  wagons({ b, kit: { rand } }) {
    ([[RUST, true], [0x7a3a30, false], [0x5d6472, true]] as const).forEach(([c, open], i) => {
      const z = -9.6 + i * 9.6
      b.box(DARK, 2.2, 0.5, 8.6, { y: 0.5, z }).box(c, 2.9, open ? 1.9 : 2.9, 8.4, { y: 1, z }); for (let k = 0; k < 7; k++) b.box(shade(c, 0.75), 3, open ? 1.9 : 2.9, 0.16, { y: 1, z: z - 3.9 + k * 1.3 })
      if (open) { b.box(DARK, 2.5, 0.04, 8, { y: 2.9, z }); for (let k = 0; k < 12; k++) b.blob(shade(i ? 0x3a3836 : 0x9a7550, 0.8 + rand() * 0.4), 0.7 + rand() * 0.5, { x: (rand() - 0.5) * 1.6, y: 2.85, z: z + (rand() - 0.5) * 6.6, sy: 0.6, ry: rand() * 6 }, 0) }
      else { b.gable(shade(c, 1.1), c, 8.5, 0.5, 3.1, { y: 3.9, z, ry: Math.PI / 2 }); for (let k = 0; k < 5; k++) b.box(shade(c, 0.8), 2.6, 0.1, 0.1, { y: 4.3, z: z - 3.4 + k * 1.7 }) }
      for (const v of [-2.8, 2.8]) for (const u of [-1, 1]) b.cylinder(0x3b4048, 0.5, 0.2, { x: u * 0.95 - 0.1, y: 0.5, z: z + v, rz: -Math.PI / 2 }, 9)
    })
  },
  ruins({ b, f, kit: { rand } }) {
    f.poly(0xb99873, blot(12, 12, rand, 0.2), { x: -1, y: 0.03, z: 1 })
    const wall = (x0: number, z0: number, x1: number, z1: number) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.1); for (let i = 0; i < n; i++) { const h = 0.8 + Math.abs(Math.sin(i * 1.3 + x0)) * 2.4; for (let y = 0; y < h; y += 0.6) b.box(shade(0xc99a70, 0.82 + rand() * 0.28), 1.06, 0.56, 1.06, { x: x0 + (x1 - x0) * i / n + 0.5, y, z: z0 + (z1 - z0) * i / n, ry: (rand() - 0.5) * 0.12 }) } }
    wall(-10, -4, 0, -4); wall(-10.5, -3.5, -10.5, 6); wall(0.5, 3, 7.5, 3); for (let i = 0; i < 16; i++) b.box(shade(0xc99a70, 0.8 + rand() * 0.3), 0.7 + rand() * 0.5, 0.5, 0.7, { x: (rand() - 0.5) * 22, z: (rand() - 0.5) * 14 + 1, ry: rand() * 3 })
    for (const [x, z] of [[-6, 1], [-2, 1]]) b.cylinder(0xd0a880, 0.6, 2 + rand() * 1.6, { x, z }, 9).cylinder(0xb98f68, 0.85, 0.35, { x, z }, 9)
  },
  oasis({ b, f, size: r, kit: { rand } }) {
    f.poly(0xa9a862, blot(r * 1.1, 18, rand, 0.2), { y: 0.024 }).poly(0x8a9a4e, blot(r * 0.92, 18, rand, 0.2), { y: 0.028 }).poly(0xdfc890, blot(r * 0.7, 18, rand, 0.12), { y: 0.032 }).poly(0x4f9aa6, blot(r * 0.6, 18, rand, 0.1), { y: 0.036 }).poly(0x3c8494, blot(r * 0.4, 14, rand, 0.2), { y: 0.04 })
    for (let i = 0; i < 9; i++) f.poly(0xa8dbe0, [[-0.9, -0.06], [0.9, -0.06], [0.9, 0.06], [-0.9, 0.06]], { x: (rand() - 0.5) * r * 0.8, y: 0.044, z: (rand() - 0.5) * r * 0.8 })
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + rand() * 0.3, d = r * (0.72 + rand() * 0.16), x = Math.cos(a) * d, z = Math.sin(a) * d; palm(b, x, z, 4.4 + rand() * 2, rand) }
    for (let i = 0; i < 26; i++) { const a = rand() * 6.28, d = r * (0.66 + rand() * 0.36); b.blob(shade(0x6f8f44, 0.8 + rand() * 0.4), 0.3 + rand() * 0.5, { x: Math.cos(a) * d, y: 0.2, z: Math.sin(a) * d, sy: 0.8 }, 0) }
  },
  saucer(s) {
    const { b, l, f, size: r, strata, kit: { rand } } = s
    f.poly(shade(strata[0], 0.6), blot(r * 1.6, 16, rand, 0.3), { y: 0.03 }).poly(shade(strata[0], 0.45), blot(r * 1.2, 14, rand, 0.2), { y: 0.034 }).poly(shade(strata[0], 0.5), [[-3, 0], [3, 0], [2, -26], [-1.6, -26]], { y: 0.032 })
    const t = { y: 0.6, rx: 0.16, rz: 0.1 }; b.cylinder(0xaab4c0, r * 0.4, 1.3, t, 22, r * 0.96).cylinder(0xc4ced8, r * 0.96, 1.1, { ...t, y: 1.86 }, 22, r * 0.5); l.blob(0x8affc8, r * 0.4, { y: 2.7, sy: 0.7 }, 2)
    for (let i = 0; i < 12; i++) l.blob(i % 2 ? 0x8affc8 : 0xffe08a, 0.4, { x: Math.cos(i * 0.524) * r * 0.76, y: 2.35 - Math.sin(i * 0.524) * r * 0.12 + Math.cos(i * 0.524) * r * 0.07, z: Math.sin(i * 0.524) * r * 0.76 }, 0); light(s, 0, 0, r * 2.2, 0x5affb0)
  },
  solar({ b }) { for (const z of [-8, 0, 8]) for (let i = 0; i < 8; i++) { const x = -11.4 + i * 3.25; b.box(STEEL, 0.2, 1.2, 0.2, { x, z }).box(0xc9ced4, 3.1, 0.1, 3, { x, y: 1.4, z, rx: 0.4 }).box(0x27406e, 2.9, 0.06, 2.8, { x, y: 1.48, z, rx: 0.4 }); for (const u of [-0.7, 0, 0.7]) b.box(0x7f9ac0, 0.05, 0.03, 2.8, { x: x + u, y: 1.55, z, rx: 0.4 }); b.box(0x7f9ac0, 2.9, 0.03, 0.05, { x, y: 1.55, z, rx: 0.4 }) } },
  xmastree(s) {
    const { b, l, f, kit: { rand } } = s, ring = (n: number, r: number, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + i / n * Math.PI * 2; return { x: Math.cos(a) * r, z: Math.sin(a) * r } })
    f.poly(0xc9b7a8, blot(9, 20, rand, 0.03), { y: 0.03 }).poly(0xb7a394, blot(6.4, 20, rand, 0.03), { y: 0.034 })
    b.cylinder(0x7d5d43, 2.2, 1.3, {}, 12).cylinder(0x5b4636, 0.6, 2, {}, 8)
    for (let i = 0; i < 6; i++) { const r = 5.4 - i * 0.85, y = 1.4 + i * 1.9; b.cone(shade(0x2f6b45, 0.85 + i * 0.07), r, 3.4, { y, ry: i * 0.4 }, 13).cone(0xeaf0ff, r * 0.84, 2.9, { y: y + 0.55, ry: i * 0.4 }, 13); ring(18 - i * 2, r * 0.94, i * 0.5).forEach((p, k) => l.blob([0xffd27a, 0x7fd4ff, 0xff6a7a, 0xfff6e4][k % 4], 0.24, { ...p, y: y + 0.24 }, 0)) }
    l.poly(0xffe08a, ring(10, 1).map(({ x, z }, i): [number, number] => i % 2 ? [x * 0.7, z * 0.7] : [x * 1.6, z * 1.6]), { y: 14.6 })
    ring(12, 7.6).forEach((p, i) => { const c = [RED, 0x14713c, YELLOW, 0x4b6fa5][i % 4], z = 0.8 + rand() * 0.6; b.box(c, z, z * 0.8, z, { ...p, ry: i }).box(CREAM, z * 0.2, z * 0.84, z * 1.04, { ...p, ry: i }) }); light(s, 0, 0, 15)
  },
  igloo({ b, size: r, kit: { rand } }) { b.blob(0xf2f6ff, r, { sy: 0.8 }, 2).box(0xe2eaf8, r * 0.8, r * 0.42, r * 0.9, { z: r * 1.1 }).box(DARK, r * 0.45, r * 0.3, 0.06, { z: r * 1.56 }); for (let i = 0; i < 14; i++) { const a = rand() * 6.28, e = 0.4 + rand() * 0.9; b.box(0xd3ddf0, 0.9, 0.05, 0.5, { x: Math.cos(a) * Math.cos(e) * r, y: Math.sin(e) * r * 0.8, z: Math.sin(a) * Math.cos(e) * r, ry: -a + Math.PI / 2, rx: Math.PI / 2 - e }) } },
  snowmen({ b }) { ([[-2.4, 1.1, RED], [0, 1.4, 0x3f8f86], [2.4, 0.9, YELLOW]] as const).forEach(([x, k, c]) => { b.blob(0xf6f9ff, k, { x, y: k * 0.7 }, 2).blob(0xf6f9ff, k * 0.72, { x, y: k * 1.9 }, 2).cylinder(c, k * 0.62, k * 0.24, { x, y: k * 2.35 }, 10).blob(0xffffff, k * 0.5, { x, y: k * 2.9 }, 2).cylinder(DARK, k * 0.6, 0.08, { x, y: k * 3.2 }, 12).cylinder(DARK, k * 0.38, k * 0.5, { x, y: k * 3.2 }, 12).cone(0xff8a2a, k * 0.1, k * 0.6, { x, y: k * 2.9, z: k * 0.4, rx: Math.PI / 2 }, 6); for (const s of [-1, 1]) b.box(DARKWOOD, k * 1.3, 0.08, 0.08, { x: x + s * k * 1.1, y: k * 2, rz: s * 0.4 }) }) },
  pond({ f, size: r, kit: { rand } }) {
    const n = 26; f.poly(0xffffff, blot(r * 1.08, n, rand, 0.14), { y: 0.024 }).poly(0xa9cfe4, blot(r, n, rand, 0.1), { y: 0.028 }).poly(0xc2e0f0, blot(r * 0.8, n, rand, 0.14), { y: 0.032 }).poly(0xb4d7ea, blot(r * 0.5, 16, rand, 0.3), { y: 0.036 })
    for (let i = 0; i < r; i++) { const a = rand() * 6.3, d = r * 0.8 * Math.sqrt(rand()), l = 1 + rand() * 5; f.quad(0xecf7ff, l, 0.09, Math.cos(a) * d, Math.sin(a) * d, 0.042, rand() * 3).quad(0x8dbad2, l * 0.6, 0.07, Math.cos(a) * d + 0.4, Math.sin(a) * d + 0.5, 0.041, rand() * 3) }
    for (let i = 0; i < r / 5; i++) { const a = rand() * 6.3, d = r * 0.7 * Math.sqrt(rand()); f.poly(0xf4f8ff, blot(1.5 + rand() * 3, 9, rand, 0.4), { x: Math.cos(a) * d, y: 0.046, z: Math.sin(a) * d }) }
  },
  playa({ f, size: r, kit: { rand } }) { // a dry lake: plates of cracked mud
    f.poly(0xa9977f, blot(r * 1.08, 30, rand, 0.1), { y: 0.012 }).poly(0x6f6054, blot(r, 30, rand, 0.06), { y: 0.015 })
    const s = 3.1
    for (let i = -Math.ceil(r / s); i <= r / s; i++) for (let j = -Math.ceil(r / s); j <= r / s; j++) {
      const x = (i + (j & 1) * 0.5) * s + (rand() - 0.5) * 0.5, z = j * s * 0.88 + (rand() - 0.5) * 0.5; if (Math.hypot(x, z) > r * 0.96) continue
      f.poly(shade(0xcab89c, 0.86 + rand() * 0.2), blot(s * 0.56, 6, rand, 0.12).map(([u, v]): [number, number] => [u * 0.866 - v * 0.5, u * 0.5 + v * 0.866]), { x, y: 0.018, z })
    }
  },
  cars({ b, f, kit: { rand } }) { f.poly(0x9a7a55, blot(6, 10, rand, 0.4), { y: 0.03 }); car(b, 0xa8623f, -3, 0, 0, true); car(b, 0x6f8f8a, 2.5, 1, Math.PI, true); for (let i = 0; i < 4; i++) b.cylinder(DARK, 0.5, 0.26, { x: 0.2 + rand() * 1.4, y: i * 0.02, z: -3 + rand() * 1.6 }, 11) },
  graves({ b, kit: { rand } }) { for (let i = 0; i < 6; i++) { const x = -3.4 + (i % 3) * 3.4, z = -1.4 + Math.floor(i / 3) * 3; b.box(0x8f6f50, 1.2, 0.2, 2, { x, z: z + 0.9 }).box(DARKWOOD, 0.18, 1.5, 0.14, { x, z, rz: (rand() - 0.5) * 0.3 }).box(DARKWOOD, 0.9, 0.18, 0.14, { x, y: 0.95, z, rz: (rand() - 0.5) * 0.3 }) } fence(b, -5.4, 3.4, 5.4, 3.4); fence(b, -5.4, -2.6, 5.4, -2.6); fence(b, -5.4, -2.6, -5.4, 3.4); fence(b, 5.4, -2.6, 5.4, 3.4) },
  tents(s) { const { b, l } = s; for (const [x, z, c] of [[-4, 0, 0xd98f4a], [4, 1, 0x4f8f8a]] as const) b.taper(c, 4.6, 2.4, 4.6, 0.3, 0.3, { x, z, ry: 0.3 }).box(shade(c, 0.7), 1.3, 1.3, 0.1, { x: x + 0.6, z: z + 2.1, ry: 0.3, rx: -0.6 }); for (let i = 0; i < 7; i++) b.blob(0x7d7872, 0.25, { x: Math.cos(i * 0.9) * 0.9, y: 0.1, z: 4 + Math.sin(i * 0.9) * 0.9 }, 0); l.cone(0xff9d2e, 0.4, 0.9, { y: 0.1, z: 4 }, 6); barrel(b, 0, -1.6); light(s, 0, 4, 7, 0xff9d4a) },
}

function palm(b: Batch, x: number, z: number, h: number, rand: () => number) {
  const a = rand() * 6.3, dx = Math.cos(a) * 0.7, dz = Math.sin(a) * 0.7
  for (let i = 0; i < 4; i++) b.cylinder(i % 2 ? 0x8a6a4a : 0x7a5c40, 0.24 - i * 0.03, h / 4 + 0.1, { x: x + dx * (i / 4) ** 2, y: i * h / 4, z: z + dz * (i / 4) ** 2 }, 6)
  for (let i = 0; i < 9; i++) { const t = i / 9 * 6.28 + rand() * 0.3, g = shade(0x6f9a44, 0.8 + rand() * 0.45); b.box(g, 0.6, 0.06, 1.7, { x: x + dx + Math.sin(t) * 0.8, y: h + 0.05, z: z + dz + Math.cos(t) * 0.8, ry: t, rx: -0.12 }).taper(shade(g, 0.88), 0.55, 0.06, 1.5, 0.1, 1.5, { x: x + dx + Math.sin(t) * 2.2, y: h - 0.35, z: z + dz + Math.cos(t) * 2.2, ry: t, rx: 0.45 }) }
  b.blob(0x7a5c40, 0.36, { x: x + dx, y: h, z: z + dz }, 0)
}
function wreckedBus(b: Batch, x: number, z: number, ry: number) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (u: number, v: number, y = 0) => ({ x: x + u * c + v * s, y, z: z - u * s + v * c, ry })
  b.box(0xc98a3c, 2.6, 1.3, 8.6, at(0, 0, 0.2)).box(0xd8c3a0, 2.6, 1.6, 8.5, at(0, 0, 1.5)).taper(0xc9b490, 2.6, 0.2, 8.5, 2.2, 8, at(0, 0, 3.1))
  for (let i = 0; i < 6; i++) b.box(DARK, 2.64, 0.8, 0.8, at(0, -3.2 + i * 1.25, 1.8))
  for (const [u, v, w, d] of [[-0.5, -2.4, 1, 1.6], [0.6, 0.6, 0.8, 1.2], [-0.3, 2.4, 1.2, 0.9]]) b.box(RUST, w, 0.03, d, at(u, v, 3.3))
  b.box(DARK, 1.1, 0.05, 1.1, at(0.2, -0.8, 3.31))
}

/** What shuts a dead end. The track arrives from -z. */
export const ENDS: Record<End, (s: Spot) => void> = {
  roadblock({ b, l }) {
    for (const z of [0, 0.02]) for (let k = -3; k <= 2; k++) b.box((k + (z ? 1 : 0)) % 2 ? 0xffffff : RED, 2.1, z ? 0.05 : 0.6, z ? 0.7 : 0.4, { x: (k + 0.5) * 2.1, y: z ? 1.5 : 0.9 })
    for (const x of [-6.4, -2.1, 2.1, 6.4]) b.box(0x4a4b52, 0.3, 1.5, 0.3, { x }).box(0x77757a, 0.8, 0.25, 1.7, { x })
    for (const x of [-5, 0, 5]) { b.cylinder(DARK, 0.2, 0.3, { x, y: 1.5 }, 8); l.blob(0xff9d2e, 0.26, { x, y: 1.95 }, 0) }
  },
  rockfall({ b, strata, kit: { rand } }) { for (let i = 0; i < 26; i++) { const s = 0.25 + rand() * 0.8; b.blob(shade(strata[Math.floor(rand() * 2)], 0.8 + rand() * 0.35), s, { x: (rand() - 0.5) * 12, y: s * 0.3, z: -7 + rand() * 6, sy: 0.8, ry: rand() * 6, rx: rand() * 3 }, 0) } },
  mine({ b, l, kit: { rand } }) {
    b.box(0x14110f, 5, 3.6, 3, { z: 1.6 }); for (const x of [-2.9, 2.9]) b.box(DARKWOOD, 0.7, 4, 0.7, { x, z: 0 }); b.box(WOOD, 7.4, 0.7, 0.9, { y: 3.9, z: 0 }).box(shade(WOOD, 1.15), 7.4, 0.1, 5, { y: 4.4, z: 2.4 }); for (let i = 0; i < 8; i++) b.box(shade(WOOD, 0.7 + rand() * 0.4), 0.8, 0.14, 5.1, { x: -3.2 + i * 0.92, y: 4.42, z: 2.4 })
    for (const x of [-5, 5]) b.box(DARKWOOD, 2.6, 1.2, 0.4, { x, z: 0 })
    for (let i = 0; i < 26; i++) b.box(shade(WOOD, 0.75 + rand() * 0.3), 1.6, 0.12, 0.26, { y: 0.03, z: -14 + i * 0.6 }); for (const x of [-0.5, 0.5]) b.box(STEEL, 0.1, 0.12, 15.4, { x, y: 0.14, z: -6.4 })
    cart(b, 0, -1.6, 0, RUST); for (const x of [-2.2, 2.2]) l.blob(0xffd27a, 0.22, { x, y: 3.3, z: -0.5 }, 0)
  },
  wreck({ b, kit: { rand } }) { wreckedBus(b, -1.6, 0, Math.PI / 2 + 0.1); car(b, 0xa8623f, 4.8, -0.6, 0.5, true); barrel(b, 3.2, -2, RED); barrel(b, 6.6, 0.6, 0x4b6fa5); for (let i = 0; i < 9; i++) b.box(shade(RUST, 0.8 + rand() * 0.4), 0.4 + rand() * 0.7, 0.08, 0.3 + rand() * 0.5, { x: (rand() - 0.5) * 11, z: -3 - rand() * 5, ry: rand() * 3 }) },
}

/** A fingerpost to a delivery, its board tipped up to be read from above. It goes over when the truck hits it. */
export function signpost(s: Sign, root: Group): Moving {
  const text = s.place.toUpperCase(), w = text.length * 0.63 + 0.2, a = s.yaw - Math.PI / 2, back = Math.cos(a) < -0.01 // so the name is never upside down
  const sign = new Group(), board = new Group(), pole = new Batch().cylinder(DARKWOOD, 0.13, 2.5, {}, 7).blob(shade(DARKWOOD, 1.2), 0.32, { sy: 0.4 }, 0).mesh(flat()), ry = back ? Math.PI : 0, yaw = a + ry, fall = new Vector3()
  const arrow = (g: number): [number, number][] => [[w / 2 + 1 + g * 1.5, 0], [w / 2 + 0.15 + g * 0.6, 0.68 + g], [-w / 2 - 0.15 - g, 0.68 + g], [-w / 2 - 0.15 - g, -0.68 - g], [w / 2 + 0.15 + g * 0.6, -0.68 - g]]
  board.add(new Batch().prism(0x24262c, arrow(0.14), 0.12, { ry }).prism(0xfff6e4, arrow(0), 0.06, { y: 0.12, ry }).mesh(flat()))
  words({ signs: [board] }, text, '#24262c', w, back ? 0.1 : -0.1, 0, 0, 0.2)
  board.position.y = 2.3; board.rotation.set(0.45, yaw, 0, 'YXZ')
  sign.position.set(s.x, 0, s.z); sign.add(pole, board); root.add(sign)
  let fell = 0
  return time => {
    if (!s.down) return
    fell ||= time
    const t = Math.min(1, (time - fell) ** 2 * 5), tilt = t * 1.5 // the post goes right over, and the board lands flat, a little askew
    pole.quaternion.setFromAxisAngle(fall.set(s.dz, 0, -s.dx), tilt)
    board.position.set(s.dx * Math.sin(tilt), Math.cos(tilt), s.dz * Math.sin(tilt)).multiplyScalar(2.3); board.rotation.set(0.45 * (1 - t), yaw + 0.4 * t, 0)
  }
}
