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

// How each part of the leg gives in. `forward` and `side` lean the response
// chosen above, where 0.8 forward is straight down and a negative side is
// away from the wound. `time` is how long the leg still holds and `other` how
// much of the good leg goes with it.
const GIVES = {
  // Off the hurt foot at once: hops back on the good one, then sits down.
  foot: { forward: 0.5, side: 0.35, time: 1, other: 0.7, brace: 1, pull: 0.5, sit: 0.5 },
  // The foot turns over and there is nothing on that side any more.
  ankle: { forward: 0.85, side: 1.35, time: 0.82, other: 0.75, brace: 1, pull: 0.7, sit: 0.2 },
  // The leg is swept back and the body goes on without it.
  shin: { forward: 1.95, side: 0.3, time: 0.9, other: 0.55, brace: 1.25, pull: 0.9 },
  // Drops straight onto that knee.
  knee: {
    forward: 1.05,
    side: 0.55,
    time: 0.72,
    other: 0.35,
    brace: 1,
    pull: 0.6,
    sit: 0.12,
    kneel: 0.4,
  },
  // The strength runs out little by little and they sit back.
  thigh: { forward: 0.42, side: 0.85, time: 1.5, other: 0.9, brace: 0.9, pull: 0.6, sit: 0.62 },
}
const BEHIND = {
  forward: 1.45,
  side: 0.15,
  time: 0.75,
  other: 0.15,
  brace: 1.2,
  pull: 0.7,
  kneel: 0.55,
}
export function givesWay(a, response, side, spot) {
  // Hit from behind, any part of the leg folds the knee forwards.
  const g = a.dirZ > 0.45 && spot !== 'foot' ? BEHIND : GIVES[spot] || GIVES.thigh
  const pull = g.pull * range(0.75, 1.1)
  response.forward += (g.forward - response.forward) * pull
  response.side += (side * g.side - response.side) * pull
  // With no life left nothing is held back or let go of on purpose.
  if (!a.hp) return { ...g, sit: 0, kneel: 0, time: 1, other: 1, brace: 1 }
  const both = a.hurt.legL && a.hurt.legR
  // Whoever was moving forward can't sit back from it.
  const sit = Math.random() < (g.sit || 0) - 0.6 * Math.max(0, response.motion.z) ? range(0.7, 1) : 0
  return { ...g, sit, time: both ? 0.7 : g.time * range(0.88, 1.12), other: both ? 0 : g.other }
}
