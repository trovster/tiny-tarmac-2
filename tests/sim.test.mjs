import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { modules } from './harness.mjs'

const { server, result: [{ Vehicle }, T, R, { Bot }, { stickDrive }, Storage, { unlocked }, { RIG, clearance, gap, tilt }] } =
  await modules(['game/Vehicle', 'world/Terrain', 'game/Run', 'game/Bot', 'game/Input', 'game/Storage', 'ui/UI', 'game/Rig'])
after(() => server.close())
const DT = 1 / 120, idle = { steer: 0, throttle: 0, brake: 0, handbrake: 0 }
const open = { surfaceAt: () => ({ grip: 1, drag: 1 }), heightAt: () => 0, postsNear: () => [], wallsNear: () => [] }
function truck(boxes = 0, speed = 0) {
  const v = new Vehicle(); v.setBoxes(boxes); v.reset(0, 0, 0); drive(v, 1)
  while (v.speed < speed) v.step(DT, { ...idle, throttle: 1 }, open)
  return v
}
function drive(v, seconds, input = idle, world = open, each) {
  for (let t = 0; t < seconds; t += DT) { v.step(DT, { ...idle, ...(typeof input === 'function' ? input(t) : input) }, world); each?.(v) }
}
/** A swerve: hard one way, then hard the other. */
const flick = t => ({ steer: t < 0.7 ? 1 : t < 1.4 ? -1 : 0, throttle: 1 })
const level = id => T.LEVELS.find(l => l.id === id)

test('levels: the road runs inside the walls, and every stop is on a loop off it', () => {
  for (const def of T.LEVELS) {
    const lv = T.buildLevel(def), terrain = new T.Terrain(lv)
    assert(lv.road.every(p => Math.abs(p.x) < T.WORLD.x - 20 && Math.abs(p.z) < T.WORLD.z - 20), def.id)
    assert.equal(lv.stops.length, T.STOPS)
    for (const s of lv.stops) assert(terrain.nearest(s.x, s.z).d < 1, `${def.id}: stop ${s.x},${s.z} is off the tracks`)
    assert.deepEqual(T.buildLevel(def).stops, lv.stops, 'always the same level')
  }
})
test('levels: shortcuts really are shorter, and the right number are dead ends', () => {
  for (const def of T.LEVELS) {
    const lv = T.buildLevel(def), cuts = lv.tracks.slice(1 + T.STOPS * 2)
    assert.equal(cuts.length, def.shortcuts, def.id)
    assert.equal(cuts.filter(t => t.shut).length, def.deadEnds, def.id)
    for (const t of cuts.filter(t => !t.shut)) {
      const [a, b] = [t.pts[0], t.pts.at(-1)]
      assert(T.closest(lv.road, a.x, a.z).d < 0.5 && T.closest(lv.road, b.x, b.z).d < 0.5, 'joins the road at both ends')
      const near = q => lv.road.reduce((best, p, i) => Math.hypot(p.x - q.x, p.z - q.z) < Math.hypot(lv.road[best].x - q.x, lv.road[best].z - q.z) ? i : best, 0), start = near(a), end = near(b)
      assert(T.length(lv.road.slice(start, end + 1)) > T.length(t.pts) + 40, `${def.id}: a shortcut that saves nothing`)
    }
  }
})
test('levels: a dead end really is shut, and has no way round', () => {
  for (const def of T.LEVELS.filter(l => l.deadEnds)) {
    const lv = T.buildLevel(def), terrain = new T.Terrain(lv)
    for (const t of lv.tracks.filter(t => t.shut)) {
      const { at, yaw } = t.shut, v = new Vehicle()
      for (const sway of [0, 0.5, -0.5]) {
        v.reset(at.x - Math.sin(yaw) * 30, at.z - Math.cos(yaw) * 30, yaw); v.setBoxes(0)
        drive(v, 14, tt => ({ throttle: 1, steer: sway * Math.sin(tt) }), terrain)
        const past = (v.position.x - at.x) * Math.sin(yaw) + (v.position.z - at.z) * Math.cos(yaw)
        assert(past < 4, `${def.id}: drove ${past.toFixed(1)} m past a ${t.shut.kind}`)
      }
    }
  }
})
test('surfaces: tarmac grips, dirt is looser, sand drags, and snow takes grip from all of them', () => {
  const lv = T.buildLevel(level('dust')), t = new T.Terrain(lv), road = lv.road[40], dirt = lv.tracks[1].pts[3]
  assert.equal(t.kindAt(road.x, road.z), 'tarmac'); assert.equal(t.kindAt(dirt.x, dirt.z), 'dirt'); assert.equal(t.kindAt(0, 400), 'sand')
  const g = (x, z) => t.surfaceAt(x, z)
  assert(g(road.x, road.z).grip > g(dirt.x, dirt.z).grip && g(dirt.x, dirt.z).grip > g(0, 400).grip)
  assert(g(road.x, road.z).drag < g(dirt.x, dirt.z).drag && g(dirt.x, dirt.z).drag < g(0, 400).drag)
  const snowy = new T.Terrain(T.buildLevel(level('christmas'))), r = snowy.level.road[40]
  assert(snowy.surfaceAt(r.x, r.z).grip < 0.8)
})
test('surfaces: the same truck is slower on sand than on tarmac', () => {
  const top = kind => { const v = truck(5), w = { ...open, surfaceAt: () => ({ tarmac: { grip: 1, drag: 1 }, sand: { grip: 0.7, drag: 11 } })[kind] }; drive(v, 14, { throttle: 1 }, w); return v.speed }
  assert(top('sand') < top('tarmac') - 3, `${top('sand')} / ${top('tarmac')}`)
})

test('truck: settles level and still', () => {
  for (const n of [0, 5]) { const v = truck(n); drive(v, 3); assert(v.up.y > 0.999); assert(v.speed < 0.02); assert.equal(v.grounded, 4) }
})
test('truck: steering right turns to the driver\'s right', () => {
  const v = truck(0, 5); drive(v, 1, { steer: 1 }) // heading south, so right is west
  assert(v.position.x < -0.5, String(v.position.x))
})
test('truck: a full load leans further, and neither ever topples', () => {
  const peak = n => { const v = truck(n, 10); let most = 0; drive(v, 4, flick, open, v => { most = Math.max(most, Math.abs(v.lean)); assert(v.up.y > 0.9) }); return most }
  const empty = peak(0), full = peak(5)
  assert(empty > 0.1 && full > empty * 1.2, `${empty} / ${full}`)
})
test('truck: the wheels never come through the bed, however hard it wobbles', () => {
  assert(clearance(RIG.maxTilt) > 0, 'no clearance at the largest tilt that is drawn')
  // Tiny Tarmac drew the bed at the height of the wheels and the full compression: that is what pushed them through.
  assert(gap(0.39, RIG.maxTilt, { ...RIG, raise: 0, under: 0.7, travel: 0.4 }) < 0)
  // Flick a truck at speed, on grippy and slippery ground, empty and full, and check the gap every step.
  for (const grip of [1, 0.5]) for (const n of [0, 5]) {
    const v = truck(n, 12), world = { ...open, surfaceAt: () => ({ grip, drag: 1 }) }; let least = Infinity, compression = 0
    drive(v, 4, flick, world, v => { for (const w of v.wheels) { least = Math.min(least, gap(w.compression, tilt(v.lean, v.roll))); compression = Math.max(compression, w.compression) } })
    assert(least > 0, `a wheel came ${(-least).toFixed(2)} m through the bed (grip ${grip}, ${n} boxes, suspension ${compression.toFixed(2)} m)`)
  }
})

const place = (run, p, yaw = 0) => { run.vehicle.reset(p.x, p.z, yaw); run.step(DT, idle) }
test('run: starts full, and the arrow points to the first stop', () => {
  for (const def of T.LEVELS) { const r = new R.Run(def); assert.equal(r.onboard, 5); assert.equal(r.target.kind, 'stop'); assert.deepEqual([r.target.x, r.target.z], [r.level.stops[0].x, r.level.stops[0].z]) }
})
test('run: delivers one package per stop, in order, and finishes after five', () => {
  const r = new R.Run(T.LEVELS[0])
  for (let i = 0; i < 5; i++) {
    assert.equal(r.stop, i); place(r, r.level.stops[i])
    for (let t = 0; t < 1; t += DT) r.step(DT, idle)
    assert.equal(r.onboard, 4 - i)
  }
  assert(r.done); assert.equal(r.stop, 5)
})
test('run: a moving truck, or one outside the bay, delivers nothing', () => {
  const r = new R.Run(T.LEVELS[0]), s = r.level.stops[0]
  place(r, s); r.vehicle.velocity.set(0, 0, 8); for (let t = 0; t < 0.3; t += DT) { r.vehicle.velocity.set(0, 0, 8); r.step(DT, idle) }
  assert.equal(r.onboard, 5)
  place(r, { x: s.x + T.BAY + 3, z: s.z }); for (let t = 0; t < 2; t += DT) r.step(DT, idle)
  assert.equal(r.onboard, 5)
})
test('run: a hard hit loses one package onto a track, and the arrow points to it', () => {
  const r = new R.Run(T.LEVELS[0]), wall = r.level.walls.find(w => w.r === 4 && w.z0 === w.z1 && w.z0 > 0)
  r.vehicle.reset(0, wall.z0 - 20, 0); r.vehicle.velocity.z = 12
  for (let t = 0; t < 3 && !r.lost; t += DT) r.step(DT, { ...idle, throttle: 1 })
  for (let t = 0; t < 0.5; t += DT) r.step(DT, idle)
  assert.equal(r.lost, 1); assert.equal(r.onboard, 4)
  const [p] = r.dropped; assert.deepEqual([r.target.x, r.target.z], [p.x, p.z]); assert(r.terrain.nearest(p.x, p.z).d < 0.5)
  assert(!r.level.tracks.some(t => t.shut && t.pts.slice(-4).some(q => Math.hypot(q.x - p.x, q.z - p.z) < 3)), 'dropped into a dead end')
  r.dropped.forEach(d => { d.age = 2 }); place(r, p); assert.equal(r.onboard, 5); assert.equal(r.dropped.length, 0)
})
test('run: far from every track for a few seconds is lost, and the arrow points back to the road', () => {
  const r = new R.Run(T.LEVELS[0]), p = { x: 0, z: -200 }
  assert(r.terrain.nearest(p.x, p.z).d > T.LOST, 'pick a point further from the road')
  place(r, p); for (let t = 0; t < 3; t += DT) r.step(DT, idle)
  assert(r.astray); assert.equal(r.target.kind, 'road')
  assert(r.events.some(e => e.type === 'lost'))
  place(r, r.level.road[30]); r.step(DT, idle)
  assert(!r.astray); assert.equal(r.target.kind, 'stop')
})
test('run: recovering puts the truck on a track, upright, facing along it', () => {
  const r = new R.Run(T.LEVELS[0]); r.vehicle.reset(0, -200, 2); r.vehicle.rotation.setFromAxisAngle({ x: 0, y: 0, z: 1 }, 3)
  for (let t = 0; t < 3; t += DT) r.step(DT, idle)
  assert(r.vehicle.up.y > 0.9); assert(r.terrain.nearest(r.vehicle.position.x, r.vehicle.position.z).d < 1)
})
test('run: stars', () => {
  const [d] = T.LEVELS
  assert.deepEqual(R.starsFor(d, d.par, 0), [true, true, true]); assert.deepEqual(R.starsFor(d, d.par + 1, 2), [true, false, false])
})

test('the bot finishes every level in the par time, without dropping a package or getting lost', () => {
  for (const def of T.LEVELS) {
    const r = new R.Run(def), bot = new Bot(r)
    while (!r.done && r.time < def.par * 2) { r.step(DT, bot.input(DT)); assert(!r.astray, `${def.id}: the bot got lost`) }
    assert(r.done, `${def.id} not finished`); assert.equal(r.lost, 0)
    assert(r.time <= def.par && r.time > def.par * 0.9, `${def.id}: par ${def.par} but the bot took ${r.time.toFixed(1)}`)
  }
})

test('thumbstick: turns the short way round to the heading, and backs up when pulled behind', () => {
  assert.equal(stickDrive(0.1, 0, 0).throttle, 0)
  assert(stickDrive(1, 0, 0).steer < 0); assert(stickDrive(1, 0, Math.PI).steer > 0)
  const ahead = stickDrive(0, 1, 0); assert.equal(ahead.throttle, 1); assert(Math.abs(ahead.steer) < 1e-6)
  const back = stickDrive(0, -1, 0); assert.equal(back.throttle, 0); assert.equal(back.brake, 1)
})

test('progress: finishing a level opens the next, stars are kept, and unreadable data starts fresh', () => {
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) } })
  assert.deepEqual([0, 1, 2].map(unlocked), [true, false, false])
  Storage.saveLevel('dust', 100, [true, true, false])
  assert.deepEqual([0, 1, 2].map(unlocked), [true, true, false])
  assert.deepEqual(Storage.saveLevel('dust', 120, [true, false, true]), { best: { time: 100, stars: [true, true, true] }, record: false })
  for (const bad of ['{oops', '7', '{"time":"x"}', '[]']) { data.set('tt2:best:dust', bad); assert.equal(Storage.loadBest('dust'), null, bad); assert(!unlocked(1)) }
  globalThis.location = { search: '?unlock' }
  try { assert(T.LEVELS.every((_, i) => unlocked(i))) } finally { delete globalThis.location }
  assert(!unlocked(1))
})
