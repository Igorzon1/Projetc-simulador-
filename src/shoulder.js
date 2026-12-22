// Third-person camera. It orbits the player's shoulder and slides closer
// when a wall, crate or barrier would come between them.
import { v, clamp, mix } from './engine.js'
import { solids, screens, barricades, movables } from './hangar.js'

const HEIGHT = 1.56,
  SIDE = 0.5,
  SKIN = 0.17
const room = [v(-7.75, 0.2, -8.95), v(7.75, 6.5, 9.74)]
const axes = ['x', 'y', 'z']

// Fraction of the segment that stays clear of a box grown by the camera's
// own radius. Starting inside a box doesn't count as an obstruction.
function clear(from, step, min, max) {
  let enter = 0,
    leave = 1
  for (const k of axes) {
    const lo = min[k] - SKIN,
      hi = max[k] + SKIN
    if (Math.abs(step[k]) < 1e-7) {
      if (from[k] < lo || from[k] > hi) return 1
      continue
    }
    const a = (lo - from[k]) / step[k],
      b = (hi - from[k]) / step[k]
    enter = Math.max(enter, Math.min(a, b))
    leave = Math.min(leave, Math.max(a, b))
    if (enter > leave) return 1
  }
  return enter > 0 ? enter : 1
}
export function sweep(from, to) {
  const step = to.clone().sub(from)
  let free = 1
  for (const k of axes) {
    if (to[k] < room[0][k]) free = Math.min(free, (room[0][k] - from[k]) / step[k])
    if (to[k] > room[1][k]) free = Math.min(free, (room[1][k] - from[k]) / step[k])
  }
  const box = ({ x, y, z, w, h, d }) => {
    const size = v(w, h, d).multiplyScalar(0.5),
      at = v(x, y, z)
    free = Math.min(free, clear(from, step, at.clone().sub(size), at.add(size)))
  }
  for (const s of solids) box(s)
  for (const s of screens) box(s)
  for (const wall of barricades) if (wall.g.visible) box({ ...wall, y: wall.h / 2 })
  for (const { body } of movables) {
    if (!body) continue
    if (body.aabbNeedsUpdate) body.updateAABB()
    free = Math.min(free, clear(from, step, body.aabb.lowerBound, body.aabb.upperBound))
  }
  return clamp(free, 0, 1)
}

const rig = { arm: 0, at: v() }
export const side = (aspect) => SIDE * clamp(aspect / 1.15, 0.52, 1)
// Angles that put a point under the crosshair from where the player stands.
export function facing(player, target, aspect) {
  const dx = target.x - player.x,
    dz = target.z - player.z,
    flat = Math.hypot(dx, dz)
  return {
    yaw: Math.atan2(-dx, -dz) + Math.asin(clamp(side(aspect) / flat, -1, 1)),
    pitch: Math.atan2(target.y - HEIGHT, Math.sqrt(Math.max(0.01, flat * flat - side(aspect) ** 2))),
  }
}
export function resetShoulder() {
  rig.arm = 0
}
// Places the camera and returns the point beside the head that it turns
// around. Moving in to aim follows the same line, so the crosshair stays
// on whatever it was covering.
export function orbit(camera, player, yaw, pitch, distance, aspect, delta) {
  if (!rig.arm) {
    rig.arm = distance
    rig.at.copy(player)
  }
  rig.at.x = mix(rig.at.x, player.x, 1 - Math.exp(-delta * 16))
  rig.at.z = mix(rig.at.z, player.z, 1 - Math.exp(-delta * 16))
  const head = v(rig.at.x, HEIGHT, rig.at.z)
  const pivot = head.clone().add(v(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(side(aspect)))
  pivot.lerpVectors(head, pivot.clone(), Math.max(0, sweep(head, pivot) - 0.002))
  const back = v(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
  const limit = distance * sweep(pivot, pivot.clone().addScaledVector(back, distance))
  // Give way to an obstacle at once, ease back out when it is gone.
  rig.arm = Math.min(limit, mix(rig.arm, distance, 1 - Math.exp(-delta * 9)))
  camera.position.copy(pivot).addScaledVector(back, Math.max(0.03, rig.arm))
  return pivot
}
