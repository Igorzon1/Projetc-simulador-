import { T, v, clamp, mix } from './engine.js'
import { range } from './balance.js'

// Each lane connects two open patrol points to one physical barricade.
// The three lanes have different depths, so the actors can break for
// cover independently without passing through each other.
export const stations = [
  {
    x: 0.82,
    z: 0.74,
    w: 1.13,
    h: 1.37,
    d: 0.32,
    route: [
      [-1.03, -0.54],
      [0.06, -0.18],
    ],
  },
  {
    x: -3.02,
    z: -1.88,
    w: 1.23,
    h: 1.36,
    d: 0.32,
    route: [
      [-2.38, -2.92],
      [-1.29, -3.84],
    ],
  },
  {
    x: 3.08,
    z: -0.94,
    w: 1.2,
    h: 1.39,
    d: 0.32,
    route: [
      [1.68, -2.86],
      [2.58, -1.97],
    ],
  },
]
const up = v(0, 1, 0)
const rotation = (yaw) => new T.Quaternion().setFromAxisAngle(up, yaw)
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const near = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))
const heading = (x, z) => Math.atan2(x, z)
function ease(x) {
  x = clamp(x, 0, 1)
  return x * x * (3 - 2 * x)
}
// Critically damped spring. Unlike a plain fade it also starts gently, so
// a crouch or a head turn has the slow-in and slow-out of real muscles.
function spring(p, key, goal, rate, dt) {
  const speed = p.rates[key] || 0
  const pull = (goal - p[key]) * rate * rate - 2 * rate * speed
  p.rates[key] = speed + pull * dt
  p[key] += p.rates[key] * dt
}

// The patrol reacts to where the player really is, not to the start line.
const viewer = v(0, 1.64, 5)
export const watch = (position) => viewer.copy(position)

// Resting place of a boot around the hips. The base narrows with speed and
// lengthens front to back in a crouch.
function foot(a, side) {
  const p = a.patrol
  const walk = p?.walk || 0,
    duck = p?.brace || 0
  return v(
    side * (0.185 - 0.062 * walk + 0.02 * duck),
    0.121,
    side * (a.id === 2 ? -1 : 1) * (0.06 + 0.115 * duck) * (1 - walk),
  )
}

function waypoint(p) {
  const [x, z] = p.station.route[p.next]
  p.next ^= 1
  p.goal.set(x + range(-0.08, 0.08), 0, z + range(-0.08, 0.08))
  p.state = 'Patrulha'
  p.lookAt = 0
}

export function startPatrol(a) {
  const p = (a.patrol = {
    station: stations[a.id],
    next: Math.random() < 0.5 ? 0 : 1,
    speed: range(0.72, 0.98),
    waiting: 0,
    danger: 0,
    delay: 0,
    search: 0,
    duck: 0,
    brace: 0,
    peek: 0,
    side: 0,
    glance: 0,
    nod: 0,
    look: 0,
    lookAt: 0,
    walk: 0,
    tilt: 0,
    bank: 0,
    stride: 0,
    lift: 0,
    swing: 0,
    yaw: [0, 0.39, -0.49][a.id],
    spin: 0,
    velocity: v(),
    push: v(),
    goal: v(),
    hide: v(),
    source: v(),
    rates: {},
    step: null,
    pause: 0,
    nextFoot: Math.random() < 0.5 ? -1 : 1,
    feet: {},
    toes: {},
    roll: { [-1]: 0, 1: 0 },
    recovering: false,
    weaving: 0,
    bob: 0,
    sag: 0,
  })
  if (a.id === 2) a.origin.x += 0.15
  for (const s of [-1, 1]) {
    p.feet[s] = foot(a, s).applyQuaternion(a.rot).add(a.origin)
    p.toes[s] = p.yaw
  }
  waypoint(p)
}

export function incoming(a, source) {
  const p = a.patrol
  if (!p || a.fallen) return
  const { x, z } = p.station
  // Keep the barricade between the body and the shot. The player can walk
  // around it, so the safe side depends on where the shot came from.
  const behind = source.z >= z ? -1 : 1
  const slope = clamp((x - source.x) / Math.max(1, Math.abs(source.z - z)), -1.7, 1.7)
  if (!p.danger) {
    p.delay = range(0.2, 0.36)
    p.hold = range(3.3, 5.2)
    p.rush = range(2.2, 2.6)
    p.search = 0
    p.looks = 0
    p.state = 'Em alerta'
  }
  p.danger = p.hold
  p.peekAt = range(0.78, 1.45)
  p.peekFor = range(0.85, 1.25)
  p.side = 0
  p.behind = behind
  p.source.copy(source)
  // The more oblique the shot, the closer to the panel and to its far end.
  const oblique = ease((Math.abs(slope) - 0.5) / 0.6)
  const depth = mix(behind < 0 ? (a.id === 1 ? 0.8 : 0.98) : 0.86, 0.72, oblique)
  // The open side has barrels next to two of the barricades.
  const shift = behind < 0 ? 0 : [0, 0.16, -0.2][a.id]
  p.hide.set(
    x + shift + clamp(slope * 0.79, -0.31 - 0.17 * oblique, 0.31 + 0.17 * oblique),
    0,
    z + behind * depth,
  )
}

// If a wound ended a walking step, rebase from the stagger's actual
// endpoint. Save both contact points so the plant never snaps back home.
function resume(a, p) {
  a.origin.add(a.travel.clone().applyQuaternion(a.rot))
  for (const s of [-1, 1]) {
    const anchor = a.parts[s < 0 ? 6 : 12].anchor
    p.feet[s].copy(anchor).sub(a.travel).applyQuaternion(a.rot).add(a.origin)
    p.toes[s] = p.yaw
    p.roll[s] = 0
  }
  a.travel.set(0, 0, 0)
  a.begin.set(0, 0, 0)
  a.destination.set(0, 0, 0)
  a.stride.set(0, 0, 0)
  p.recovering = false
  p.step = null
  p.pause = 0
  p.velocity.set(0, 0, 0)
  p.rates = {}
  p.spin = 0
  p.walk = 0
}

// Keep one boot planted in world space. Advance the free boot toward a
// predicted contact, then exchange support. The leg solver in people.js
// works backward from these points, also during turns and short stops.
function gait(a, p, dt) {
  const speed = p.velocity.length()
  const run = ease((speed - 1.1) / 0.9)
  const pace = speed + 0.3 * Math.abs(p.spin)
  const duration = clamp(0.565 - 0.118 * pace, 0.255, 0.52)
  // Both boots share the load for a moment between walking steps.
  const double = 0.085 * p.walk * (1 - run)
  p.pause = Math.max(0, p.pause - dt)
  if (!p.step && !p.pause) {
    const home = (s) => foot(a, s).applyQuaternion(a.rot).add(a.origin)
    const off = (s) => p.feet[s].distanceTo(home(s)) + 0.11 * Math.abs(near(p.toes[s] - p.yaw))
    let side = p.nextFoot
    if (speed < 0.1 && off(side) < off(-side)) side = -side
    if (speed > 0.1 || off(side) > 0.075) {
      p.step = {
        side,
        from: p.feet[side].clone(),
        toe: p.yaw - near(p.yaw - p.toes[side]),
        roll: p.roll[side],
        t: 0,
        length: duration * (a.leg === -side ? 0.74 : 1),
      }
      p.nextFoot = -side
    }
  }
  let wave = 0
  const strike = -(0.1 + 0.1 * Math.min(speed, 1.6)) * p.walk * (1 - 0.6 * run)
  if (p.step) {
    const { side, from, toe, roll, length } = p.step
    // Hurry when a sharp turn leaves the supporting boot too far behind.
    const strain = clamp((flat(p.feet[-side], a.origin) - 0.36) / 0.16, 0, 1)
    const t = (p.step.t = Math.min(1, p.step.t + (dt / length) * (1 + 0.9 * strain)))
    wave = Math.sin(t * Math.PI)
    const left = length * (1 - t)
    const dest = foot(a, side)
      .applyQuaternion(rotation(p.yaw + p.spin * left * 0.6))
      .add(a.origin)
      .addScaledVector(p.velocity, left + length * 0.5 + double)
    p.feet[side].lerpVectors(from, dest, ease(t))
    p.feet[side].y += wave * (a.leg === side ? 0.026 : 0.03 + 0.028 * Math.min(speed, 2) + 0.05 * run)
    p.toes[side] = mix(toe, p.yaw, ease(t * 1.15))
    // Push off with the toes, clear the floor, then reach with the heel.
    const kick = roll + (0.2 * p.walk + 0.34 * run) * Math.sin(Math.min(1, t * 2.4) * Math.PI)
    p.roll[side] = mix(kick, strike, ease((t - 0.12) / 0.78))
    if (t === 1) {
      p.step = null
      p.pause = double
    }
    p.swing = side
  }
  p.lift = wave
  for (const s of [-1, 1]) {
    const far = flat(p.feet[s], a.origin)
    if (far > 0.52) {
      p.feet[s].x = mix(a.origin.x, p.feet[s].x, 0.52 / far)
      p.feet[s].z = mix(a.origin.z, p.feet[s].z, 0.52 / far)
    }
  }
  const ahead = v(Math.sin(p.yaw), 0, Math.cos(p.yaw))
  const reach = {}
  for (const s of [-1, 1]) {
    reach[s] = p.feet[s].clone().sub(a.origin).dot(ahead)
    if (p.step?.side === s) continue
    // The heel of the planted boot leaves the floor once the hips pass it.
    // In a deep crouch the rear boot rests on its toes.
    const push = ease((-reach[s] - 0.07) / 0.3) * 0.62 * p.walk
    const kneel = reach[s] < 0 ? 0.62 * ease((p.duck - 0.45) / 0.5) * (1 - p.walk) : 0
    p.roll[s] = mix(p.roll[s], Math.max(push, kneel), 1 - Math.exp(-dt * 24))
  }
  p.stride = clamp((reach[1] - reach[-1]) / 0.6, -1, 1)
  p.walk = mix(p.walk, Math.min(1, speed * 1.35), 1 - Math.exp(-9 * dt))
  p.run = run
  // The hips are highest over the straight leg and lowest between steps.
  p.bob =
    p.walk *
    (0.014 - 0.01 * wave * (1 - run) + (0.065 - 0.003 * wave) * run + (a.leg ? 0.058 * wave : 0))
  // Lower the hips when a long step needs it, before a knee locks straight.
  p.sag = 0
  for (const s of [-1, 1]) {
    const ankle = gaitAnkle(a, s)
    const x = ankle.x - s * 0.105 - p.weaving,
      z = ankle.z + 0.148 * p.duck
    p.sag = Math.max(p.sag, 0.86 - ankle.y - Math.sqrt(Math.max(0.12, 0.746 ** 2 - x * x - z * z)))
  }
  const rest = 0.02 * Math.sin(a.time * 0.71 + a.phase) * (1 - p.walk) * (1 - p.duck)
  spring(p, 'weaving', rest - p.swing * wave * 0.042 * p.walk * (1 - 0.4 * run), 15, dt)
}

// First visible corner on the way to a goal behind the barricade.
function route(a, p, goal) {
  const { x, z, w, d } = p.station
  const hx = w * 0.5 + 0.27,
    hz = d * 0.5 + 0.27
  const blocked = (from, to) => {
    let enter = 0,
      leave = 1
    for (const [o, e, h] of [
      [from.x - x, to.x - from.x, hx],
      [from.z - z, to.z - from.z, hz],
    ]) {
      if (Math.abs(e) < 1e-6) {
        if (Math.abs(o) >= h) return false
        continue
      }
      const m = (-h - o) / e,
        n = (h - o) / e
      enter = Math.max(enter, Math.min(m, n))
      leave = Math.min(leave, Math.max(m, n))
    }
    return enter < leave - 1e-4
  }
  if (!blocked(a.origin, goal)) return goal
  const corner = (sx, from) => v(x + sx * (hx + 0.06), 0, z + (Math.sign(from.z - z) || 1) * (hz + 0.06))
  const length = (sx) => {
    const m = corner(sx, a.origin),
      n = corner(sx, goal)
    return a.origin.distanceTo(m) + m.distanceTo(n) + n.distanceTo(goal)
  }
  const sx = length(1) < length(-1) ? 1 : -1
  const last = corner(sx, goal)
  return blocked(a.origin, last) ? corner(sx, a.origin) : last
}

// Take turns between the path, the corners of the room and the player.
function lookAround(a, p, dt, guard) {
  p.lookAt -= dt
  if (p.lookAt > 0) return
  p.lookAt = guard ? range(0.55, 1.2) : range(0.9, 2)
  const player = near(heading(viewer.x - a.origin.x, viewer.z - a.origin.z) - p.yaw)
  const roll = Math.random()
  if (roll < 0.4 && Math.abs(player) < 1.5) p.look = player
  else if (guard) p.look = (p.look > 0 ? -1 : 1) * range(0.3, 0.74)
  else p.look = roll < 0.75 ? 0 : range(-0.45, 0.45)
}

export function patrolStep(a, dt) {
  const p = a.patrol
  p.delay = Math.max(0, p.delay - dt)
  const recent = a.since < (a.leg ? 2.48 : 1.16)
  if (recent) {
    p.recovering = true
    p.duck *= Math.exp(-dt * 5)
    p.brace = p.duck
    for (const key of ['weaving', 'bob', 'tilt', 'bank', 'stride', 'lift']) p[key] *= Math.exp(-dt * 9)
    p.walk *= Math.exp(-dt * 8)
    return
  }
  if (p.recovering) resume(a, p)
  const startled = p.danger > 0 && p.delay > 0
  const underFire = p.danger > 0 && !startled
  if (underFire) {
    p.goal.copy(p.hide)
    if (p.side) p.goal.x += p.side * 0.36
    p.state = 'Buscando abrigo'
    p.search += dt
  }
  const threat = heading(p.source.x - a.origin.x, p.source.z - a.origin.z)
  const via = route(a, p, p.goal)
  const delta = via.clone().sub(a.origin)
  const direct = via === p.goal
  const dist = delta.length()
  // Someone standing in the way must not leave the actor in the open.
  const atCover = underFire && ((direct && dist < (p.covered ? 0.62 : 0.2)) || p.search > 4.5)
  p.covered = atCover
  let low = 0
  if (atCover) {
    p.search = 0
    p.danger = Math.max(0, p.danger - dt)
    const age = p.hold - p.danger
    const from = age - p.peekAt
    p.peek = ease(from / 0.42) * (1 - ease((from - p.peekFor) / 0.24))
    p.state = p.peek > 0.4 ? 'Espiando' : 'Em cobertura'
    if (from > p.peekFor + 0.24) {
      // Never look out twice in the same place.
      p.looks++
      p.peekAt = age + range(0.65, 1.2)
      p.peekFor = range(0.7, 1.3)
      const blockedSide = p.behind > 0 ? [0, -1, 1][a.id] : 0
      p.side = p.side ? 0 : Math.random() < 0.5 ? -1 : 1
      if (p.side === blockedSide) p.side = -p.side
    }
    low = 1 - (p.side ? 0.52 : 0.84) * p.peek
    if (!p.danger) {
      // Stand up and check the room before going back to the route.
      p.side = 0
      p.goal.copy(a.origin)
      p.state = 'Vigiando'
      p.waiting = range(0.9, 1.7)
      p.lookAt = 0
    }
  } else if (!p.danger && direct && dist < 0.085) {
    if (p.state !== 'Vigiando') {
      p.waiting = range(0.8, 2.1)
      p.state = 'Vigiando'
      p.lookAt = 0.1
    }
    p.waiting -= dt
    if (p.waiting <= 0) waypoint(p)
  }
  if (!atCover) p.peek *= Math.exp(-dt * 7)
  if (startled) low = 0.24
  else if (underFire && !atCover) low = 0.24 + 0.3 * (direct ? ease((0.8 - dist) / 0.6) : 0)
  spring(p, 'duck', low, startled ? 17 : low > p.duck ? 13 : 9, dt)
  spring(p, 'brace', atCover && !p.side ? 1 : 0, 10, dt)

  // Speed. Brake in time for the goal, and slow down while facing away
  // from the path instead of sliding sideways or backwards.
  const top = (underFire ? p.rush : p.speed) * (a.leg ? 0.46 : a.hp <= 29 ? 0.66 : 1)
  const course = heading(delta.x, delta.z)
  const moving = !startled && dist > (atCover ? 0.03 : 0.085) && p.state !== 'Vigiando'
  const shuffle = atCover || (dist < 0.3 && direct)
  const off = near(course - p.yaw)
  const facing = shuffle ? 1 : clamp(0.12 + 0.95 * Math.cos(off), underFire ? 0.22 : 0.06, 1)
  const speed = !moving
    ? 0
    : atCover
      ? Math.min(0.62, dist * 5)
      : Math.min(top, direct ? Math.sqrt((underFire ? 9 : 1.9) * dist) : top, dist * 8) * facing
  const desired = delta.setY(0).normalize().multiplyScalar(speed)
  // Walk around the player instead of through them.
  const apart = v(a.origin.x - viewer.x, 0, a.origin.z - viewer.z)
  const gap = apart.length()
  if (gap < 1 && gap > 0.01) {
    apart.divideScalar(gap)
    const closing = Math.max(0, -desired.dot(apart))
    const bypass = v(apart.z, 0, -apart.x)
    if (bypass.dot(desired) < 0) bypass.negate()
    const weight = ease((1 - gap) / 0.35)
    desired.addScaledVector(apart, closing * weight).addScaledVector(bypass, closing * weight * 0.8)
  }
  const before = p.velocity.clone()
  const change = desired.sub(p.velocity)
  p.velocity.add(change.clampLength(0, (underFire ? 9.5 : startled ? 7 : 2.7) * dt))
  a.origin.addScaledVector(p.velocity, dt)
  // Low-pass the acceleration: the trunk leans into starts, stops and turns.
  const force = p.velocity.clone().sub(before)
  if (dt) p.push.lerp(force.multiplyScalar(1 / dt), 1 - Math.exp(-dt * 14))
  const local = p.push.clone().applyQuaternion(a.inv)

  // Heading
  const actual = p.velocity.length()
  let goalYaw
  if (startled) goalYaw = p.delay < 0.12 ? heading(p.hide.x - a.origin.x, p.hide.z - a.origin.z) : p.yaw
  else if (atCover) {
    const wall = p.behind < 0 ? 0 : Math.PI
    goalYaw = wall + clamp(near(threat - wall), -0.8, 0.8)
  } else if (moving && !shuffle) goalYaw = course
  else if (underFire) goalYaw = threat
  else {
    // Stand half turned to the player and half to the last direction.
    const player = heading(viewer.x - a.origin.x, viewer.z - a.origin.z)
    if (p.state === 'Vigiando') goalYaw = p.yaw + near(player - p.yaw) * 0.8
    else goalYaw = p.yaw
  }
  const error = near(goalYaw - p.yaw)
  const fastest = p.danger ? 8.2 : 2.9
  const turning = clamp(error * (p.danger ? 11 : 4.6), -fastest, fastest)
  p.spin = mix(p.spin, turning, 1 - Math.exp(-dt * (p.danger ? 22 : 9)))
  p.yaw += p.spin * dt
  a.rot.copy(rotation(p.yaw))
  a.inv.copy(a.rot).invert()

  // Head and trunk
  let look, alertness
  if (startled || atCover || underFire) {
    look = near(threat - p.yaw)
    // While running, the eyes return to the path between glances.
    if (underFire && !atCover) look = Math.abs(look) < 1.7 ? look * 0.42 : 0
    alertness = startled ? 19 : 11
  } else {
    lookAround(a, p, dt, p.state === 'Vigiando')
    // The eyes reach a turn before the shoulders do.
    look = p.look + clamp(error, -1.2, 1.2) * 0.55
    alertness = 7
  }
  spring(p, 'glance', clamp(look, -0.72, 0.72), alertness, dt)
  spring(p, 'nod', atCover ? 0.1 * (1 - p.peek) : startled ? -0.06 : 0, 9, dt)
  spring(
    p,
    'tilt',
    clamp(0.03 * actual + 0.024 * local.z + (underFire && !atCover ? 0.13 : 0), -0.16, 0.36),
    11,
    dt,
  )
  const sideways = p.side * p.peek * (p.behind < 0 ? 1 : -1)
  spring(
    p,
    'bank',
    clamp(-0.05 * actual * p.spin * 0.6 - 0.012 * local.x - 0.2 * sideways, -0.26, 0.26),
    9,
    dt,
  )
  gait(a, p, dt)
}

// Ankle position in actor space. A rolling boot pivots on its heel or on the
// ball of the foot, so the sole neither sinks into the floor nor floats.
const heel = v(0, 0.121, 0.055),
  ball = v(0, 0.121, -0.115),
  hingeAxis = v(1, 0, 0)
export function gaitAnkle(a, s) {
  const p = a.patrol,
    roll = p.roll[s]
  const pivot = roll < 0 ? heel : ball
  return pivot
    .clone()
    .applyAxisAngle(hingeAxis, roll)
    .sub(pivot)
    .applyAxisAngle(up, p.toes[s])
    .add(p.feet[s])
    .sub(a.origin)
    .applyQuaternion(a.inv)
}
export const gaitToe = (a, s) => clamp(near(a.patrol.toes[s] - a.patrol.yaw), -0.3, 0.3)
