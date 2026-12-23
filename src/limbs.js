// Arms and legs that bend the way a body does and never cross the rest of it.
// Each joint moves from where it was toward where it should be, a little at a
// time. Whatever then touches the trunk, another limb or the floor is pushed
// back out. As every step starts from a free place, nothing gets through.
import { T, v, clamp, PI } from './engine.js'

export const PARENT = [1, 2, 3, -1, 3, 4, 5, 1, 7, 8, 3, 10, 11, 1, 13, 14]
export const CORE = [3, 2, 1, 0]
export const LIMBS = [4, 10, 7, 13]
export const UP = v(0, 1, 0)
export const isLeg = (n) => n % 6 === 4
const sideOf = (n) => (n < 10 ? -1 : 1)
export const ease = (x) => {
  x = clamp(x, 0, 1)
  return x * x * (3 - 2 * x)
}
export const about = (x, y, z, angle) => new T.Quaternion().setFromAxisAngle(v(x, y, z), angle)
export const inverse = (q) => q.clone().invert()

// The same pivots as the pose on foot in people.js and the ragdoll.
export function skeleton(a) {
  if (a.skeleton) return a.skeleton
  const turned = a.id === 2 ? -1 : 1
  const pivot = [v(0, 1.55, 0.013), v(0, 1.16, 0), v(0, 0.993, 0), null]
  for (const s of [-1, 1]) {
    const z = s * 0.064 * turned
    pivot.push(v(s * 0.105, 0.86, 0), v(s * 0.17, 0.48, 0.066 + z * 0.54), v(s * 0.217, 0.121, z))
    pivot.push(v(s * 0.226, 1.436, 0), v(s * 0.294, 1.14, 0.026), v(s * 0.32, 0.89, 0.121))
  }
  // From the joint with the parent to the middle of the bone, and from the
  // middle of the parent to that joint.
  const arm = a.home.map((h, i) => (pivot[i] ? h.clone().sub(pivot[i]) : v()))
  const link = a.home.map((h, i) => (pivot[i] ? pivot[i].clone().sub(a.home[PARENT[i]]) : v()))
  // Along each long bone, and how far the hinge is turned with a straight limb.
  const bone = {},
    straight = {},
    thick = {}
  for (const n of LIMBS) {
    bone[n] = [pivot[n + 1].clone().sub(pivot[n]), pivot[n + 2].clone().sub(pivot[n + 1])]
    const [p, q] = bone[n]
    straight[n] = Math.atan2(q.z, -q.y) - Math.atan2(p.z, -p.y)
    const wide = (i) => (a.parts[i].w + a.parts[i].d) / 2
    thick[n] = isLeg(n)
      ? [0.4 * wide(n), 0.4 * wide(n + 1), 0.36 * a.parts[n + 2].h]
      : [0.38 * wide(n), 0.37 * wide(n + 1), 0.034]
  }
  return (a.skeleton = { pivot, arm, link, bone, straight, thick })
}
// Turn of a bone since the standing pose, and back to its drawn rotation.
export const turnOf = (a, i) =>
  a.parts[i].g.quaternion.clone().multiply(inverse(a.parts[i].restQuaternion)).multiply(a.bindRot)
export const drawn = (a, i, w) => w.clone().multiply(a.bindInv).multiply(a.parts[i].restQuaternion)
export function radius(part, q) {
  const u = UP.clone().applyQuaternion(inverse(q))
  return (Math.abs(u.x) * part.w + Math.abs(u.y) * part.h + Math.abs(u.z) * part.d) * 0.5
}
export const ownTurn = (turn, i) => inverse(turn[PARENT[i]]).multiply(turn[i])

// Two bones with a hinge between them. `pole` is where the knee or the elbow
// points. Keeps the hinge on its own axis, as the ragdoll needs it later.
export function solve(from, to, pole, first, second, knee) {
  const aside = first.x + second.x,
    l1 = Math.hypot(first.y, first.z),
    l2 = Math.hypot(second.y, second.z)
  const tight = Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(knee ? MOST[0] : MOST[1]))
  const way = to.clone().sub(from)
  const reach = clamp(way.length(), Math.hypot(aside, tight), Math.hypot(aside, l1 + l2 - 0.0002))
  way.normalize()
  const side = pole.clone().cross(way)
  if (side.lengthSq() < 1e-6) side.set(way.y, -way.x, 0.01)
  side.normalize().multiplyScalar(knee ? 1 : -1)
  const sin = aside / reach
  const x = side.multiplyScalar(Math.sqrt(1 - sin * sin)).addScaledVector(way, sin)
  const down = way.multiplyScalar(reach).addScaledVector(x, -aside).normalize()
  const frame = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(x, down.clone().negate(), down.clone().cross(x)),
  )
  const span = Math.sqrt(reach * reach - aside * aside)
  const flex = PI - Math.acos(clamp((l1 * l1 + l2 * l2 - span * span) / (2 * l1 * l2), -1, 1))
  const lead = Math.acos(clamp((span * span + l1 * l1 - l2 * l2) / (2 * l1 * span), -1, 1))
  const s = knee ? 1 : -1
  return [
    frame.clone().multiply(about(1, 0, 0, Math.atan2(first.z, -first.y) - s * lead)),
    frame.multiply(about(1, 0, 0, Math.atan2(second.z, -second.y) - s * (lead - flex))),
  ]
}
// How far a knee and an elbow fold.
const MOST = [2.24, 2.3]

// ---- What a hip and a shoulder can do ----
const over = (x, low, high) => Math.max(0, low - x, x - high)
const DOWN = v(0, -1, 0)
// Turn about the bone itself, positive outwards.
function twistOf(q, s) {
  let t = 2 * Math.atan2(q.y, q.w)
  if (t > PI) t -= 2 * PI
  else if (t < -PI) t += 2 * PI
  return t * s
}
const HIP = { flex: [-0.42, 2.2], open: [-0.42, 0.95], twist: [-0.7, 0.9] }
const SHOULDER = { back: -0.7, across: -0.66, twist: [-1.6, 1.45] }
// How far past its limits a joint is, in radians more or less. `q` is the turn
// from the trunk.
export function strain(n, q) {
  const s = sideOf(n),
    d = DOWN.clone().applyQuaternion(q),
    out = d.x * s
  if (isLeg(n))
    return (
      over(Math.atan2(d.z, -d.y), ...HIP.flex) * (1 - out * out) +
      over(Math.asin(clamp(out, -1, 1)), ...HIP.open) +
      over(twistOf(q, s), ...HIP.twist)
    )
  // Overhead there is no telling a turn of the arm from a swing.
  const sure = 1 - Math.max(0, d.y) ** 3
  return (
    1.4 * Math.max(0, SHOULDER.back - d.z) +
    1.4 * Math.max(0, SHOULDER.across - out) +
    // Never behind the back.
    (d.z < 0 ? 1.6 * Math.max(0, -d.z) * Math.max(0, 0.15 - out) : 0) +
    sure * over(twistOf(q, s), ...SHOULDER.twist)
  )
}
// Brings a joint back inside its limits, `most` radians at a time.
function relax(n, q, most) {
  const s = sideOf(n)
  const twist = twistOf(q, s),
    [low, high] = isLeg(n) ? HIP.twist : SHOULDER.twist
  const d = DOWN.clone().applyQuaternion(q)
  const extra = twist < low ? low - twist : twist > high ? high - twist : 0
  if (extra && (isLeg(n) || d.y < 0.75)) q.multiply(about(0, 1, 0, clamp(extra, -most, most) * s))
  const to = d.clone()
  if (isLeg(n)) {
    const open = Math.asin(clamp(d.x * s, -1, 1)),
      flex = Math.atan2(d.z, -d.y)
    const o = clamp(open, ...HIP.open),
      f = Math.abs(open) > 1.3 ? flex : clamp(flex, ...HIP.flex)
    if (o === open && f === flex) return
    to.set(Math.sin(o) * s, -Math.cos(o) * Math.cos(f), Math.cos(o) * Math.sin(f))
  } else {
    let out = Math.max(d.x * s, SHOULDER.across)
    const z = Math.max(d.z, SHOULDER.back)
    if (z < 0) out = Math.max(out, Math.min(0.12, -0.5 * z))
    if (out === d.x * s && z === d.z) return
    const rest = Math.sqrt(Math.max(0.0001, 1 - out * out - z * z))
    to.set(out * s, d.y < 0 ? -rest : rest, z).normalize()
  }
  const back = new T.Quaternion().setFromUnitVectors(d, to)
  const angle = 2 * Math.acos(Math.min(1, Math.abs(back.w)))
  if (angle > 1e-5) q.premultiply(new T.Quaternion().slerp(back, Math.min(1, most / angle)))
}

// ---- Shapes ----
// The trunk as rounded boxes, a little inside what is drawn: half sizes and
// rounding as shares of each part.
const BOX = {
  0: [0.4, 0.44, 0.42, 0.36],
  1: [0.45, 0.47, 0.42, 0.38],
  2: [0.46, 0.55, 0.45, 0.4],
  3: [0.46, 0.5, 0.46, 0.4],
}
// Where a thigh leaves the trunk.
const ROOT = 0.34
const local = v(),
  slope = v()
// Distance to the surface of a part of the trunk. Leaves the way out in `slope`
// when asked, as it takes longer.
function toTrunk(a, shape, i, p, out) {
  const { q, back, at } = shape[i],
    part = a.parts[i],
    [w, h, d, r] = BOX[i]
  const round = r * Math.min(part.w, part.d)
  local.copy(p).sub(at).applyQuaternion(back)
  const x = Math.abs(local.x) - w * part.w + round,
    y = Math.abs(local.y) - h * part.h + Math.min(round, h * part.h),
    z = Math.abs(local.z) - d * part.d + round
  const ox = Math.max(x, 0),
    oy = Math.max(y, 0),
    oz = Math.max(z, 0),
    far = Math.sqrt(ox * ox + oy * oy + oz * oz)
  const least = (far > 1e-6 ? far : Math.min(0, Math.max(x, z))) - round
  if (!out) return least
  if (far > 1e-6)
    slope
      .set(ox * Math.sign(local.x), oy * Math.sign(local.y), oz * Math.sign(local.z))
      .divideScalar(far)
  // Inside, the nearest side. Up and down lead only into the next part.
  else if (x > z) slope.set(Math.sign(local.x) || 1, 0, 0)
  else slope.set(0, 0, Math.sign(local.z) || 1)
  slope.applyQuaternion(q)
  return least
}
function trunkShape(a, pose) {
  const shape = []
  for (const i of CORE) {
    const q = drawn(a, i, pose.turn[i])
    const { w, h, d } = a.parts[i],
      [x, y, z] = BOX[i]
    shape[i] = { q, back: inverse(q), at: pose.pos[i], size: Math.hypot(x * w, y * h, z * d) }
  }
  return shape
}

// ---- One limb ----
// Three capsules: two long bones and the foot or the hand.
function place(a, limb, pose) {
  const { link, bone, arm: rod } = skeleton(a)
  const { n, own, turn, joint, ends } = limb
  const up = PARENT[n]
  joint[0].copy(link[n]).applyQuaternion(pose.turn[up]).add(pose.pos[up])
  turn[0].copy(pose.turn[up]).multiply(own[0])
  joint[1].copy(bone[n][0]).applyQuaternion(turn[0]).add(joint[0])
  turn[1].copy(turn[0]).multiply(own[1])
  joint[2].copy(bone[n][1]).applyQuaternion(turn[1]).add(joint[1])
  turn[2].copy(turn[1]).multiply(own[2])
  // The beginning of a thigh or an upper arm belongs to the trunk.
  ends[0].from.lerpVectors(joint[0], joint[1], isLeg(n) ? ROOT : 0.3)
  ends[0].to.copy(joint[1])
  ends[1].from.copy(joint[1])
  ends[1].to.copy(joint[2])
  const last = ends[2],
    middle = rod[n + 2]
  if (isLeg(n)) {
    const long = a.parts[n + 2].d / 2 - limb.thick[2]
    last.from
      .set(middle.x, middle.y - 0.012, middle.z - long)
      .applyQuaternion(turn[2])
      .add(joint[2])
    last.to
      .set(middle.x, middle.y - 0.012, middle.z + long)
      .applyQuaternion(turn[2])
      .add(joint[2])
  } else {
    last.from.copy(joint[2])
    last.to.copy(middle).multiplyScalar(1.55).applyQuaternion(turn[2]).add(joint[2])
  }
}
const flexOf = (limb) => {
  const { x, w } = limb.own[1]
  let h = 2 * Math.atan2(x, w)
  if (h > PI) h -= 2 * PI
  else if (h < -PI) h += 2 * PI
  const flex = (h - limb.straight) * (isLeg(limb.n) ? 1 : -1)
  // A fall may fold an elbow past half a turn. That's too far, not backwards.
  return flex < -1.7 ? flex + 2 * PI : flex
}
const spin = v(),
  hinge = v(),
  lever = v(),
  turner = new T.Quaternion()
// How a push along `way` at `p` turns the first joint and the hinge.
function pull(limb, k, p, way, out) {
  out.first.copy(p).sub(limb.joint[0]).cross(way)
  out.bend = 0
  if (k) {
    hinge.set(1, 0, 0).applyQuaternion(limb.turn[0])
    out.bend = hinge.dot(lever.copy(p).sub(limb.joint[1]).cross(way))
  }
  return limb.free * (out.first.lengthSq() + 0.8 * out.bend * out.bend)
}
function push(a, pose, limb, by, amount) {
  const first = Math.min(0.12, amount * limb.free * by.first.length())
  if (first > 1e-7) {
    spin.copy(by.first).normalize()
    turner.setFromAxisAngle(spin, first)
    // The same turn, seen from the trunk.
    const up = pose.turn[PARENT[limb.n]]
    limb.own[0].premultiply(up).premultiply(turner).premultiply(inverse(up)).normalize()
  }
  if (by.bend) {
    const leg = isLeg(limb.n),
      sign = leg ? 1 : -1
    const flex = flexOf(limb)
    const more = clamp(amount * limb.free * 0.8 * by.bend, -0.12, 0.12) * sign
    const to = clamp(flex + more, 0.03, leg ? MOST[0] : MOST[1])
    limb.own[1].multiply(
      turner.set(Math.sin(((to - flex) * sign) / 2), 0, 0, Math.cos((to - flex) / 2)),
    )
  }
  place(a, limb, pose)
}
const one = { first: v(), bend: 0 },
  two = { first: v(), bend: 0 }
const d1 = v(),
  d2 = v(),
  gap = v(),
  p1 = v(),
  p2 = v()
// The nearest points of two capsules, in p1 and p2.
function nearest(m, n) {
  d1.subVectors(m.to, m.from)
  d2.subVectors(n.to, n.from)
  gap.subVectors(m.from, n.from)
  const aa = d1.dot(d1),
    bb = d2.dot(d2),
    f = d2.dot(gap),
    c = d1.dot(gap),
    b = d1.dot(d2),
    den = aa * bb - b * b
  let s = den > 1e-9 ? clamp((b * f - c * bb) / den, 0, 1) : 0.5,
    t = (b * s + f) / bb
  if (t < 0) {
    t = 0
    s = clamp(-c / aa, 0, 1)
  } else if (t > 1) {
    t = 1
    s = clamp((b - c) / aa, 0, 1)
  }
  p1.copy(m.from).addScaledVector(d1, s)
  p2.copy(n.from).addScaledVector(d2, t)
}
const way = v(),
  spot = v(),
  best = v()
// How deep an arm is caught under the rest of the body. `up` tells which way
// leads out of it.
function caught(limb, up, deep) {
  if (up < -0.3) limb.under = Math.max(limb.under, deep)
}
// Stands for the trunk where limbs keep what they run into.
const TRUNK = { n: 0, met: null }
function meet(limb, other, mine, its, deep) {
  const { met } = limb
  met.other = other
  met.mine.copy(mine)
  met.at.copy(its)
  met.deep = deep
}
// Two limbs side by side.
function split(a, pose, m, n, touch) {
  let worst = 0
  // For an arm the thigh begins closer to the hip.
  const thigh = isLeg(n.n) && !isLeg(m.n)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const room = m.thick[i] + n.thick[j] - touch(m.n + i, n.n + j)
      if (thigh && !j) n.ends[0].from.lerpVectors(n.joint[0], n.joint[1], 0.1)
      nearest(m.ends[i], n.ends[j])
      way.subVectors(p1, p2)
      const far = way.length()
      if (far >= room || far < 1e-5) continue
      way.divideScalar(far)
      const w = pull(m, i, p1, way, one)
      const u = pull(n, j, p2, way.negate(), two)
      if (w + u < 1e-5) continue
      const amount = Math.min(room - far, 0.02) / (w + u)
      push(a, pose, m, one, amount)
      push(a, pose, n, two, amount)
      worst = Math.max(worst, room - far)
      // Only an arm caught below a leg. `way` leads from the first to the second.
      if (isLeg(m.n) !== isLeg(n.n)) caught(isLeg(m.n) ? n : m, isLeg(m.n) ? way.y : -way.y, room - far)
      if (room - far > m.met.deep) meet(m, n, p1, p2, room - far)
      if (room - far > n.met.deep) meet(n, m, p2, p1, room - far)
    }
  if (thigh) n.ends[0].from.lerpVectors(n.joint[0], n.joint[1], ROOT)
  return worst
}
// Which parts of the trunk each bone can run into.
const REACH = {
  leg: [
    [1, 2],
    [1, 2, 3],
    [1, 2, 3],
  ],
  arm: [[0], [0, 1, 2, 3], [0, 1, 2, 3]],
}
function clearTrunk(a, pose, limb, shape) {
  let worst = 0
  const list = REACH[isLeg(limb.n) ? 'leg' : 'arm']
  for (let k = 0; k < 3; k++)
    for (const i of list[k]) {
      const { from, to } = limb.ends[k]
      // Too far away to touch, whichever way they are turned.
      const near = shape[i].size + limb.thick[k] + from.distanceTo(to) / 2
      if (spot.lerpVectors(from, to, 0.5).distanceToSquared(shape[i].at) > near * near) continue
      let least = 1
      for (let j = 0; j < 5; j++) {
        spot.lerpVectors(from, to, j / 4)
        const far = toTrunk(a, shape, i, spot)
        if (far >= least) continue
        least = far
        best.copy(spot)
      }
      // A thigh against the belly gives in, as both are soft.
      const deep = limb.thick[k] - least - (isLeg(limb.n) && !k ? 0.03 : 0.004)
      if (deep <= 0) continue
      toTrunk(a, shape, i, best, true)
      way.copy(slope)
      const w = pull(limb, k, best, way, one)
      if (w < 1e-4) continue
      push(a, pose, limb, one, Math.min(deep, 0.02) / w)
      worst = Math.max(worst, deep)
      if (isLeg(limb.n)) continue
      caught(limb, way.y, deep)
      if (deep > limb.met.deep) meet(limb, TRUNK, best, pose.pos[1], deep)
    }
  return worst
}
function clearFloor(a, pose, limb) {
  let worst = 0
  for (let k = 0; k < 3; k++)
    for (const end of k === 2 ? ['from', 'to'] : ['to']) {
      const p = limb.ends[k][end],
        least = k < 2 ? limb.thick[k] : limb.thick[k] + (isLeg(limb.n) ? 0.005 : -0.006)
      if (p.y >= least) continue
      const deep = least - p.y
      best.copy(p)
      // The foot and the hand give way first.
      if (k === 2) {
        const out = lever.copy(p).sub(limb.joint[2]),
          flat = Math.hypot(out.x, out.z)
        if (flat > 0.03) {
          spin.copy(out).cross(UP).normalize()
          turner.setFromAxisAngle(spin, Math.min(0.1, (0.7 * deep) / flat))
          const up = limb.turn[1]
          const next = limb.own[2].clone().premultiply(up).premultiply(turner).premultiply(inverse(up))
          if (2 * Math.acos(Math.min(1, Math.abs(next.w))) < 1.1) {
            limb.own[2].copy(next).normalize()
            place(a, limb, pose)
          }
        }
      }
      const w = pull(limb, k, best, UP, one)
      if (w < 1e-4) continue
      push(a, pose, limb, one, Math.min(deep, 0.03) / w)
      worst = Math.max(worst, deep)
    }
  return worst
}

// A leg is heavy. The foot goes no higher than `most`, whatever the pose says.
const footAt = (limb) => best.lerpVectors(limb.ends[2].from, limb.ends[2].to, 0.5)
function weigh(a, pose, limb, most) {
  const deep = footAt(limb).y - most
  if (deep > 0) carryFoot(a, pose, limb, DOWN, deep)
}
function carryFoot(a, pose, limb, way, deep) {
  pull(limb, 2, footAt(limb), way, one)
  // The hip turns the leg about itself only a little. The rest is up to the knee.
  const along = lever.subVectors(limb.joint[1], limb.joint[0]).normalize()
  const free = clamp(1 - Math.abs(twistOf(limb.own[0], sideOf(limb.n))) / 0.55, 0, 1)
  one.first.addScaledVector(along, (free - 1) * one.first.dot(along))
  const w = limb.free * (one.first.lengthSq() + 0.8 * one.bend * one.bend)
  if (w > 1e-4) push(a, pose, limb, one, Math.min(deep, 0.03) / w)
}

// Two limbs that landed crossed hold each other back. The one on top rises,
// goes over and comes down on its own side. Of two arms, the outer one goes
// round in front of the other.
function untangle(a, pose, limb, dt) {
  const { own, want, met, last, over } = limb,
    { other } = met
  limb.rest -= dt
  if (over) {
    over.left -= dt
    over.free = other ? 0 : over.free + dt
    const still = Math.max(own[0].angleTo(last[0]), own[1].angleTo(last[1])) < 0.3 * dt
    if (over.free > 0.3 || (over.y >= over.top && still)) over.left = 0
    // As far as what it still leans on.
    if (other) over.top = clamp(met.at.dot(over.way) + over.room, over.top, over.most)
    over.y = over.left > 0 ? Math.min(over.top, over.y + 0.75 * dt) : over.y - 0.6 * dt
    if (over.left <= 0 && over.y < footAt(limb).dot(over.way) - 0.02) {
      limb.over = null
      limb.held = 0
      // Not again and again when there is no way through.
      limb.tries = limb.past === over.by ? limb.tries + 1 : 0
      limb.past = over.by
      limb.rest = limb.tries > 2 ? 60 : 0.15 + 1.6 * limb.tries
    }
    return
  }
  const far = Math.max(own[0].angleTo(want[0]), 0.8 * own[1].angleTo(want[1]))
  limb.held = other && far > 0.16 ? limb.held + dt : Math.max(0, limb.held - 2 * dt)
  if (limb.held < 0.14 || !other || other.over) return
  const way = v(0, 1, 0),
    trunk = other === TRUNK,
    arms = !trunk && !isLeg(limb.n) && !isLeg(other.n)
  // A hand behind the back comes round its own side.
  if (trunk) way.set(sideOf(limb.n), 0, 0).applyQuaternion(pose.turn[1])
  if (arms) way.set(0, 0, 1).applyQuaternion(pose.turn[1])
  // An arm rather than a leg, then the one on top.
  let who = trunk || met.mine.dot(way) > met.at.dot(way) ? limb : other
  if (!trunk && isLeg(limb.n) !== isLeg(other.n)) who = isLeg(limb.n) ? other : limb
  if (who.rest > 0 || who.over) return
  const y = footAt(who).dot(way),
    room = trunk ? 0.32 : arms ? 0.12 : 0.17,
    most = y + (arms ? 0.2 : isLeg(who.n) ? 0.3 : 0.4)
  who.over = {
    by: who.met.other,
    way,
    y,
    room,
    top: clamp(who.met.at.dot(way) + room, y, most),
    most,
    left: 1.2,
    free: 0,
  }
}

// ---- All of them ----
const newLimb = (a, n) => {
  const { thick, straight } = skeleton(a)
  return {
    n,
    own: [0, 1, 2].map((k) =>
      ownTurn(
        a.parts.map((_, i) => turnOf(a, i)),
        n + k,
      ),
    ),
    last: [0, 1, 2].map(() => new T.Quaternion()),
    slide: [0, 1, 2].map(() => new T.Quaternion()),
    seen: [0, 1, 2].map(() => new T.Quaternion()),
    turn: [0, 1, 2].map(() => new T.Quaternion()),
    joint: [v(), v(), v()],
    ends: [0, 1, 2].map(() => ({ from: v(), to: v() })),
    speed: [0, 0, 0],
    thick: thick[n],
    straight: straight[n],
    free: 1,
    under: 0,
    // What it runs into, for how long, and the way over it.
    met: { other: null, mine: v(), at: v(), deep: 0 },
    want: [0, 1, 2].map(() => new T.Quaternion()),
    held: 0,
    rest: 0,
    tries: 0,
    past: null,
    over: null,
    age: 0,
    high: 9,
    slip: SLIDE,
  }
}
export const limbsOf = (a) => LIMBS.map((n) => newLimb(a, n))
const QUICK = [3.2, 4.4, 5],
  FAST = [5, 6.5, 8],
  SLIDE = 0.45,
  GLIDE = 3.2,
  SINK = 1.1,
  STILL = new T.Quaternion(),
  HASTE = 16
const nothing = () => 0.004
// Moves every limb toward `pose` and keeps it out of everything else. The
// trunk is where `pose` says. `touch` is how far two bones may press together,
// `heavy` how easily a limb gives way and `low` how high a foot may go.
export function settle(a, limbs, pose, dt, { touch = nothing, heavy = {}, low = {} } = {}) {
  const shape = trunkShape(a, pose)
  for (const limb of limbs) {
    const { n, own, speed } = limb
    own.forEach((q, k) => limb.last[k].copy(q))
    limb.free = heavy[n] ?? (isLeg(n) ? 0.35 : 1)
    for (let k = 0; k < 3; k++) {
      const want = limb.want[k].copy(ownTurn(pose.turn, n + k)),
        far = own[k].angleTo(want)
      // Gathers speed and slows down again before it gets there.
      const most = Math.min(QUICK[k], speed[k] + HASTE * dt, Math.sqrt(2 * HASTE * far) + 0.02)
      speed[k] = Math.min(most, far / dt)
      if (far <= most * dt) own[k].copy(want)
      else own[k].rotateTowards(want, most * dt)
    }
    relax(n, own[0], 4 * dt)
    place(a, limb, pose)
  }
  const [l, r, m, n] = limbs
  for (let round = limbs[0].age ? 0 : -25; round < 5; round++) {
    let worst = 0
    for (const limb of limbs) {
      const { over, met } = limb
      limb.under = 0
      if (!round) met.other = null
      met.deep = 0
      if (over) {
        const short = over.y - footAt(limb).dot(over.way)
        if (short > 0) carryFoot(a, pose, limb, over.way, short)
        // A foot that is up comes down no faster than a leg does.
      } else if (limb.n in low)
        weigh(a, pose, limb, Math.max(low[limb.n], limb.high - (limb.age ? SINK * dt : 0)))
    }
    for (const limb of limbs) worst = Math.max(worst, clearTrunk(a, pose, limb, shape))
    worst = Math.max(worst, split(a, pose, l, r, touch))
    for (const arm of [m, n])
      for (const leg of [l, r]) worst = Math.max(worst, split(a, pose, arm, leg, touch))
    worst = Math.max(worst, split(a, pose, m, n, touch))
    // The floor is the only one that never gives in.
    for (const limb of limbs) worst = Math.max(worst, clearFloor(a, pose, limb))
    if (worst < 0.002) break
  }
  for (const limb of limbs) {
    untangle(a, pose, limb, dt)
    limb.high = footAt(limb).y
  }
  // What the fall left inside something comes out at once in here, and is seen
  // to slide out from where it was. Nothing is ever seen to jump.
  for (const limb of limbs) {
    // The further it has to go, the longer it takes.
    if (!limb.age)
      limb.slip = Math.max(SLIDE, ...limb.own.map((q, k) => q.angleTo(limb.last[k]) / GLIDE))
    const left = 1 - ease(limb.age / limb.slip)
    limb.own.forEach((q, k) => {
      const seen = limb.seen[k]
      if (!limb.age) {
        seen.copy(limb.last[k])
        limb.slide[k].copy(seen).multiply(inverse(q))
      }
      limb.last[k].copy(q)
      if (left) q.premultiply(STILL.clone().slerp(limb.slide[k], left))
      seen.rotateTowards(q, FAST[k] * dt)
      q.copy(limb.last[k])
    })
  }
  for (const limb of limbs) {
    // While it catches up it stays above the floor too.
    if (limb.seen[0].angleTo(limb.own[0]) + limb.seen[1].angleTo(limb.own[1]) > 0.02) {
      const { own } = limb
      limb.own = limb.seen
      place(a, limb, pose)
      const near = limb.seen.map((q) => q.clone())
      for (let round = 0; round < 4 && clearFloor(a, pose, limb) > 0.002; round++);
      limb.own = own
      limb.seen.forEach((q, k) => q.copy(near[k].rotateTowards(q, 0.4 * FAST[k] * dt)))
    }
    limb.age += dt
  }
  spread(a, limbs, pose)
}
// Writes the limbs down in the pose, as they are seen.
export function spread(a, limbs, pose) {
  const { arm: rod } = skeleton(a)
  for (const limb of limbs) {
    const { own } = limb
    if (limb.age) limb.own = limb.seen
    place(a, limb, pose)
    limb.own = own
    for (let k = 0; k < 3; k++) {
      const i = limb.n + k
      pose.turn[i] = limb.turn[k].clone().normalize()
      pose.pos[i] = rod[i].clone().applyQuaternion(limb.turn[k]).add(limb.joint[k])
    }
  }
}

// ---- Where the elbow goes ----
const probe = v()
// The way a knee or an elbow can point is free. Takes the most comfortable
// one near `pole`, and from then on follows it without jumps.
export function bend(a, pose, n, from, to, pole, first, second, swing) {
  const knee = isLeg(n),
    axis = to.clone().sub(from).normalize()
  const inv = inverse(pose.turn[PARENT[n]]),
    shape = pose.shape || (pose.shape = trunkShape(a, pose))
  const { thick } = skeleton(a)
  const attempt = (angle) => {
    const turns = solve(from, to, pole.clone().applyAxisAngle(axis, angle), first, second, knee)
    const middle = first.clone().applyQuaternion(turns[0]).add(from)
    let cost = 1.6 * strain(n, inv.clone().multiply(turns[0])) + 0.16 * Math.abs(angle)
    cost += 14 * Math.max(0, 0.062 - middle.y)
    for (const i of knee ? [1, 2] : [0, 1, 2, 3])
      for (const k of knee ? [0] : [0, 0.5]) {
        const deep = thick[n][1] - toTrunk(a, shape, i, probe.lerpVectors(middle, to, k))
        if (deep > 0) cost += 9 * deep
      }
    return { angle, turns, cost }
  }
  let found = attempt(swing[n] ?? 0)
  const near = swing[n] !== undefined
  const tries = near
    ? [-0.03, 0.03]
    : [-2.7, -2.25, -1.8, -1.35, -0.9, -0.45, 0.45, 0.9, 1.35, 1.8, 2.25, 2.7]
  const base = found.angle
  for (const d of tries) {
    const next = attempt(clamp(base + d, -PI, PI))
    if (next.cost < found.cost - (near ? 1e-4 : 0)) found = next
  }
  swing[n] = found.angle
  return found.turns
}
