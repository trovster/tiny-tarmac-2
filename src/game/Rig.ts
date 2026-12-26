import { clamp } from './Vehicle'

/**
 * Where the truck's bed and cab sit above its wheels (m, in the body's own frame, measured from the axle line).
 * The bed rolls over the chassis and a wheel under it moves up as the suspension compresses: a wheel must never come
 * through the bed. In Tiny Tarmac the bed sat right on the wheels, so every wobble pushed them through. See tests/sim.test.mjs.
 */
export const RIG = {
  axleTop: 0.85, // the top of a wheel at rest
  travel: 0.18, // the most suspension compression that is drawn (the physics allows 0.4: the wheel just sinks into the ground instead)
  halfWidth: 1.47, // half the width of the bed and cab: the corner that dips as the body rolls
  raise: 0.75, // how far the bed and cab are lifted above where Tiny Tarmac had them
  under: 0.7 + 0.75, // the lowest underside of the bed or cab after lifting
  maxTilt: 0.25, // the most the body is drawn rolled over its chassis (rad)
}
/** The extra roll that is drawn over the real suspension roll, kept inside what the clearance allows. */
export const tilt = (lean: number, roll: number) => clamp(lean - roll, -RIG.maxTilt, RIG.maxTilt)
/** Gap (m) between the top of a wheel and the underside of the bed corner above it, for the compression and tilt that are drawn. Negative means the wheel comes through. */
export const gap = (compression: number, extra: number, rig = RIG) => rig.under - rig.halfWidth * Math.sin(Math.min(Math.abs(extra), rig.maxTilt)) - (rig.axleTop + Math.min(compression, rig.travel))
export const clearance = (extra: number) => gap(RIG.travel, extra)
