// How steady the weapon is in the hands: the circle on the screen, where in it
// a bullet goes, the sway and the climb of the recoil. The circle never lies.
// It is the real cone of the shot, and the point inside it is drawn at random,
// so the chance of a hit is how much of the circle the target fills.
// Angles are in radians and time is the time of the simulation.
import { clamp, mix } from './engine.js'
import { range } from './balance.js'

const ease = (dt, time) => 1 - Math.exp(-dt / time)
export const sights = {
  // How settled the aim is, from 0 when the weapon comes up to 1.
  calm: 0,
  // What the last shots, the steps and the wounds add.
  heat: 0,
  stride: 0,
  shock: 0,
  // Half of the angle of the cone, and where the hands have drifted to.
  cone: 0,
  x: 0,
  y: 0,
  // What the recoil turns the view by in this step.
  climb: 0,
  drift: 0,
  // The breath left for the scope, from 0 to 1, and if it is being held.
  air: 1,
  held: false,
}
let time = 0,
  size = 0,
  rise = 0,
  owed = 0,
  lean = 0,
  winded = 0

export function restSights() {
  for (const k in sights) sights[k] = 0
  size = rise = owed = lean = winded = 0
  sights.air = 1
  sights.held = false
}
// `raised` goes from 0 to 1 with the weapon, `pace` is in metres per second,
// `since` is the time since the player was hit. A finger is less precise than
// a mouse, so `gentle` asks for less of everything. `hot` goes up to 1 with the
// barrel, `brace` is the share of the sway that a bipod leaves, and `still` is
// the wish to hold the breath.
export function stepSights(
  dt,
  { hold, raised, ready, low, pace, since, gentle, hot = 0, brace = 1, still = false },
) {
  const s = sights
  s.calm = ready
    ? mix(s.calm, 1, ease(dt, hold.settle * (low ? 0.7 : 1)))
    : mix(s.calm, 0, ease(dt, 0.12))
  s.heat = mix(s.heat, 0, ease(dt, hold.cool))
  s.stride = mix(s.stride, clamp(pace / 1.75, 0, 1.6), ease(dt, 0.13))
  s.shock = since < 0.05 ? 1 : mix(s.shock, 0, ease(dt, 0.35))
  const loose = (1 - s.calm) * hold.loose + s.heat + s.stride * hold.stride + s.shock * 0.02
  s.cone = hold.steady + loose * (low ? 0.75 : 1) * (gentle ? 0.8 : 1) + hot * hold.limit * 0.5

  // Four seconds of calm. Whoever uses them up pays for it with a worse sway.
  winded = Math.max(0, winded - dt)
  s.held = still && s.air > 0 && !winded
  s.air = clamp(s.air + (s.held ? -dt / 4 : dt / 3), 0, 1)
  if (s.held && !s.air) winded = 1.8
  const lungs = s.held ? 0.1 : winded ? 1.7 : 1

  // Two slow waves and a tremor on each axis. They never add up to more than
  // `size`, and they don't repeat within a fight.
  time += dt
  const wide = hold.sway * (1 + 1.2 * (1 - s.calm) + 0.7 * s.stride + 1.5 * s.shock)
  size = mix(size, wide * (low ? 0.6 : 1) * (gentle ? 0.6 : 1) * brace * lungs, ease(dt, 0.1))
  const wave = (a, b, c) =>
    0.58 * Math.sin(a * time) + 0.28 * Math.sin(b * time + 1.3) + 0.14 * Math.sin(c * time)
  s.x = raised * size * wave(1.31, 2.87, 13.1)
  s.y = raised * size * wave(1.03, 2.21, 11.3)

  // The muzzle jumps and comes back only part of the way.
  const up = rise * ease(dt, 0.035)
  rise -= up
  owed += up * (1 - hold.keep)
  const back = owed * ease(dt, 0.22)
  owed -= back
  s.climb = up - back
  s.drift = up * lean
}
export function kickSights(hold, brace = 1) {
  sights.heat = Math.min(sights.heat + hold.bloom, hold.limit)
  rise += hold.climb * brace
  lean = range(-0.45, 0.45)
}
// Pulling down against the recoil does the work of the weapon coming back.
export function pullDown(angle) {
  owed = Math.max(0, owed - angle)
}
// A point of the circle, as likely in one place as in another.
export const within = (cone) => [cone * Math.sqrt(Math.random()), Math.random() * Math.PI * 2]
// The pellets share the circle, so the pattern has no large holes.
export const pellet = (cone, i, n, turn) =>
  i
    ? [cone * Math.sqrt((i - Math.random()) / (n - 1)), i * 2.4 + turn]
    : [cone * 0.2 * Math.random(), turn]
// Its radius on a screen `height` pixels tall, for a view of `fov` degrees.
export const radius = (cone, fov, height) =>
  ((Math.tan(cone) / Math.tan((fov * Math.PI) / 360)) * height) / 2
