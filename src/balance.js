// The random choices describe muscle response and support, never damage.
// Keep separate bags for each type of hit so changing modes or resetting
// the room doesn't continually select the same recovery attempt.
import { clamp } from './engine.js'
export const range = (lo, hi) => lo + (hi - lo) * Math.random()
function choice(actor, key, count) {
  actor.bags ??= {}
  const bag = (actor.bags[key] ??= { left: [], last: -1 })
  if (!bag.left.length) {
    bag.left = Array.from({ length: count }, (_, i) => i)
  }
  const options = bag.left.filter((i) => i !== bag.last)
  bag.last = options[Math.floor(Math.random() * options.length)]
  bag.left.splice(bag.left.indexOf(bag.last), 1)
  return bag.last
}

// Catch on the forward foot, yield on the wounded side, overcorrect
// toward the other foot, or pivot across it. The solver decides the landing.
const strategies = [
  { advance: 1.38, lateral: 0.24, yaw: -0.08, reach: 1.35, delay: 0.94, fold: 0.33 },
  { advance: 0.55, lateral: 1.69, yaw: 0.19, reach: 0.62, delay: 0.86, fold: 0.1 },
  { advance: 1.02, lateral: -0.89, yaw: -0.29, reach: 1.03, delay: 1.16, fold: 0.23 },
  { advance: 0.85, lateral: 0.93, yaw: 0.51, reach: 0.85, delay: 1.04, fold: 0.18 },
]
export function balance(a, leg, side, force, fall) {
  const key = (a.human ? 'npc' : 'dummy') + (leg ? 'leg' : 'body') + (fall ? 'fall' : 'step')
  const index = choice(a, key, strategies.length)
  const s = strategies[index]
  const motion = a.parts[3].momentum.clone().applyQuaternion(a.inv)
  const weight = clamp(
    (a.parts[3].g.position.clone().sub(a.origin).applyQuaternion(a.inv).x - a.travel.x) * 6,
    -0.55,
    0.55,
  )
  const foot = side < 0 ? 6 : 12
  const lead = a.parts[foot].g.position
    .clone()
    .sub(a.parts[18 - foot].g.position)
    .applyQuaternion(a.inv).z
  return {
    index,
    forward: clamp(s.advance + range(-0.13, 0.13) + lead * 0.33 + motion.z * 0.12, 0.46, 1.62),
    side: clamp(side * s.lateral + weight + range(-0.16, 0.16) + motion.x * 0.23, -1.8, 1.8),
    turn: side * s.yaw + range(-0.08, 0.08),
    reach: s.reach * range(0.88, 1.09),
    delay: clamp(s.delay * range(0.94, 1.06) - (force - 1) * 0.07, 0.8, 1.22),
    fold: s.fold + range(-0.035, 0.035),
    step: range(0.86, 1.14),
    motion,
  }
}
