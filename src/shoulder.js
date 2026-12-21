import { v, clamp, mix } from './engine.js'
import { cameraReach } from './physics.js'

// The camera orbits the player's head, over the right shoulder. Aiming down
// the sight moves it closer. Distances are in metres.
const rig = { side: 0.52, back: 1.03, aimSide: 0.43, aimBack: 0.76 }
const eye = 1.64,
  start = 5
// Centre of the area where the targets stand. Home turns the view to it.
const centre = v(0, 0, -1.55)

export const shoulder = { pos: v(), side: rig.side, back: rig.back, lag: v() }

// Portrait screens need more distance and less lateral offset, because the
// body takes up a larger share of the narrow view.
export const framing = (aspect) => {
  const portrait = clamp((1.34 - aspect) / 0.87, 0, 1)
  return {
    portrait,
    side: 1 - 0.42 * portrait,
    back: portrait * clamp(0.63 / aspect - 1, 0, 1.45) * 1.63,
  }
}
const lengths = (zoom, frame) => ({
  side: mix(rig.side, rig.aimSide, zoom) * frame.side,
  back: mix(rig.back, rig.aimBack, zoom) + frame.back * (1 - 0.35 * zoom),
})

export const homePitch = (frame) => Math.atan2(1.343 - eye, start + frame.back)
const height = eye - rig.back * Math.sin(-homePitch({ back: 0 }))

// Place the player so that the opening view matches the hangar framing.
export function homePlayer(player, frame) {
  const { side, back } = lengths(0, frame)
  player.set(-side, height, start + frame.back - back * Math.cos(homePitch(frame)))
}
// View angles that put a world point in the centre of the screen. The camera
// slides along its own axis, so only the lateral offset matters.
export function aimAt(player, point, zoom, frame) {
  const x = player.x - point.x,
    z = player.z - point.z
  const distance = Math.max(1.2, Math.hypot(x, z)),
    side = lengths(zoom, frame).side
  return {
    yaw: Math.atan2(x, z) + Math.asin(clamp(side / distance, -0.7, 0.7)),
    pitch: Math.atan2(point.y - player.y, Math.sqrt(Math.max(0.2, distance * distance - side * side))),
  }
}
export const homeYaw = (player, frame) => aimAt(player, centre, 0, frame).yaw

const right = v(),
  behind = v(),
  at = v(),
  goal = v()
// `lead` is the unsimulated remainder of the fixed step. It keeps the view
// even when the display and the 120 Hz clock are out of phase. `follow` is
// simulated time, so the view obeys pause and slow motion; `dt` is real time.
// Returns true while the camera still has to travel.
export function placeCamera(camera, player, motor, lead, look, zoom, frame, follow, dt) {
  const { yaw, pitch } = look
  goal.set(player.x + motor.x * lead, player.y, player.z + motor.z * lead)
  const snap = shoulder.pos.distanceToSquared(goal) > 2.25
  if (snap) shoulder.pos.copy(goal)
  else shoulder.pos.lerp(goal, 1 - Math.exp(-follow * 26))
  const want = lengths(zoom, frame)
  right.set(Math.cos(yaw), 0, -Math.sin(yaw))
  behind.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
  // The body leads the camera slightly while it moves.
  goal.sub(shoulder.pos)
  shoulder.lag.set(goal.dot(right), 0, goal.x * Math.sin(yaw) + goal.z * Math.cos(yaw))
  // Move in at once when something gets in the way. Ease back out, so a post
  // or a barrel passing behind the player does not make the view pump.
  const grow = snap ? 1 : 1 - Math.exp(-dt * 7)
  at.copy(shoulder.pos).addScaledVector(right, want.side)
  const side = want.side * cameraReach(shoulder.pos, at)
  shoulder.side = Math.min(side, mix(shoulder.side, side, grow))
  at.copy(shoulder.pos).addScaledVector(right, shoulder.side)
  goal.copy(at).addScaledVector(behind, want.back)
  const back = want.back * cameraReach(at, goal)
  shoulder.back = Math.min(back, mix(shoulder.back, back, grow))
  camera.position.copy(at).addScaledVector(behind, shoulder.back)
  return back - shoulder.back > 0.002 || side - shoulder.side > 0.002
}
