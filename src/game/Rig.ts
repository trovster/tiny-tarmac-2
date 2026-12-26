/**
 * Where the truck's bed and cab sit above its wheels (m, in the body's own frame, measured from the axle line).
 * The bed rolls over the chassis, and a wheel under it must never come through: see tests/truck.test.mjs.
 */
export const RIG = {
  wheelTop: 1.0, // the top of a wheel at rest, plus the suspension travel a bump or a cornering roll uses (0.15)
  halfWidth: 1.47, // half the width of the bed and cab: the corner that dips as the body rolls
  under: 1.4, // the lowest underside of the bed or cab after it has been raised
  raise: 0.7, // how far the body is lifted above where it used to sit (it was 0.7 and the wheels came through)
  maxTilt: 0.25, // the most the body is drawn rolled over its chassis (rad)
}
/** Gap between the top of the wheel and the underside of the bed corner that dips furthest, when rolled by `tilt`. Negative means a wheel comes through. */
export const clearance = (tilt: number, rig = RIG) => rig.under - rig.wheelTop - rig.halfWidth * Math.sin(Math.min(Math.abs(tilt), rig.maxTilt))
