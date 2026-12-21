import { clamp } from './engine.js'
import { resolvePlayerCollision } from './physics.js'

// Ground speeds in m/s. Backpedalling and strafing are slower than running
// forward, and aiming down the sight slows every direction equally.
export const pace = { forward: 3.35, side: 2.95, back: 2.4, aim: 0.55 }
// Time constants of a person with some mass: about 0.2 s to reach full
// speed and slightly less to stop or reverse.
const accelerate = 17,
  brake = 23,
  reverse = 30

export const createMotor = () => ({ x: 0, z: 0, blocked: false })
export function stopMotor(m) {
  m.x = m.z = 0
  m.blocked = false
}

// The stick rests inside a small dead zone. Past it, low deflection gives
// fine control and the edge always reaches full speed.
export function analog(x, y, zone = 0.14) {
  const length = Math.hypot(x, y)
  if (length <= zone) return { x: 0, y: 0 }
  const k = clamp((length - zone) / (0.94 - zone), 0, 1)
  const gain = (k * (0.45 + 0.55 * k)) / length
  return { x: x * gain, y: y * gain }
}

// Desired ground velocity. `yaw` is the camera heading. An ellipse joins the
// directional speeds, so diagonals are neither faster nor abruptly slower.
export function desiredVelocity(forward, right, yaw, aim = 0) {
  const length = Math.hypot(forward, right)
  if (length < 1e-4) return { x: 0, z: 0 }
  const f = forward / length,
    r = right / length
  const top = 1 / Math.hypot(f / (f >= 0 ? pace.forward : pace.back), r / pace.side)
  const speed = top * Math.min(1, length) * (1 - (1 - pace.aim) * aim)
  return {
    x: (r * Math.cos(yaw) - f * Math.sin(yaw)) * speed,
    z: (-r * Math.sin(yaw) - f * Math.cos(yaw)) * speed,
  }
}

export function movePlayer(pos, m, goal, dt) {
  const ax = goal.x - m.x,
    az = goal.z - m.z
  const change = Math.hypot(ax, az)
  const along = m.x * goal.x + m.z * goal.z
  const slowing = Math.hypot(goal.x, goal.z) < Math.hypot(m.x, m.z)
  const limit = (along < 0 ? reverse : slowing ? brake : accelerate) * dt
  const k = change > limit ? limit / change : 1
  m.x += ax * k
  m.z += az * k
  const x = pos.x + m.x * dt,
    z = pos.z + m.z * dt
  pos.x = x
  pos.z = z
  resolvePlayerCollision(pos)
  // Slide: drop only the part of the velocity that points into the surface.
  // Momentum along a wall or around a corner is kept.
  const nx = pos.x - x,
    nz = pos.z - z
  const push = Math.hypot(nx, nz)
  m.blocked = push > 1e-7
  if (m.blocked) {
    const into = (m.x * nx + m.z * nz) / push
    if (into < 0) {
      m.x -= (into * nx) / push
      m.z -= (into * nz) / push
    }
  }
}
