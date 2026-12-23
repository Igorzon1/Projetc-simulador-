import { range } from './balance.js'
// The first moments on the floor, from the actual landing pose. The hip is
// anchored and all other pivots follow the same tree as the ragdoll. What
// comes after, once they can move, is in downed.js.
import { T, v, clamp } from './engine.js'
import { carry, plan, woundAt } from './downed.js'

const parent = [1, 2, 3, -1, 3, 4, 5, 1, 7, 8, 3, 10, 11, 1, 13, 14]
const up = v(0, 1, 0)
const rotation = (axis, angle) => new T.Quaternion().setFromAxisAngle(axis, angle)
const ease = (x) => {
  x = clamp(x, 0, 1)
  return x * x * (3 - 2 * x)
}
const effort = (time, start, rise, fall) =>
  ease((time - start) / rise) * (1 - ease((time - start - rise) / fall))
const swing = (from, to, weight = 1) => {
  const q = new T.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize())
  return new T.Quaternion().slerp(q, weight)
}
function lift(vector, angle) {
  const axis = vector.clone().cross(up)
  return axis.lengthSq() < 1e-7 ? new T.Quaternion() : rotation(axis.normalize(), angle)
}

// Vertical support radius of an oriented collider.
function radius(part, q) {
  const local = up.clone().applyQuaternion(q.clone().invert())
  return (Math.abs(local.x) * part.w + Math.abs(local.y) * part.h + Math.abs(local.z) * part.d) * 0.5
}
// `room` tells if a pose has space around it. `direct` skips the landing.
export function captureGround(a, links, room, direct) {
  const bones = a.parts.map((p, i) => {
    const pos = p.g.position.clone(),
      q = p.g.quaternion.clone()
    const node = { pos, q, delta: new T.Quaternion(), bottom: Math.min(0, pos.y - radius(p, q)) }
    if (parent[i] === -1) return node
    const b = a.parts[parent[i]].body
    const link = links.find(
      (l) => (l.bodyA === b && l.bodyB === p.body) || (l.bodyB === b && l.bodyA === p.body),
    )
    node.joint = v().copy(b.pointToWorldFrame(link.bodyA === b ? link.pivotA : link.pivotB))
    node.start = node.joint.clone()
    return node
  })
  const free = bones[7].joint.y + bones[8].pos.y > bones[13].joint.y + bones[14].pos.y ? 7 : 13
  const spine = bones[0].pos.clone().sub(bones[3].pos)
  const leg = a.leg < 0 ? 4 : 10
  const kneeAxis = v(1, 0, 0)
    .applyQuaternion(a.bindRot)
    .applyQuaternion(a.parts[leg].restQuaternion.clone().invert())
    .applyQuaternion(bones[leg].q)
  const thigh = bones[leg + 1].joint.clone().sub(bones[leg].joint)
  const shin = bones[leg + 2].joint.clone().sub(bones[leg + 1].joint)
  const bend = thigh.angleTo(shin)
  a.ground = {
    time: 0,
    bones,
    free,
    spine,
    leg,
    kneeAxis,
    bend,
    tempo: range(0.89, 1.12),
    effort: range(0.92, 1.09),
  }
  plan(a, a.ground, room, direct)
  for (const p of a.parts) {
    p.momentum.set(0, 0, 0)
    p.spin.set(0, 0, 0)
  }
}

function sorePoint(a, from) {
  const { i } = a.sore,
    { g, restQuaternion } = a.parts[i]
  const turn = g.quaternion.clone().multiply(restQuaternion.clone().invert()).multiply(a.bindRot)
  const goal = woundAt(a, { [i]: g.position }, { [i]: turn }, from)
  // Under the leg there is only floor.
  goal.y = Math.max(goal.y, 0.085)
  return goal
}
export function moveGround(a, dt) {
  const g = a.ground,
    p = a.parts
  g.time += dt
  if (carry(a, g, dt)) return
  const { bones: b, free, spine, leg, kneeAxis, bend } = g
  const t = g.time,
    cycle = 5.15 + 0.31 * a.id,
    phase = (t * g.tempo) % cycle
  // Separate breaths, efforts to lift the head and chest, and a delayed
  // attempt to move the sore leg. All pulses ease to zero before wrapping.
  const breath = 0.5 - 0.5 * Math.cos(3.1 * t + 0.27 * Math.sin(t * 1.7))
  const support = effort(phase, 0, 0.59, 1.23) + 0.66 * effort(phase, 2.12, 0.73, 1.18)
  const guard = effort(phase, 0.19, 0.72, 1.45) + 0.57 * effort(phase, 2.56, 0.81, 1.32)
  const withdraw =
    effort(phase, 0.07, 0.49, 0.89) +
    0.78 * effort(phase, 1.88, 0.64, 1.13) +
    0.4 * effort(phase, 3.75, 0.36, 0.77)
  const energy = (0.68 + (0.32 * a.hp) / 100) * (0.91 + 0.09 * Math.cos(t * 0.83))
  // Vary each effort independently of the breathing period.

  const raise = energy * support * g.effort
  const chest = 0.054 * breath + 0.27 * raise
  const reach = (0.15 * ease(t / 0.55) + 0.75 * guard) * energy * (0.95 + 0.05 * Math.sin(1.37 * t))
  function start(i) {
    const j = parent[i]
    return b[i].start.copy(b[i].joint).sub(b[j].pos).applyQuaternion(b[j].delta).add(p[j].g.position)
  }
  function set(i, delta) {
    const bone = b[i],
      part = p[i],
      m = part.g,
      old = m.position.clone(),
      prev = m.quaternion.clone()
    const pivot = start(i),
      arm = bone.pos.clone().sub(bone.joint)
    bone.delta.copy(delta)
    function pose() {
      m.quaternion.copy(bone.delta).multiply(bone.q)
      m.position.copy(arm).applyQuaternion(bone.delta).add(pivot)
    }
    pose()
    // Limit downward motion at the floor by turning the segment around
    // its joint, never by separating it from the rest of the chain.
    for (let j = 0; j < 6; j++) {
      const depth = bone.bottom + radius(part, m.quaternion) - m.position.y
      if (depth <= 0.0003) break
      const axis = m.position.clone().sub(pivot)
      const correction = Math.min(0.12, depth / Math.max(0.035, Math.hypot(axis.x, axis.z)))
      bone.delta.premultiply(lift(axis, correction))
      pose()
    }
    const body = part.body
    body.position.copy(m.position)
    body.quaternion.copy(m.quaternion)
    body.aabbNeedsUpdate = true
    part.momentum
      .copy(m.position)
      .sub(old)
      .multiplyScalar(1 / dt)
      .clampLength(0, 1.4)
    const turn = prev.invert().premultiply(m.quaternion)
    part.spin
      .set(turn.x, turn.y, turn.z)
      .multiplyScalar((2 * Math.sign(turn.w)) / dt)
      .clampLength(0, 3.5)
  }
  set(2, lift(spine, chest * 0.58))
  set(1, lift(spine, chest))
  const side = free === 7 ? -1 : 1
  const look = side * (0.19 * guard - 0.13 * withdraw)
  const neck = lift(spine, chest + 0.26 * raise + 0.031 * breath)
  neck.premultiply(rotation(up, look))
  neck.premultiply(rotation(spine.clone().normalize(), side * 0.31 * raise))
  set(0, neck)
  // Lift the thigh. Flex about the existing knee axis, drawing the ankle
  // in without bending an already folded knee past its mechanical limit.
  const first = lift(b[leg + 1].joint.clone().sub(b[leg].joint), 0.24 * withdraw * energy)
  set(leg, first)
  const flex = clamp(2.24 - bend, 0, 0.28) * withdraw * energy
  set(leg + 1, b[leg].delta.clone().multiply(rotation(kneeAxis, flex)))
  set(leg + 2, b[leg + 1].delta.clone())
  for (const i of [7, 13]) {
    const movable = i === free
    const shoulder = start(i)
    const elbow = b[i + 1].joint
    const original = elbow.clone().sub(b[i].joint)
    const goal = a.sore ? sorePoint(a, shoulder) : p[leg].g.position.clone().addScaledVector(up, 0.16)
    const upperTarget = movable ? goal.clone().sub(shoulder) : elbow.clone().sub(shoulder)
    const upper = swing(original, upperTarget, movable ? reach * 0.52 : 1)
    if (movable) upper.premultiply(lift(original, 0.22 * raise))
    set(i, upper)
    const span = b[i + 2].pos.clone().sub(elbow)
    const target = (movable ? goal : b[i + 2].pos.clone()).sub(start(i + 1))
    const lower = swing(span, target, movable ? reach : 1)
    if (movable) lower.premultiply(lift(span, 0.34 * raise))
    set(i + 1, lower)
    set(i + 2, b[i + 1].delta.clone())
  }
}
