// Muscle tone for a falling character. Every joint of the ragdoll gets a
// motor that pulls toward a pose with limited torque. The strength of each
// group fades at its own pace, so a body can drop at once, tip over stiff or
// sink onto its knees. With no tone the joints behave exactly as before.
import * as C from 'cannon-es'
import { T, v, clamp } from './engine.js'

const axes = [new C.Vec3(1, 0, 0), new C.Vec3(0, 1, 0), new C.Vec3(0, 0, 1)]
const peak = { neck: 24, trunk: 175, hip: 190, knee: 185, ankle: 80, shoulder: 52, elbow: 34 }
const turn = (x = 0, y = 0, z = 0) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'ZYX'))
const rest = turn()

export function addMuscle(target, link, parent, child, kind, side = 0) {
  const single = link instanceof C.HingeConstraint
  const motors = (single ? [0] : axes).map(() => {
    const m = new C.RotationalMotorEquation(child.body, parent.body, 0)
    m.enabled = false
    link.equations.push(m)
    return m
  })
  const group =
    kind === 'neck' || kind === 'trunk'
      ? kind
      : (['shoulder', 'elbow'].includes(kind) ? 'arm' : 'leg') + (side < 0 ? 'L' : 'R')
  ;(target.muscles ??= []).push({ link, single, motors, parent, child, kind, group, side, hold: rest })
}
// Joint rotation in the axes of the character, zero in the standing pose.
function frames(a, m) {
  m.before ??= m.parent.restQuaternion.clone().invert().multiply(a.bindRot)
  m.after ??= a.bindInv.clone().multiply(m.child.restQuaternion)
}
const three = (q) => new T.Quaternion(q.x, q.y, q.z, q.w)

export function tense(a, plan) {
  for (const m of a.muscles) {
    frames(a, m)
    m.hold = m.before
      .clone()
      .invert()
      .multiply(three(m.parent.body.quaternion).invert())
      .multiply(three(m.child.body.quaternion))
      .multiply(m.after.clone().invert())
  }
  a.tip = plan.roll
  a.landed = 0
  a.right = v(1, 0, 0).applyQuaternion(a.rot)
  a.tension = { ...plan, tone: { ...plan.tone }, t: 0 }
}
export function relax(a) {
  a.tension = null
  for (const { motors } of a.muscles) for (const m of motors) m.enabled = false
}
// A new wound takes away what was left in that part of the body.
export function weaken(a, o, through) {
  const { tone } = a.tension
  const i = o.rigIndex
  if (through) for (const k in tone) tone[k] = 0
  else if (i > 3) {
    const leg = (i - 4) % 6 < 3
    tone[(leg ? 'leg' : 'arm') + (i < 10 ? 'L' : 'R')] = 0
  } else for (const k in tone) tone[k] *= 0.6
}

function goal(m, s) {
  const { kind, side } = m
  const pose = m.hold.clone()
  if (s.curl > 0) {
    const w = s.curl * clamp(s.t / 0.45, 0, 1)
    const to = {
      neck: turn(0.4),
      trunk: turn(0.3, 0, -0.3 * s.roll * 0.75),
      hip: turn(-0.95 - 0.3 * side * s.roll * 0.75),
      knee: turn(1.5),
      ankle: rest,
      shoulder: turn(-0.62, 0, -side * 0.2),
      elbow: turn(-1.75),
    }[kind]
    pose.slerp(to, w)
  }
  if (s.kneel > 0 && m.group.startsWith('leg')) {
    // The knees fold under the hips instead of the body tipping over.
    const to = kind === 'knee' ? turn(1.75) : kind === 'hip' ? turn(-0.3) : rest
    pose.slerp(to, s.kneel * clamp(s.t / 0.3, 0, 1))
  }
  if (s.brace > 0 && (kind === 'shoulder' || kind === 'elbow')) {
    // Reach for the floor on whichever side it is coming from.
    const { ahead, aside, falling } = s
    const toward = clamp(aside * side, 0, 1)
    const to =
      kind === 'shoulder'
        ? turn(ahead > 0 ? -1.5 * ahead - 0.15 : -0.95 * ahead, 0, side * (0.28 + 0.95 * toward))
        : turn(-0.45)
    pose.slerp(to, clamp(s.brace * falling, 0, 1))
  }
  return pose
}
// Kneeling with the chest on the floor is a balancing act. A lifeless body
// can't hold it and tips over to one side, then its own weight soaks up what
// is left of the motion.
function slump(a, dt) {
  if (a.hp > 0 || a.parts[1].body.position.y > 0.42) return
  a.landed += dt
  const hips = a.parts[3].body
  if (hips.position.y < 0.27 || a.landed > 1.2) a.tip = 0
  if (a.tip) hips.applyForce(new C.Vec3(a.right.x * a.tip * 260, 0, a.right.z * a.tip * 260))
  if (a.landed < 0.35) return
  for (const { body } of a.parts) {
    body.velocity.scale(1 - 1.8 * dt, body.velocity)
    body.angularVelocity.scale(1 - 2.6 * dt, body.angularVelocity)
  }
}
export function pull(a, dt) {
  if (a.human && a.fallen && !a.collapse) slump(a, dt)
  const s = a.tension
  if (!s) return
  // Lying down there is nothing left to hold up.
  s.t += a.parts[1].body.position.y < 0.42 ? 3.5 * dt : dt
  const left = 1 - clamp(s.t / (s.fade * 2.2), 0, 1)
  if (!left) {
    relax(a)
    return
  }
  const chest = a.parts[1]
  const facing = three(chest.body.quaternion)
    .multiply(chest.restQuaternion.clone().invert())
    .multiply(a.bindRot)
  const front = v(0, 0, 1).applyQuaternion(facing),
    right = v(1, 0, 0).applyQuaternion(facing)
  const { velocity } = chest.body
  s.falling = clamp(-velocity.y * 1.1 - 0.25, 0, 1)
  s.ahead = clamp(-front.y * 1.6 + (front.x * velocity.x + front.z * velocity.z) * 0.7, -1, 1)
  s.aside = clamp(-right.y * 1.6 + (right.x * velocity.x + right.z * velocity.z) * 0.7, -1, 1)
  for (const m of a.muscles) {
    const level = s.tone[m.group] * left * left
    if (level < 0.012) {
      for (const motor of m.motors) motor.enabled = false
      continue
    }
    const error = three(m.parent.body.quaternion)
      .multiply(m.before)
      .multiply(goal(m, s))
      .multiply(m.after)
      .multiply(three(m.child.body.quaternion).invert())
    const sign = error.w < 0 ? -2 : 2
    const e = new C.Vec3(error.x * sign, error.y * sign, error.z * sign)
    const limit = peak[m.kind] * level * dt
    m.motors.forEach((motor, k) => {
      const axis = m.single ? m.link.bodyA.vectorToWorldFrame(m.link.axisA) : axes[k]
      motor.enabled = true
      motor.axisA.copy(axis)
      motor.axisB.copy(axis)
      motor.targetVelocity = clamp(e.dot(axis) * 9, -7, 7)
      motor.maxForce = limit
      motor.minForce = -limit
    })
  }
}
