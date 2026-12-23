// What someone who fell and is still alive does next: turns over, props up on
// an elbow, sits, kneels or drags along the floor. The place of the wound, the
// way they landed and what strength is left decide which. A posture is only a
// goal for the hips, the spine and the ends of the limbs. The limbs are then
// solved from the joints, so the same posture never looks quite the same.
import { T, v, clamp, mix, PI } from './engine.js'
import { range } from './balance.js'
import {
  CORE,
  LIMBS,
  PARENT,
  about,
  bend,
  drawn,
  ease,
  inverse,
  isLeg,
  limbsOf,
  ownTurn,
  radius,
  settle,
  skeleton,
  solve,
  spread,
  turnOf,
} from './limbs.js'

const leg = (s) => (s < 0 ? 4 : 10)
const arm = (s) => (s < 0 ? 7 : 13)
const DOWN = v(0, -1, 0)
// The pose right now, with the ends of the limbs and how far the trunk is
// into the floor.
function snapshot(a) {
  const pos = a.parts.map((p) => p.g.position.clone()),
    turn = a.parts.map((_, i) => turnOf(a, i))
  const deep = Math.max(0, ...CORE.map((i) => radius(a.parts[i], a.parts[i].g.quaternion) - pos[i].y))
  return { at: pos[3], pos, turn, ends: endsOf(a, { pos, turn }), deep, upright: landing(a).upright }
}
// Where each limb begins, and its ankle or wrist.
function endsOf(a, { pos, turn }) {
  const { arm: rod } = skeleton(a),
    ends = {}
  for (const n of LIMBS)
    ends[n] = {
      from: rod[n].clone().negate().applyQuaternion(turn[n]).add(pos[n]),
      end: rod[n + 2]
        .clone()
        .negate()
        .applyQuaternion(turn[n + 2])
        .add(pos[n + 2]),
    }
  return ends
}

// Places a whole limb from its first joint. `pole` is where the knee or the
// elbow would rather point. `lay` is the way the palm faces when it rests on
// something, otherwise the hand goes on straight from the forearm.
function limb(a, pose, n, end, pole, last, lay = null) {
  const { arm: rod, link, bone } = skeleton(a)
  const { turn, pos } = pose,
    knee = isLeg(n)
  const from = link[n].clone().applyQuaternion(turn[PARENT[n]]).add(pos[PARENT[n]])
  const [first, second] = bone[n]
  // Too close to reach: further out over the floor, never deeper.
  const near = knee ? 0.33 : 0.24,
    out = end.clone().sub(from)
  if (out.length() < near) {
    const flat = Math.hypot(out.x, out.z) || 1
    const wide = Math.sqrt(Math.max(0, near * near - out.y * out.y)) / flat
    end = v(from.x + out.x * wide, end.y, from.z + out.z * wide)
  }
  const swing = (pose.swing ??= {})
  if (knee) [turn[n], turn[n + 1]] = bend(a, pose, n, from, end, pole, first, second, swing)
  else {
    // The hand is what has to get there. Its angle depends on the forearm.
    const whole = second.clone().add(rod[n + 2])
    const guess = pole.clone().applyAxisAngle(end.clone().sub(from).normalize(), swing[n] ?? 0)
    const [, fore] = solve(from, end, guess, first, whole, false)
    const wrist = end.clone().sub(rod[n + 2].clone().applyQuaternion(palm(a, n, fore, lay)))
    ;[turn[n], turn[n + 1]] = bend(a, pose, n, from, wrist, pole, first, second, swing)
  }
  if (knee) {
    // An ankle only turns so far. Beyond that the toes stay up.
    const foot = last(turn[n + 1])
    const far = foot.angleTo(turn[n + 1])
    turn[n + 2] = turn[n + 1].clone().slerp(foot, Math.min(1, 0.95 / Math.max(far, 0.01)))
  } else turn[n + 2] = palm(a, n, turn[n + 1], lay)
  pos[n] = from.clone().add(rod[n].clone().applyQuaternion(turn[n]))
  const middle = first.clone().applyQuaternion(turn[n]).add(from)
  pos[n + 1] = middle.clone().add(rod[n + 1].clone().applyQuaternion(turn[n + 1]))
  const joint = middle.add(second.clone().applyQuaternion(turn[n + 1]))
  pos[n + 2] = joint.add(rod[n + 2].clone().applyQuaternion(turn[n + 2]))
}
// A hand laid flat, as far as a wrist bends.
function palm(a, n, fore, lay) {
  if (!lay) return fore.clone()
  const fingers = skeleton(a).arm[n + 2].clone().normalize(),
    inside = v(n < 10 ? 1 : -1, 0, 0)
  const frame = (f, p) => {
    p = p.clone().addScaledVector(f, -p.dot(f)).normalize()
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(p, f, p.clone().cross(f)))
  }
  const along = fingers.clone().applyQuaternion(fore)
  along.addScaledVector(lay, -along.dot(lay))
  if (along.lengthSq() < 0.01) return fore.clone()
  const flat = frame(along.normalize(), lay).multiply(inverse(frame(fingers, inside)))
  const angle = fore.angleTo(flat)
  return fore.clone().slerp(flat, Math.min(1, 1.25 / Math.max(angle, 0.01)))
}

// Which part of the leg was hit. The ends of a bone belong to the joint.
export function spotOf(o, y) {
  const i = o.rigIndex
  if (i === 3) return 'hip'
  if (i < 4) return ['head', 'chest', 'belly'][i]
  const k = (i - 4) % 6
  if (k > 2) return 'arm'
  if (k === 0) return y < -0.62 ? 'knee' : 'thigh'
  if (k === 1) return y > 0.6 ? 'knee' : y < -0.68 ? 'ankle' : 'shin'
  return y > 0.35 ? 'ankle' : 'foot'
}

// Remembers the last wound, as a point on the bone. The pellets of one volley
// share the first one.
export function mark(a, o, shot, now) {
  const i = o.rigIndex,
    behind = shot.way.z > 0.4 && (i === 1 || i === 2)
  const spot = behind ? 'spine' : spotOf(o, shot.at.y / (o.h * 0.5))
  const side = i < 10 ? 'L' : 'R'
  if (i > 3) a.hurt[((i - 4) % 6 < 3 ? 'leg' : 'arm') + side] = true
  if (behind) a.hurt.back = true
  if (a.sore?.when === now) return
  a.sore = { i, at: shot.at.clone(), spot, when: now }
}

// First the usual one, then what else that wound allows.
const WAYS = {
  foot: { kneel: 1, sit: 0.75 },
  ankle: { kneel: 0.9, sit: 0.85 },
  shin: { sit: 1, side: 0.7 },
  knee: { sit: 1, side: 0.75 },
  thigh: { side: 1, sit: 0.85 },
  hip: { side: 1, back: 0.6 },
  legs: { back: 1, prone: 0.75 },
  belly: { side: 1, kneel: 0.6 },
  chest: { back: 1, sit: 0.6 },
  spine: { prone: 1, side: 0.65 },
  arm: { kneel: 1, sit: 0.8 },
  head: { kneel: 0.9, side: 0.75 },
}
// Strength it takes to get there and stay.
const EFFORT = { kneel: 0.48, sit: 0.35, side: 0.14, back: 0.14, prone: 0.12 }
export const strength = (a) => (0.75 * a.hp) / 100 + 0.25 * a.temper.grit
const wounded = (a) => (a.hurt.legL && a.hurt.legR ? 'legs' : a.sore?.spot || 'thigh')

// Lying down, the frame has the feet ahead and the head behind. `roll` is 0 on
// the back and a half turn on the face. Kneeling, it looks ahead.
function landing(a) {
  const hips = turnOf(a, 3),
    chest = turnOf(a, 1)
  const front = v(0, 0, 1).applyQuaternion(chest),
    right = v(1, 0, 0).applyQuaternion(chest)
  const spine = a.parts[1].g.position.clone().sub(a.parts[3].g.position)
  const level = Math.hypot(spine.x, spine.z)
  const upright = spine.y > 0.8 * spine.length()
  const ahead = upright ? v(0, 0, 1).applyQuaternion(hips) : spine.negate()
  const yaw = level < 0.02 && !upright ? 0 : Math.atan2(ahead.x, ahead.z)
  return {
    yaw,
    upright,
    on: upright ? 'up' : front.y < -0.45 ? 'prone' : front.y > 0.45 ? 'back' : 'side',
    down: right.y < 0 ? 1 : -1,
  }
}

const EASY = {
  prone: { prone: 0.25, side: 0.2, kneel: 0.15 },
  back: { back: 0.3, sit: 0.25 },
  side: { side: 0.3, sit: 0.1 },
  up: { kneel: 0.5 },
}
function choose(a, g) {
  const spot = wounded(a),
    power = strength(a),
    land = landing(a)
  const options = Object.entries(WAYS[spot])
    .map(([posture, liking]) => ({
      posture,
      score: liking + (EASY[land.on][posture] || 0) + range(-0.22, 0.22),
    }))
    .filter(({ posture }) => power >= EFFORT[posture] && posture !== g.posture)
    .sort((p, q) => q.score - p.score)
  // The wounded side stays on top while turning over.
  const good = -(a.hurt.legL ? -1 : a.hurt.legR ? 1 : a.hurt.armL ? -1 : a.hurt.armR ? 1 : a.lean) || 1
  const downs = land.on === 'side' ? [land.down, -land.down] : [good, -good]
  const ways = options.flatMap(({ posture, score }) =>
    downs.map((down, k) => ({ path: route(a, g, land, posture, down), score: score - 0.12 * k })),
  )
  // With something to point at, better not to end up with the back to it.
  if (a.threat) {
    for (const way of ways) way.score -= (0.42 * Math.abs(bearing(a.threat, way.path.at(-1)))) / PI
    ways.sort((p, q) => q.score - p.score)
  }
  return (
    ways.find(({ path }) => {
      // Moving again only to take aim has to be worth it.
      const last = path.at(-1)
      if (g.key && a.hold && Math.abs(bearing(a.hold.mark, last)) > REACH[last.posture]) return false
      return path.every((k) => fits(a, g, k))
    })?.path || null
  )
}
// How far to the side a place is from where each posture faces, and how far
// the arm still goes.
const FACING = { kneel: 0, fours: 0, sit: 0, back: 0, prone: PI }
const REACH = { kneel: 0.75, fours: 0, sit: 0.8, back: 0.85, side: 0.75, prone: 0.6 }
const SPIN = { kneel: 0.95, fours: 0, sit: 0.85, back: 0.5, side: 0.42, prone: 0.46 }
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x))
function bearing(at, key) {
  const { posture, down, yaw, x, z } = key
  return wrap(Math.atan2(at.x - x, at.z - z) - yaw - (FACING[posture] ?? down * 0.85))
}
export const off = (a, g) => bearing(a.hold.mark, g.key)
export const farthest = (posture) => REACH[posture]
// Every turn passes over one side, so it can't take the short way through the
// floor or spin about the wrong axis.
function route(a, g, land, posture, down) {
  const hips = a.parts[3].g.position
  const key = (posture, yaw, dx = 0, dz = 0) => {
    const k = { posture, down, yaw, x: hips.x, z: hips.z, spot: wounded(a), taste: taste() }
    k.x += dx * Math.cos(land.yaw) + dz * Math.sin(land.yaw)
    k.z += -dx * Math.sin(land.yaw) + dz * Math.cos(land.yaw)
    return k
  }
  const { yaw, on } = land
  if (on === 'up') return [key(posture, yaw)]
  const path = []
  if (posture === 'kneel') {
    if (on === 'prone') return [key('fours', yaw + PI, 0, 0.12), key('kneel', yaw + PI, 0, 0.14)]
    if (on === 'back') path.push(key('side', yaw))
    path.push(key('kneel', yaw + (down * PI) / 2, down * 0.1, 0))
    return path
  }
  const far =
    (on === 'prone' && posture !== 'prone' && posture !== 'side') ||
    (on === 'back' && posture === 'prone')
  const way = on === 'prone' ? -down : down
  if (far) path.push(key('side', yaw, way * 0.1, 0))
  path.push(key(posture, yaw, on === posture ? 0 : way * (far ? 0.17 : 0.07), 0))
  return path
}
// How this person does it this time.
const taste = () => ({
  a: range(-1, 1),
  b: range(-1, 1),
  c: range(-1, 1),
  late: range(0, 0.16),
  phase: range(0, 6.28),
})
function fits(a, g, key) {
  return g.room(a, build(a, g, key, 0, null).pos)
}

// Where a hand goes to press on the wound: out from the bone, turned toward
// the shoulder it comes from.
export const woundAt = (a, pos, turn, from) => woundOn(a, pos, turn, from).at
function woundOn(a, pos, turn, from) {
  const { i, at } = a.sore,
    part = a.parts[i],
    q = drawn(a, i, turn[i])
  const out = v(at.x, 0, at.z)
  if (out.lengthSq() < 1e-6) out.z = 0.01
  out.normalize().applyQuaternion(q)
  const middle = v(0, clamp(at.y, -part.h * 0.46, part.h * 0.46), 0)
    .applyQuaternion(q)
    .add(pos[i])
  const axis = v(0, 1, 0).applyQuaternion(q)
  const toward = from.clone().sub(middle)
  toward.addScaledVector(axis, -toward.dot(axis)).normalize()
  out
    .multiplyScalar(i < 4 ? 1.1 : 0.6)
    .addScaledVector(toward, i < 4 ? 0.35 : 0.8)
    .normalize()
  const local = out.clone().applyQuaternion(inverse(q))
  const thick = i === 0 ? 0.118 : 0.5 * (Math.abs(local.x) * part.w + Math.abs(local.z) * part.d)
  return { at: middle.addScaledVector(out, thick + (i === 0 ? 0.02 : 0.036)), out }
}

// Something resting on the floor stays there. When the body has moved too far
// away it is lifted and put down again.
function rest(g, name, wanted, dt, far = 0.1) {
  const all = (g.plants ??= {})
  const p = (all[name] ??= { at: wanted.clone(), from: null, t: 1 })
  if (
    p.t >= 1 &&
    p.at.distanceTo(wanted) > far &&
    !Object.values(all).some((o) => o !== p && o.t < 0.6)
  ) {
    p.from = p.at.clone()
    p.t = 0
  }
  if (p.t < 1) {
    p.t = Math.min(1, p.t + dt / 0.34)
    p.at.lerpVectors(p.from, wanted, ease(p.t))
    p.at.y += 0.055 * Math.sin(PI * p.t)
  }
  return p.at.clone()
}

const SPINE = {
  // Hips, belly, chest and head: how far each is raised from the floor.
  back: [0.05, 0.24, 0.52, 0.86],
  side: [0.02, 0.2, 0.46, 0.62],
  prone: [0, 0.12, 0.33, 0.56],
  sit: [1.02, 1.32, 1.58, 1.52],
}
// `g` is null while a place is only being tried out.
function build(a, g, key, t, live) {
  const { pivot, arm: rod } = skeleton(a)
  const { posture, down, spot, taste: own, x, z } = key
  const spin = about(0, 1, 0, key.yaw)
  const dir = (x, y, z) => v(x, y, z).applyQuaternion(spin)
  const place = (x, y, z) => dir(x, y, z).add(v(key.x, 0, key.z))
  const turn = [],
    weak = 1 - strength(a)
  const { breath, wince, sway, look, nod } = live || { breath: 0, wince: 0, sway: 0, look: 0, nod: 0 }
  const kneeling = posture === 'kneel' || posture === 'fours'
  const bad = a.hurt.legL && !a.hurt.legR ? -1 : a.hurt.legR && !a.hurt.legL ? 1 : own.a < 0 ? -1 : 1
  // Whoever takes aim straightens up as much as it lets them.
  const upright = 1 - 0.7 * ease(a.hold?.look || 0)
  const curled = spot === 'belly' ? upright : 0
  // Grows until the hand gets to the wound.
  const lean = key.lean || 0
  if (kneeling) {
    const low = posture === 'fours' ? 1 : spot === 'head' ? 0.7 * upright : 0
    const bow = [0.08, 0.2, 0.36, 0.3].map(
      (x, k) =>
        x +
        low * [0.62, 0.86, 0.98, 0.5][k] +
        (1 - low) * (curled * [0.2, 0.42, 0.62, 0.7][k] + 0.05 * own.b * k + 0.13 * weak * k) +
        (0.02 * breath + 0.06 * wince) * k,
    )
    CORE.forEach((i, k) => {
      turn[i] = spin
        .clone()
        .multiply(about(0, 1, 0, (0.05 * own.c + sway * 0.05) * k + (i ? 0 : look)))
        .multiply(about(0, 0, 1, bad * -0.05 * k * (1 - low) + 0.02 * sway * k))
        .multiply(about(1, 0, 0, bow[k] + (i ? 0 : nod)))
    })
  } else {
    const rolls = {
      back: [0.1 * own.a, 0.06 * own.a, 0, 0],
      side: [1.38, 1.2, 0.98, 0.62].map((r, k) => -down * (r + 0.1 * own.a * (k > 1 ? 1 : 0.4))),
      prone: [PI, PI, PI, PI].map((r, k) => r + 0.08 * own.a * k),
      sit: [0, 0, 0, 0],
    }[posture]
    // Curling over the wound, or leaning back on one hand.
    const over =
      { foot: 0.3, ankle: 0.27, shin: 0.27, knee: 0.16, thigh: -0.12, chest: 0.24, arm: 0.05 }[spot] ||
      0
    CORE.forEach((i, k) => {
      const raise =
        SPINE[posture][k] +
        (posture === 'prone' ? 0 : lean * k * 0.33) +
        (posture === 'sit' ? over * k * 0.8 + 0.05 * own.b * k - 0.05 * weak * k : 0.03 * own.b * k) +
        (0.018 * breath + (posture === 'prone' ? 0.02 : 0.05) * wince) * k
      turn[i] = spin.clone()
      if (posture === 'sit') turn[i].multiply(about(0, 1, 0, 0.05 * own.c * k + 0.04 * sway * k))
      turn[i]
        .multiply(about(1, 0, 0, raise))
        .multiply(about(0, 0, 1, rolls[k] + 0.025 * sway * k))
        .multiply(about(1, 0, 0, -PI / 2))
      if (posture === 'side') turn[i].multiply(about(1, 0, 0, curled * 0.24 * k))
      if (!i) turn[i].multiply(about(0, 1, 0, look)).multiply(about(1, 0, 0, nod))
    })
  }
  if (a.hold && key.posture !== 'fours') attend(a, key, turn)
  // Hips as low as the body allows, or over the knee on the floor.
  const at = v(
    x,
    posture === 'fours' ? 0.43 : posture === 'kneel' ? 0.512 - 0.05 * weak - 0.02 * wince : 0.05,
    z,
  )
  const pose = { at, turn, swing: g?.kept }
  const pos = trunk(a, pose)

  const joint = (i) => {
    const j = PARENT[i]
    return pivot[i].clone().sub(a.home[j]).applyQuaternion(turn[j]).add(pos[j])
  }
  const pin = (name, wanted, far) => (live ? rest(g, name, wanted, live.dt, far) : wanted)
  // Legs. `flat` keeps the sole on the floor.
  for (const s of [-1, 1]) {
    const n = leg(s),
      hurt =
        s === bad && a.sore?.i >= 4 && a.sore.i % 6 !== 1
          ? true
          : s === bad && !!(a.hurt.legL || a.hurt.legR)
    const mine = s === bad ? own.b : own.c
    let end, pole, flat, bent
    if (kneeling) {
      const both = posture === 'fours' || spot === 'belly' || (spot === 'head' && own.c > 0)
      if (both || s === bad) {
        // Knee on the floor with the shin behind and the toes tucked in.
        end = place(s * (0.155 + 0.02 * mine), 0.165, posture === 'fours' ? -0.36 : -0.29 - 0.02 * mine)
        pole = dir(s * 0.05, -1, 0.85)
        bent = hurt && spot === 'foot' ? 0.72 : 0.5
      } else {
        end = pin('foot' + s, place(s * (0.17 + 0.02 * mine), 0.122, 0.39 + 0.03 * mine))
        pole = dir(s * 0.12, 1, 0.7)
        flat = dir(s * 0.16, 0, 1)
      }
    } else if (posture === 'sit') {
      if (hurt && (spot === 'foot' || spot === 'ankle')) {
        // Drawn in, to reach it with both hands.
        end = place(s * 0.16, 0.16 + 0.012 * wince, 0.37)
        pole = dir(s * 0.85, 1, 0)
        bent = 0.2
      } else if (hurt && spot === 'shin') {
        end = place(s * (0.13 + 0.02 * mine), 0.1, 0.45 + 0.02 * mine - 0.02 * wince)
        pole = dir(s * 0.22, 1, 0)
        bent = 0.25
      } else if (hurt) {
        // Any bend hurts. It stays where it is.
        end = place(s * (0.17 + 0.03 * mine), 0.085, spot === 'knee' ? 0.68 : 0.71)
        pole = dir(s * 0.3, 1, 0)
        bent = 0.32
      } else {
        const near = 0.52 + 0.13 * mine
        end = pin('foot' + s, place(s * 0.21, 0.122, near))
        pole = dir(s * 0.35, 1, 0)
        flat = dir(s * 0.3, 0, 1)
      }
    } else if (posture === 'back') {
      if (!hurt || spot === 'shin') {
        end = pin('foot' + s, place(s * (0.19 + 0.03 * mine), 0.122, 0.46 + 0.07 * mine), 0.2)
        pole = dir(s * 0.16, 1, 0.1)
        flat = dir(s * 0.2, 0, 1)
      } else {
        end = place(s * (0.2 + 0.03 * mine), 0.085, 0.73 - 0.015 * wince)
        pole = dir(s * 0.45, 1, 0)
        bent = 0.35
      }
    } else if (posture === 'side') {
      const under = s === down
      const fold = hurt
        ? { shin: 0.2, foot: 0.24, ankle: 0.22, knee: 0.02, thigh: 0.1, hip: 0.18 }[spot] || 0.1
        : 0.12
      const tuck = curled * 0.2 + fold + 0.03 * wince + 0.4 * lean
      end = under
        ? place(down * (0.12 + 0.1 * tuck + 0.03 * mine), 0.08, 0.69 - tuck * 0.7)
        : // It lies on the other one.
          place(down * (0.2 + 0.3 * tuck), 0.21, 0.6 - 0.8 * tuck + 0.03 * mine)
      pole = under ? dir(down, 0.08, -0.1) : dir(down, 0.22, 0)
      bent = 0.3
    } else {
      end = place(s * (0.19 + 0.03 * mine), 0.09, 0.735)
      pole = dir(s, -0.5, 0)
      bent = 0.42
    }
    limb(a, pose, n, end, pole, (shin) =>
      flat ? about(0, 1, 0, Math.atan2(flat.x, flat.z)) : shin.clone().multiply(about(1, 0, 0, bent)),
    )
  }
  arms(a, pose, key, { joint, dir, place, pin, bad, wince, live })
  return pose
}
// Eyes and shoulders on what the pistol points at, as far as a neck turns.
function attend(a, key, turn) {
  const { look, mark } = a.hold,
    w = ease(look)
  if (!w) return
  if (key.posture === 'kneel' || key.posture === 'sit') {
    // Nobody twists toward what is behind. There is no right side for it.
    const side = bearing(mark, key),
      way = clamp(side, -0.7, 0.7) * w * (1 - ease((Math.abs(side) - 1.5) / 1.2))
    CORE.forEach((i, k) => turn[i].premultiply(about(0, 1, 0, way * [0, 0.25, 0.6, 0.6][k])))
  }
  const face = v(0, 0, 1).applyQuaternion(turn[0]),
    want = mark.clone().sub(a.parts[0].g.position).normalize()
  const q = new T.Quaternion().setFromUnitVectors(face, want)
  const angle = 2 * Math.acos(clamp(Math.abs(q.w), 0, 1))
  if (angle < 1e-3) return
  const share = Math.min(1, 0.85 / angle) * (1 - ease((angle - 1.6) / 1.2))
  turn[0].premultiply(new T.Quaternion().slerp(q, w * share))
}
// The trunk alone, resting on its lowest part.
function trunk(a, pose, deep = 0) {
  const { arm: rod, link } = skeleton(a)
  const pos = (pose.pos = [])
  pos[3] = pose.at
  for (const i of [2, 1, 0])
    pos[i] = link[i]
      .clone()
      .applyQuaternion(pose.turn[PARENT[i]])
      .add(pos[PARENT[i]])
      .add(rod[i].clone().applyQuaternion(pose.turn[i]))
  let rise = 0
  for (const i of CORE)
    rise = Math.max(rise, radius(a.parts[i], drawn(a, i, pose.turn[i])) - pos[i].y - deep)
  for (const i of CORE) pos[i].y += rise
  return pos
}

// One hand for the wound, or both when nothing else has to carry the weight.
function arms(a, pose, key, { joint, dir, place, pin, bad, wince, live }) {
  const { pivot } = skeleton(a)
  const { posture, down, spot, taste: own } = key,
    { turn, pos } = pose
  // Once in place, the hands go where the legs really are.
  const settled = live && a.ground?.key === key && !a.ground.moving
  const real = (i) =>
    settled && i > 3 && isLeg(i - ((i - 4) % 3))
      ? [a.parts[i].g.position, turnOf(a, i)]
      : [pos[i], turn[i]]
  const knee = (s) => {
    const n = leg(s),
      [p, q] = real(n)
    return pivot[n + 1].clone().sub(a.home[n]).applyQuaternion(q).add(p)
  }
  const hit = a.sore ? a.sore.i : -1
  const mine = hit >= 4 ? (hit < 10 ? -1 : 1) : a.sore?.at.x >= 0 ? 1 : -1
  const lame = { '-1': a.hurt.armL, 1: a.hurt.armR }
  const onArm = a.sore?.spot === 'arm'
  const gun = posture === 'fours' ? 0 : a.hold?.side || 0
  let main = onArm ? -mine : mine
  if (gun) main = lame[-gun] ? 0 : -gun
  else if (lame[main] && !lame[-main]) main = -main
  // On one side the lower arm is the prop.
  if (posture === 'side') main = gun === -down ? 0 : -down
  // On the back the other elbow has to help, unless the wound is close by.
  if (gun && posture === 'back' && hit > 3) main = 0
  const reachable = spot !== 'spine' && !(posture === 'kneel' && (spot === 'foot' || spot === 'ankle'))
  const both =
    posture === 'sit' &&
    ['foot', 'ankle', 'shin', 'knee'].includes(spot) &&
    !gun &&
    !lame[-main] &&
    own.c > -0.55
  const plea = pleading(a, main, posture === 'side' ? -down : 0, lame)
  let held = null
  // A wounded arm first, so that the other hand knows where to find it. The
  // one with the pistol before the one that helps.
  for (const s of onArm ? [mine, -mine] : gun ? [gun, -gun] : [-1, 1]) {
    const n = arm(s),
      from = joint(n)
    const first = pivot[n + 1].clone().sub(pivot[n]),
      second = a.home[n + 2].clone().sub(pivot[n + 1])
    const hold =
      reachable &&
      a.sore &&
      !(onArm && s === mine) &&
      posture !== 'prone' &&
      posture !== 'fours' &&
      (s === main || both)
    let end,
      pole = dir(s * 0.8, -0.35, -0.5),
      lay = null
    if (hold) {
      const [p, q] = real(a.sore.i)
      // Each hand holds a leg from its own side, so that no arm has to cross.
      const eye =
        posture === 'sit' && ['foot', 'ankle', 'shin'].includes(spot)
          ? from.clone().add(dir(s * 0.6, 0, 0.35))
          : from
      const wound = woundOn(a, { [a.sore.i]: p }, { [a.sore.i]: q }, eye)
      end = wound.at
      lay = wound.out.negate()
      if (both && s !== main) {
        // The other hand a little further along.
        const along = v(0, 1, 0).applyQuaternion(q)
        end.addScaledVector(along, 0.085).addScaledVector(dir(s, 0, 0), 0.03)
      }
      end.y += 0.006 * wince
      if (spot === 'head') pole = dir(s, 0.1, 0.5)
      if (posture === 'side') pole = dir(-0.2 * down, 1, -0.4)
      // On the back the elbow stays beside the ribs, not in front of the face.
      if (posture === 'back' && hit < 4 && spot !== 'head') pole = dir(s * 0.2, -0.35, 1)
      const short = end.distanceTo(from) - 0.58
      if (live && s === main)
        key.lean = clamp((key.lean || 0) + clamp(short * 4, -0.1, 0.5) * live.dt, 0, 0.75)
    } else if (posture === 'kneel') {
      if (lame[s]) {
        // Held against the body.
        end = from.clone().add(dir(-s * 0.13, -0.36, 0.2))
      } else if (spot === 'head' || (spot === 'belly' && own.b > 0.2)) {
        end = pin('hand' + s, place(s * 0.2, 0.045, 0.44))
        lay = DOWN
      } else if (s !== bad || hit < 4) {
        // Resting on the raised knee.
        end = knee(-bad)
          .add(v(0, 0.085, 0))
          .add(dir(0, 0, -0.03))
        lay = DOWN
      } else {
        // On the front of the thigh that is down.
        end = joint(leg(bad)).add(dir(s * 0.05, -0.17, 0.15))
        lay = dir(0, -0.2, -1).normalize()
      }
    } else if (posture === 'fours') {
      end = pin('hand' + s, place(s * 0.22, 0.045, 0.46))
      lay = DOWN
    } else if (posture === 'sit') {
      const back = spot === 'thigh' || spot === 'hip' || own.b < 0.3
      if (lame[s]) end = place(s * 0.16, 0.24, 0.1)
      else if (back) {
        end = pin('hand' + s, place(s * (0.36 + 0.04 * own.a), 0.045, -0.2 + 0.05 * own.c))
        pole = dir(s * 0.7, 0.2, -1)
        lay = DOWN
      } else {
        end = knee(s)
          .add(v(0, 0.09, 0))
          .add(dir(0, 0, -0.05))
        lay = DOWN
      }
    } else {
      // On the elbow, with the forearm on the floor.
      const out = {
        back: [s * 0.62, -0.5],
        side: [down * 0.5, -0.32],
        prone: [s * 0.3, -0.62],
      }[posture]
      const along = {
        back: [s * 0.12, 1],
        side: [down, 0.42 + 0.2 * own.b],
        prone: [-s * 0.18, -1],
      }[posture]
      if (posture === 'side' && s !== down) {
        end = place(down * 0.3, 0.045, -0.1)
        pole = dir(-down * 0.2, 1, -0.4)
        lay = DOWN
      } else {
        const l1 = Math.hypot(first.x, first.y, first.z),
          l2 = Math.hypot(second.y, second.z)
        const drop = from.y - 0.066
        const away = Math.sqrt(Math.max(0.0004, l1 * l1 - drop * drop))
        const o = dir(out[0], 0, out[1]).normalize(),
          f = dir(along[0], 0, along[1]).normalize()
        const elbow = from
          .clone()
          .addScaledVector(o, away)
          .setY(Math.max(0.066, from.y - l1))
        const wanted = elbow.clone().addScaledVector(f, l2).setY(0.062)
        end = pin('hand' + s, wanted, posture === 'back' ? 0.13 : 0.15)
        pole = elbow.sub(from.clone().add(end).multiplyScalar(0.5))
      }
    }
    if (s === gun) {
      const low = posture === 'prone' || (posture === 'side' && s === down)
      if (live) unpin(a, s)
      ;({ end, pole } = armed(a, pose, { from, first, second, dir, s, end, pole, low, down, posture }))
      held = end
      lay = null
    } else if (held && !hold && !lame[s] && (posture === 'kneel' || posture === 'prone')) {
      // Both hands on it when the other one has nothing better to do.
      const w = ease(a.hold.aim)
      if (w > 0.3) lay = null
      end = end.clone().lerp(held.clone().add(dir(s * 0.05, -0.02, 0)), w)
      pole = pole.clone().lerp(dir(s * 0.6, -1, 0), w)
      if (w && live) unpin(a, s)
    } else if (s === plea.side) {
      end = end
        .clone()
        .lerp(from.clone().add(dir(s * 0.17, 0.36, posture === 'side' ? 0 : 0.2)), plea.w)
      pole = pole.clone().lerp(dir(s, -0.5, 0), plea.w)
      if (plea.w && live) unpin(a, s)
      if (plea.w > 0.3) lay = null
    }
    limb(a, pose, n, end, pole, null, lay)
  }
}
// A hand in the air has no place on the floor to keep.
function unpin(a, s) {
  const { plants } = a.ground
  if (plants) delete plants['hand' + s]
}
// Whoever gives up shows an empty hand, the one that isn't on the wound.
function pleading(a, main, top, lame) {
  const { mercy } = a
  if (!mercy) return { side: 0, w: 0 }
  const side = top || (main ? -main : -1)
  return {
    side: lame[side] ? -side : side,
    w: ease(mercy.t / 0.7) * (1 - ease((mercy.t - mercy.long) / 1.4)),
  }
}
// What a hand with a pistol keeps track of.
export const grip = (a, draw = 0) => ({
  side: a.weapon.side || -1,
  // From the belt to the hand, and from there to the eye.
  draw,
  aim: 0,
  over: 0,
  level: 0,
  look: 0,
  mark: v(),
  turn: new T.Quaternion(),
  kick: 0,
  shake: range(0, 6.28),
  tired: 0,
  resting: false,
  spin: 0,
})
// The hand goes down to the belt, comes up with the pistol and stretches
// toward the mark. Lying on that side, or on the chest, the elbow stays on
// the floor and only the forearm comes up.
const ARM = 0.5
function armed(a, pose, { from, first, second, dir, s, end, pole, low, down, posture }) {
  const h = a.hold,
    { turn, pos } = pose
  const reach = ease(h.draw / 0.42),
    out = ease((h.draw - 0.46) / 0.54),
    aim = ease(h.aim)
  const belt = v(s * 0.2, 0.03, 0.04)
    .applyQuaternion(turn[3])
    .add(pos[3])
  belt.y = Math.max(0.075, belt.y)
  end = end.clone().lerp(belt, reach)
  pole = pole.clone().lerp(dir(s * 0.7, 0.35, posture === 'prone' ? 0.6 : -0.7), reach)
  if (!out) return { end, pole }
  const t = h.shake + (a.ground?.time || 0),
    weak = 1 - strength(a),
    shake = (a.weapon.side > 0 ? 0.026 : 0.009) + 0.012 * weak
  const way = h.mark.clone().sub(from).normalize()
  way.y += 0.12 * h.kick + shake * (Math.sin(7.3 * t) + 0.6 * Math.sin(11.9 * t))
  way
    .addScaledVector(v(way.z, 0, -way.x), shake * (Math.sin(5.9 * t + 1) + 0.5 * Math.sin(13.1 * t)))
    .normalize()
  let near, far, bend
  if (low) {
    const l1 = first.length(),
      l2 = Math.hypot(second.y, second.z)
    const drop = Math.min(l1 - 0.005, Math.max(0, from.y - 0.066))
    const o = posture === 'prone' ? dir(s * 0.22, 0, -0.62) : dir(down * 0.55, 0, 0.1)
    const elbow = from
      .clone()
      .addScaledVector(o.normalize(), Math.sqrt(l1 * l1 - drop * drop))
      .setY(from.y - drop)
    const flat = v(way.x, 0.12, way.z).normalize()
    near = elbow.clone().addScaledVector(flat, l2)
    far = elbow.clone().addScaledVector(v(way.x, Math.max(0.3, way.y), way.z).normalize(), l2)
    bend = elbow.sub(from.clone().add(far).multiplyScalar(0.5))
  } else {
    const flat = v(way.x, 0, way.z).normalize()
    near = from
      .clone()
      .addScaledVector(flat, 0.27)
      .add(dir(-s * 0.05, 0, 0))
    near.y = Math.max(0.12, near.y - 0.13)
    far = from.clone().addScaledVector(way, ARM - 0.035 * h.kick)
    bend = dir(s * 0.7, -1, 0)
  }
  if (h.over) far.y = mix(far.y, Math.max(far.y, pos[0].y), ease(h.over))
  end.lerp(near, out).lerp(far, aim)
  pole.lerp(bend, out)
  return { end, pole }
}
// The pistol follows the hand. Out of the belt it turns to the mark on its
// own, also while the arm rests.
const ALONG = new T.Quaternion().setFromAxisAngle(v(0, 1, 1).normalize(), PI)
export function grasp(a, dt) {
  const h = a.hold,
    prop = a.weapon.g,
    i = h.side < 0 ? 9 : 15,
    hand = a.parts[i].g.position
  prop.visible = h.draw > 0.4
  const fist = turnOf(a, i)
  prop.quaternion.copy(fist).multiply(ALONG)
  const level = ease(Math.max(h.level, h.aim * 1.3))
  if (level) {
    const way = h.mark.clone().sub(hand)
    const t = h.shake + (a.ground?.time || 0),
      shake = a.weapon.side > 0 ? 0.028 : 0.01
    h.turn.setFromEuler(
      new T.Euler(
        Math.atan2(way.y, Math.hypot(way.x, way.z)) + 0.16 * h.kick + shake * Math.sin(7.3 * t),
        Math.atan2(-way.x, -way.z) + shake * Math.sin(5.9 * t + 1),
        0,
        'YXZ',
      ),
    )
    prop.quaternion.slerp(h.turn, level)
  }
  // The wrist takes a moment to get there.
  const own = inverse(fist).multiply(prop.quaternion)
  h.held = h.held ? h.held.rotateTowards(own, 11 * dt) : own
  prop.quaternion.copy(fist).multiply(h.held)
  prop.position.copy(a.weapon.offset).applyQuaternion(prop.quaternion).add(hand)
  // Half of it is thicker than a hand flat on the floor.
  prop.position.y = Math.max(0.045, prop.position.y)
}
// Whether the arm and the barrel can stretch without going into something.
function clear(a, g) {
  const h = a.hold,
    { aim } = h,
    n = arm(h.side)
  h.aim = 1
  const { pos } = build(a, g, g.key, 0, null)
  h.aim = aim
  const hand = pos[n + 2]
  const tip = hand.clone().addScaledVector(h.mark.clone().sub(hand).normalize(), 0.2)
  return g.room(a, [pos[n + 1], hand, tip])
}
// Turns the whole body to where the arm can reach, a push at a time.
function pivot(a, g, dt) {
  const h = a.hold,
    { posture } = g,
    gap = off(a, g),
    far = Math.abs(gap),
    kneeling = posture === 'kneel' || posture === 'sit'
  if (h.wait > 0) h.wait -= dt
  if (far < 0.16) h.turning = 0
  else if (!h.turning && far > REACH[posture] * 0.85) h.turning = Math.sign(gap)
  const push = kneeling ? 1 : Math.max(0, Math.sin(g.time * 5)) * 2
  const goal =
    h.turning && !(h.wait > 0) ? h.turning * SPIN[posture] * push * mix(0.55, 1.1, strength(a)) : 0
  h.spin = mix(h.spin, goal, 1 - Math.exp(-dt * 7))
  if (Math.abs(h.spin) < 0.01) return
  const yaw = g.key.yaw + h.spin * dt
  h.swept = (h.swept ?? 1) + Math.abs(h.spin) * dt
  if (h.swept > 0.12) {
    // Something in the way. Try the other side, or look for another moment.
    if (!fits(a, g, { ...g.key, yaw: yaw + Math.sign(h.spin) * 0.13 })) {
      h.wait = h.turning === Math.sign(gap) ? range(0.3, 0.7) : range(2, 4)
      h.turning *= -1
      h.spin = 0
      h.swept = 1
      return
    }
    h.swept = 0
  }
  g.key.yaw = yaw
}

// Wedged in between things, with no way to turn or to stretch the arm. They
// try another posture, a few times.
function shuffle(a, g, dt) {
  const h = a.hold
  // Whoever is still turning is on the way there.
  const useless = h.room === false || (h.wait > 0 && Math.abs(off(a, g)) > farthest(g.posture))
  if (h.draw < 1 || h.aim > 0) h.idle = 0
  else if (useless) h.idle = (h.idle || 0) + dt
  if (h.idle < 2.2 || h.stuck) return
  h.idle = 0
  const path = choose(a, g)
  h.tries = (h.tries || 0) + 1
  if (h.tries > 3) h.stuck = true
  if (!path) return
  h.room = null
  h.turning = h.spin = 0
  g.path = path
  start(a, g)
}

// Called once someone has come to rest, or went down on a knee in control.
export function plan(a, g, room, direct = null) {
  g.room = room
  g.posture = null
  g.path = null
  g.stay = 0
  const power = strength(a)
  // It takes a moment to understand what happened.
  g.wait = direct ? 0 : mix(1.75, 0.55, power) * range(0.75, 1.3)
  if (direct) {
    const land = landing(a)
    const hips = a.parts[3].g.position
    g.path = [
      {
        posture: direct,
        down: -a.leg || 1,
        yaw: land.yaw,
        x: hips.x,
        z: hips.z,
        spot: wounded(a),
        taste: taste(),
      },
    ]
    start(a, g, 0.42)
  }
}
export function kneelFits(a, room) {
  const land = landing(a),
    hips = a.parts[3].g.position
  const key = {
    posture: 'kneel',
    down: 1,
    yaw: land.yaw,
    x: hips.x,
    z: hips.z,
    spot: wounded(a),
    taste: taste(),
  }
  return fits(a, { room }, key)
}
// The first run of any code is the slowest. Going through every posture once
// while the game loads keeps that out of the first fall.
export function rehearse(a, room) {
  const { sore, hurt } = a
  const calm = { a: 0, b: 0, c: 0, late: 0.1, phase: 0 }
  const live = { dt: 0.01, breath: 0, wince: 0, sway: 0, look: 0, nod: 0 }
  a.hurt = { legL: true }
  a.sore = { i: 5, at: v(0, 0, 0.05), spot: 'shin' }
  for (let n = 0; n < 12; n++)
    for (const posture of ['side', 'sit', 'back', 'prone', 'fours', 'kneel']) {
      const key = { posture, down: n % 2 ? 1 : -1, yaw: n, x: 0, z: 0, spot: 'shin', taste: calm }
      const g = { key, from: snapshot(a), kept: {}, limbs: limbsOf(a), rise: 0 }
      const pose = between(a, g, build(a, g, key, 0, live), n / 12)
      settle(a, g.limbs, pose, 0.01)
      room(a, pose.pos)
    }
  a.sore = sore
  a.hurt = hurt
}
// Turning over takes as long as there is to turn, and longer without strength.
function timeFor(a, g) {
  const { turn } = build(a, null, g.key, 0, null)
  const far = Math.max(g.from.turn[1].angleTo(turn[1]), g.from.turn[3].angleTo(turn[3]))
  return (0.75 + 0.5 * far) * range(0.9, 1.15) * mix(1.55, 0.95, strength(a))
}
function start(a, g, time) {
  g.key = g.path.shift()
  g.from = snapshot(a)
  g.limbs ??= limbsOf(a)
  g.rise = 0
  // A new posture, a new way round.
  for (const limb of g.limbs) limb.rest = limb.tries = 0
  g.plants = {}
  g.loose = null
  g.kept = {}
  g.age = 0
  g.time0 = time ?? timeFor(a, g)
  g.posture = g.key.posture
  g.moving = true
}

// Advances the turn or the posture. False while there is nothing planned.
export function carry(a, g, dt) {
  if (!g.key) {
    if (g.time < g.wait || g.stuck) return false
    g.path = choose(a, g)
    if (!g.path) {
      // No room or no strength. Look again later.
      g.wait = g.time + range(2.5, 4.5)
      g.stuck = strength(a) < EFFORT.prone
      return false
    }
    start(a, g)
  }
  g.age += dt
  g.stay += dt
  const w = clamp(g.age / g.time0, 0, 1)
  if (w >= 1 && g.moving) {
    if (g.path.length) start(a, g)
    else {
      g.moving = false
      g.stay = 0
      // A bad thigh doesn't hold anyone up for long.
      g.change = g.posture === 'kneel' && g.key.spot === 'thigh' ? range(1.2, 2.6) : range(5, 11)
      g.drag = null
      g.pull = range(1.2, 3)
    }
  }
  if (!g.moving) wander(a, g, dt)
  if (a.hold && !g.moving) {
    pivot(a, g, dt)
    a.hold.check = (a.hold.check || 0) - dt
    if (a.hold.draw === 1 && a.hold.check < 0) {
      a.hold.check = 0.35
      a.hold.room = clear(a, g)
    }
    shuffle(a, g, dt)
  }
  if (a.mercy) a.mercy.t += dt
  const live = gestures(a, g, dt)
  const pose = build(a, g, g.key, g.age, live)
  const under = Math.max(...g.limbs.map((limb) => limb.under))
  g.rise = clamp(g.rise + (under > 0.006 ? Math.min(0.28 * dt, under) : -0.12 * dt), 0, 0.12)
  if (g.moving) {
    const w = clamp(g.age / g.time0, 0, 1)
    const now = between(a, g, pose, w)
    if (!g.loose) {
      spread(a, g.limbs, now)
      g.loose = now.pos.map((p, i) => a.parts[i].g.position.clone().sub(p))
    }
    raise(now, g.rise)
    settle(a, g.limbs, now, dt, { ...burden(a), low: now.low })
    drift(a, g, now, w)
    apply(a, now, dt)
  } else {
    raise(pose, g.rise)
    settle(a, g.limbs, pose, dt, burden(a))
    apply(a, pose, dt)
  }
  return true
}
// Whoever lies on an arm lifts a little to get it out.
const raise = ({ pos }, by) => CORE.forEach((i) => (pos[i].y += by))
// What moves first when two limbs meet: an arm before a leg, and a wounded leg
// last. A hand rests on things, so it may press a little.
function burden(a) {
  const heavy = {}
  if (a.hurt.legL) heavy[4] = 0.22
  if (a.hurt.legR) heavy[10] = 0.22
  if (a.hold?.aim) heavy[arm(a.hold.side)] = 0.6
  const hand = (i) => i === 9 || i === 15
  return {
    heavy,
    touch: (i, j) => (hand(i) && hand(j) ? (a.hold ? 0.06 : 0.02) : hand(i) || hand(j) ? 0.012 : 0.003),
  }
}
function drift(a, g, pose, w) {
  const left = 1 - ease(w * 1.6)
  if (left) g.loose.forEach((p, i) => pose.pos[i].addScaledVector(p, left))
}
// Halfway through a turn the arms are at the chest and the knees are bent, so
// that nothing is dragged along or left in the air. Turns from the trunk down.
function tucked(a, n, top) {
  const s = n < 10 ? -1 : 1,
    { straight } = skeleton(a)
  return isLeg(n)
    ? [
        about(1, 0, 0, -0.85).multiply(about(0, 0, 1, s * 0.12)),
        about(1, 0, 0, straight[n] + 1.3),
        about(1, 0, 0, 0.3),
      ]
    : // The upper arm of the two stays on top, clear of the legs that fold.
      [
        about(1, 0, 0, top ? -0.35 : -0.6)
          .multiply(about(0, 0, 1, s * (top ? 0.8 : 0.22)))
          .multiply(about(0, 1, 0, s * (top ? -0.3 : -0.55))),
        about(1, 0, 0, straight[n] - (top ? 1.5 : 1.9)),
        new T.Quaternion(),
      ]
}
// The shoulders lead, the hips follow and the legs come last. The trunk turns
// joint by joint, and the limbs go with it.
function between(a, g, goal, w) {
  const { from } = g,
    { late } = g.key.taste,
    turn = []
  const spine = goal.pos[1].clone().sub(goal.pos[3]).normalize()
  const all = goal.turn[3].clone().multiply(inverse(from.turn[3]))
  const spun = 2 * Math.sign(all.w || 1) * (all.x * spine.x + all.y * spine.y + all.z * spine.z)
  const ahead = 0.34 * clamp(spun, -1, 1) * Math.sin(PI * w) * (1 - w)
  turn[3] = from.turn[3].clone().slerp(goal.turn[3], ease(w))
  for (const i of [2, 1, 0]) {
    const j = PARENT[i]
    const own = ownTurn(from.turn, i)
    own.slerp(ownTurn(goal.turn, i), ease(w * (1.35 - 0.35 * w)))
    turn[i] = turn[j].clone().multiply(own)
    turn[i].premultiply(new T.Quaternion().setFromAxisAngle(spine, ahead))
  }
  const pose = { at: from.at.clone().lerp(goal.at, ease(w)), turn }
  trunk(a, pose, from.deep * (1 - ease(w * 2)))
  const upright = from.upright && ['kneel', 'sit'].includes(g.key.posture)
  const roll = clamp(from.turn[3].angleTo(goal.turn[3]) / 1.3, 0, 1)
  // On the face there is only floor in front of the hips.
  const free = clamp(0.65 + 1.3 * v(0, 0, 1).applyQuaternion(turn[3]).y, 0.1, 1)
  if (upright) goal.ends = endsOf(a, goal)
  else {
    // The feet drag over the floor instead of swinging through the air.
    pose.low = {}
    const down = ease(w * 1.5)
    for (const n of [4, 10])
      pose.low[n] = mix(from.pos[n + 2].y, goal.pos[n + 2].y, down) + 0.09 * Math.sin(PI * w)
  }
  for (const n of LIMBS) {
    const knee = isLeg(n),
      lag = knee ? late : n === 7 ? late * 0.5 : 0,
      k = ease((w - lag) / (1 - lag))
    if (upright) step(a, g, pose, goal, n, k)
    const middle = tucked(a, n, g.key.posture === 'side' && n === arm(-g.key.down))
    for (let i = upright ? 2 : 0; i < 3; i++) {
      const p = ownTurn(from.turn, n + i),
        q = ownTurn(goal.turn, n + i)
      const far = clamp((p.angleTo(q) - 0.6) / 1.4, 0, 1)
      const by =
        i === 2 ? 0 : knee ? 0.75 * free * Math.max(roll, 0.7 * far) : 0.85 * Math.max(roll, far)
      const mid = p.clone().slerp(q, 0.5).slerp(middle[i], by)
      const own = p.slerp(mid, k).slerp(mid.slerp(q, k), k)
      turn[n + i] = turn[PARENT[n + i]].clone().multiply(own)
    }
  }
  return pose
}
// Upright, hands and feet travel over the floor to their new place instead.
function step(a, g, pose, goal, n, k) {
  const { link, bone } = skeleton(a)
  const start = g.from.ends[n],
    last = goal.ends[n],
    knee = isLeg(n)
  const from = link[n].clone().applyQuaternion(pose.turn[PARENT[n]]).add(pose.pos[PARENT[n]])
  const end = start.end.clone().lerp(last.end, k)
  end.y += Math.min(0.09, 0.22 * start.end.distanceTo(last.end)) * Math.sin(PI * k)
  const back = v(0, 0, knee ? 1 : -1)
  const pole = back.clone().applyQuaternion(g.from.turn[n]).lerp(back.applyQuaternion(goal.turn[n]), k)
  ;[pose.turn[n], pose.turn[n + 1]] = solve(from, end, pole, ...bone[n], knee)
}
// Strength comes and goes. Some manage to sit up later, others sink back.
function wander(a, g, dt) {
  const power = strength(a)
  if (g.drag) {
    drag(a, g, dt)
    return
  }
  const lying = ['side', 'back', 'prone'].includes(g.posture)
  if (a.hold) g.pull = null
  if (lying && g.pull != null && g.stay > g.pull) {
    g.pull = null
    // Away from here, headfirst. The weaker, the shorter.
    const far = range(0.35, 1.35) * clamp(power * 1.5, 0.35, 1)
    if (g.key.taste.c > -0.35) {
      const go = v(-Math.sin(g.key.yaw), 0, -Math.cos(g.key.yaw))
      for (const k of [1, 0.5]) {
        const end = { ...g.key, x: g.key.x + go.x * far * k, z: g.key.z + go.z * far * k }
        const half = { ...g.key, x: g.key.x + go.x * far * k * 0.5, z: g.key.z + go.z * far * k * 0.5 }
        if (fits(a, g, end) && fits(a, g, half)) {
          g.drag = { go, left: far * k, t: 0, beat: mix(1.5, 0.95, power) * range(0.9, 1.1) }
          break
        }
      }
    }
    return
  }
  if (g.stay < g.change) return
  g.stay = 0
  g.change = range(7, 14)
  const next =
    lying && power > 0.55 && !a.hurt.back && !['hip', 'legs', 'spine'].includes(g.key.spot)
      ? 'sit'
      : g.posture === 'kneel' && (power < 0.55 || g.key.taste.a > 0.1 || g.key.spot === 'thigh')
        ? 'sit'
        : g.posture === 'sit' && power < 0.5
          ? 'side'
          : null
  if (!next) return
  const land = landing(a)
  // Upright, the frame of someone who sits looks the same way.
  const key = { ...g.key, posture: next, taste: taste(), down: a.hurt.legL ? 1 : -1 }
  if (g.posture === 'kneel') {
    key.x -= Math.sin(land.yaw) * 0.16
    key.z -= Math.cos(land.yaw) * 0.16
  }
  if (!fits(a, g, key)) return
  g.path = [key]
  start(a, g)
}
function drag(a, g, dt) {
  const d = g.drag
  d.t += dt / d.beat
  // One pull at a time, with a pause to breathe.
  const pull = Math.max(0, Math.sin(d.t * PI * 2)) * (0.36 / d.beat)
  const step = Math.min(d.left, pull * dt)
  g.key.x += d.go.x * step
  g.key.z += d.go.z * step
  d.left -= step
  d.effort = Math.max(0, Math.sin(d.t * PI * 2))
  if (d.left < 0.004) g.drag = null
}
// Breathing, pain that comes in waves, and a glance around now and then.
function gestures(a, g, dt) {
  const t = g.time,
    { phase } = g.key.taste,
    tired = 1 - strength(a)
  g.pain ??= { next: range(0.6, 2), t: 9, size: 1 }
  g.pain.t += dt
  g.pain.next -= dt
  if (g.pain.next < 0) Object.assign(g.pain, { next: range(1.6, 5.5), t: 0, size: range(0.5, 1.15) })
  const p = g.pain.t
  const wince = g.pain.size * ease(p / 0.22) * (1 - ease((p - 0.3) / 1.1))
  g.gaze ??= { look: 0, nod: 0, to: 0, dip: 0, next: 0 }
  const z = g.gaze
  z.next -= dt
  if (z.next < 0) {
    z.next = range(1.1, 3.6)
    z.to = range(-0.5, 0.5)
    z.dip = range(-0.1, 0.2) + 0.12 * tired
  }
  // The strain of a pull eases off, also when the last one ends early.
  g.strain = mix(g.strain || 0, g.drag?.effort || 0, 1 - Math.exp(-dt * 8))
  const k = 1 - Math.exp(-dt * 3.2)
  z.look = mix(z.look, z.to * (1 - 0.7 * wince), k)
  z.nod = mix(z.nod, z.dip + 0.16 * wince, k)
  return {
    dt,
    breath: Math.sin(t * (2.6 + 1.1 * tired) + phase) + 0.25 * Math.sin(t * 5.3),
    wince: wince + 0.4 * g.strain,
    sway: Math.sin(0.83 * t + phase) + 0.5 * Math.sin(1.37 * t + 2 * phase),
    look: z.look,
    nod: z.nod,
  }
}
// Moves the drawn parts and the colliders together.
function apply(a, pose, dt) {
  const { pos } = pose
  a.parts.forEach((part, i) => {
    const { g, body } = part,
      old = g.position.clone(),
      prev = g.quaternion.clone()
    g.position.copy(pos[i])
    g.quaternion.copy(drawn(a, i, pose.turn[i])).normalize()
    body.position.copy(g.position)
    body.quaternion.copy(g.quaternion)
    body.aabbNeedsUpdate = true
    part.momentum
      .copy(g.position)
      .sub(old)
      .multiplyScalar(1 / dt)
      .clampLength(0, 1.8)
    const turn = prev.invert().premultiply(g.quaternion)
    part.spin
      .set(turn.x, turn.y, turn.z)
      .multiplyScalar((2 * Math.sign(turn.w)) / dt)
      .clampLength(0, 4)
  })
}
