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
function ease(x) {
  x = clamp(x, 0, 1)
  return x * x * (3 - 2 * x)
}
export const foot = (side, id) => v(side * 0.185, 0.121, side * (id === 2 ? -0.06 : 0.06))

function waypoint(p) {
  const [x, z] = p.station.route[p.next]
  p.next ^= 1
  p.goal.set(x + range(-0.08, 0.08), 0, z + range(-0.08, 0.08))
  p.state = 'Patrulha'
}

export function startPatrol(a) {
  const p = (a.patrol = {
    station: stations[a.id],
    next: Math.random() < 0.5 ? 0 : 1,
    speed: range(0.66, 0.93),
    runSpeed: 0,
    rush: 0,
    waiting: 0,
    danger: 0,
    delay: 0,
    duck: 0,
    peek: 0,
    glance: 0,
    walk: 0,
    pace: 0,
    yaw: [0, 0.39, -0.49][a.id],
    velocity: v(),
    goal: v(),
    hide: v(),
    step: null,
    nextFoot: Math.random() < 0.5 ? -1 : 1,
    feet: {},
    recovering: false,
    weaving: 0,
    bob: 0,
  })
  if (a.id === 2) a.origin.x += 0.15
  for (const s of [-1, 1]) p.feet[s] = foot(s, a.id).applyQuaternion(a.rot).add(a.origin)
  waypoint(p)
}

export function incoming(a, source) {
  const p = a.patrol
  if (!p || a.fallen) return
  const { x, z } = p.station
  // Shift the shelter point with the viewer, within the clear lane.
  const angle = clamp((x - source.x) / Math.max(1, source.z - z), -0.59, 0.59)
  if (!p.danger) {
    p.delay = range(0.11, 0.36)
    p.peekAfter = range(0.82, 1.74)
    p.hold = range(3.3, 5.3)
    p.runSpeed = range(1.51, 2.04)
  }
  p.danger = p.hold
  p.hide.set(x + clamp(angle * 0.79, -0.31, 0.31), 0, z - (a.id === 1 ? 0.8 : 1.01))
  p.threat = Math.atan2(source.x - x, source.z - z)
}

// If a wound ended a walking step, rebase from the stagger's actual
// endpoint. Save both contact points so the plant never snaps back home.
export function resume(a, p) {
  a.origin.add(a.travel.clone().applyQuaternion(a.rot))
  for (const s of [-1, 1]) {
    const anchor = a.parts[s < 0 ? 6 : 12].anchor
    p.feet[s].copy(anchor).sub(a.travel).applyQuaternion(a.rot).add(a.origin)
  }
  a.travel.set(0, 0, 0)
  a.begin.set(0, 0, 0)
  a.destination.set(0, 0, 0)
  a.stride.set(0, 0, 0)
  p.recovering = false
  p.step = null
  p.velocity.set(0, 0, 0)
  p.walk = 0
}

// Keep one boot planted in world space. Advance the free boot toward a
// predicted contact, then exchange support. The leg solver in people.js
// works backward from these points, also during turns and short stops.
export function gait(a, p, dt) {
  const speed = p.velocity.length()
  const duration = clamp(0.44 - 0.131 * speed, 0.205, 0.42)
  if (!p.step) {
    const target = (s) =>
      foot(s, a.id)
        .applyQuaternion(a.rot)
        .add(a.origin)
        .addScaledVector(p.velocity, duration * 1.33)
    let side = p.nextFoot
    if (speed < 0.08 && p.feet[side].distanceTo(target(side)) < 0.09) side = -side
    if (speed > 0.08 || p.feet[side].distanceTo(target(side)) > 0.09) {
      p.step = {
        side,
        from: p.feet[side].clone(),
        t: 0,
        length: duration * (a.leg === -side ? 0.74 : 1),
      }
      p.nextFoot = -side
    }
  }
  let wave = 0
  if (p.step) {
    const { side, from, length } = p.step
    const t = (p.step.t = Math.min(1, p.step.t + dt / length))
    wave = Math.sin(t * Math.PI)
    const dest = foot(side, a.id)
      .applyQuaternion(a.rot)
      .add(a.origin)
      .addScaledVector(p.velocity, length * (1.47 - t))
    p.feet[side].lerpVectors(from, dest, ease(t))
    p.feet[side].y += wave * (a.leg === side ? 0.033 : 0.058 + speed * 0.029)
    if (t === 1) p.step = null
    p.pace += dt / length
  }
  p.walk = mix(p.walk, Math.min(1, speed * 1.3), 1 - Math.exp(-11 * dt))
  p.bob = p.walk * (0.068 + 0.028 * speed - 0.028 * wave + (a.leg ? 0.058 * wave : 0))
  p.weaving = 0.033 * Math.sin(p.pace * Math.PI) * p.walk
}

export function patrolStep(a, dt) {
  const p = a.patrol
  p.delay = Math.max(0, p.delay - dt)
  const recent = a.sway || a.since < (a.leg ? 2.48 : 1.16)
  if (recent) {
    p.recovering = true
    p.duck *= Math.exp(-dt * 5)
    p.weaving *= Math.exp(-dt * 9)
    p.bob *= Math.exp(-dt * 9)
    p.walk *= Math.exp(-dt * 8)
    p.rush *= Math.exp(-dt * 8)
    return
  }
  if (p.recovering) resume(a, p)
  const underFire = p.danger > 0 && !p.delay
  if (underFire) {
    p.goal.copy(p.hide)
    p.state = 'Buscando abrigo'
  }
  const delta = p.goal.clone().sub(a.origin)
  const dist = delta.length()
  const atCover = underFire && dist < 0.19
  if (atCover) {
    p.danger = Math.max(0, p.danger - dt)
    const age = p.hold - p.danger
    const peek = ease((age - p.peekAfter) / 0.48) * (1 - ease((age - p.peekAfter - 1.09) / 0.28))
    p.peek = peek
    p.state = peek > 0.4 ? 'Espiando' : 'Em cobertura'
  } else if (!underFire && dist < 0.085) {
    if (p.state !== 'Vigiando') {
      p.waiting = range(0.53, 1.63)
      p.state = 'Vigiando'
    }
    p.waiting -= dt
    if (p.waiting <= 0) waypoint(p)
  }
  if (!atCover) p.peek = 0
  const crouch = !underFire ? 0 : atCover ? 1 - 0.84 * p.peek : 0.29 + 0.36 * ease((0.82 - dist) / 0.66)
  p.duck = mix(p.duck, crouch, 1 - Math.exp(-dt * 10))
  const top = (underFire ? p.runSpeed : p.speed) * (a.leg ? 0.46 : a.hp <= 29 ? 0.66 : 1)
  const desired = delta.normalize().multiplyScalar(Math.min(top, dist * 4.9))
  p.velocity.lerp(desired, 1 - Math.exp(-10 * dt))
  // The pose follows actual running speed, not the future speed set by an alert.
  const run = underFire ? clamp((p.velocity.length() - 1) / 1.1, 0, 1) : 0
  p.rush = mix(p.rush, run, 1 - Math.exp(-7 * dt))
  a.origin.addScaledVector(p.velocity, dt)
  const facing = atCover ? clamp(p.threat, -0.86, 0.86) : -Math.atan2(a.origin.x, 5 - a.origin.z)
  const turn = Math.atan2(p.velocity.x, Math.max(0.25, p.velocity.z))
  const yaw = mix(facing, turn, clamp(p.velocity.length() * 0.79, 0, 0.82))
  p.yaw += clamp(yaw - p.yaw, -3.25 * dt, 3.25 * dt)
  a.rot.copy(rotation(p.yaw))
  a.inv.copy(a.rot).invert()
  p.glance = mix(
    p.glance,
    underFire ? clamp(p.threat - p.yaw, -0.64, 0.64) : Math.sin(a.time * 2.17 + a.phase) * 0.48,
    1 - Math.exp(-dt * 5),
  )
  gait(a, p, dt)
}

export function gaitAnkle(a, s) {
  return a.patrol.feet[s].clone().sub(a.origin).applyQuaternion(a.inv)
}
