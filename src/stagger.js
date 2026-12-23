// What a shot does to a standing character. `read` measures where the line
// of fire crossed the body and `foresee` turns that into causes: a push, a
// twist, how long the strength lasts and which muscles go first. There is no
// script for the steps. They come from keeping the centre of mass over the
// feet, so some characters take none and others fail to catch themselves.
import { v, clamp, mix } from './engine.js'
import { range } from './balance.js'
import { here } from './place.js'
import { headSpan } from './headVolume.js'

// Height of the hips. With gravity it sets how fast a body tips over.
const HIPS = 0.92
const SOLE = 0.121
const ease = (x) => {
  x = clamp(x, 0, 1)
  return x * x * (3 - 2 * x)
}
const flat = (x = 0, z = 0) => ({ x, z })
const gap = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)

// Each reset gives the characters another constitution and stance.
export const temper = () => ({
  grit: range(0, 1),
  stiff: range(0, 1),
  stance: range(-1, 1),
  lead: Math.random() < 0.5 ? -1 : 1,
})

// The entry point and the closest pass to the middle of the segment, in its
// own frame. `edge` is 0 through the centre and 1 at the outline.
export function read(o, hit, direction) {
  const inv = o.g.quaternion.clone().invert()
  const at = hit.point.clone().sub(o.g.position).applyQuaternion(inv),
    way = direction.clone().normalize().applyQuaternion(inv)
  const pass = at.clone().addScaledVector(way, -at.dot(way))
  const x = pass.x / (o.w * 0.5),
    y = pass.y / (o.h * 0.5),
    z = pass.z / (o.d * 0.5)
  const volume = o.rigIndex === 0 && o.uniform?.headVolume
  return {
    at,
    way,
    x,
    y,
    z,
    edge: Math.hypot(x, y, z),
    span: volume ? headSpan(volume, at, way) : null,
  }
}
// The head has a shaped volume. Other segments and the invisible player
// stand-in keep the original centre-distance test.
const HEAD_CONTACT = 0.08
export const direct = (shot) => (shot.span == null ? shot.edge < 0.8 : shot.span >= HEAD_CONTACT)
export const decisive = (o, shot, gun, central) =>
  o.rigIndex === 0 && direct(shot) && (gun.pellets === 1 || central)

const every = (n) => ({ neck: n, trunk: n, armL: n, armR: n, legL: n, legR: n })
export function foresee(a, o, shot, direction, factor, lethal) {
  const i = o.rigIndex,
    { grit, stiff, stance } = a.temper
  const r = direction.clone().applyQuaternion(a.inv)
  const across = Math.abs(shot.way.x),
    behind = shot.way.z > 0.4
  const lateral = shot.x * (1 - across) + (shot.at.x / (o.w * 0.5)) * across
  const side = Math.sign(lateral) || a.temper.lead
  // Hit from the side it goes along with the shot, otherwise toward the wound.
  const toward = across > 0.5 ? Math.sign(r.x) : side
  // The direction of entry and the distance from the centre are independent.
  const off = clamp(Math.hypot(shot.x, shot.z), 0, 1.1)
  // Signed twist about the spine: a shot on one side carries it backwards.
  const lever = clamp((shot.at.z * r.x - shot.at.x * r.z) / (o.w * 0.5), -1, 1)
  const wobble = () => range(0.86, 1.16)
  const p = {
    side,
    lethal,
    // Recoil above the waist is independent of the legs giving way.
    upperKick: lethal && i < 2 ? (i === 0 ? 2.5 : 4.8) * mix(0.84, 1.12, stiff) : 0,
    hold: 0,
    depth: 0.25,
    kick: 0.3,
    shove: 0,
    drift: flat(r.x * 0.2, r.z * 0.2),
    trunk: { x: 0, y: 0, z: 0 },
    head: { x: 0, y: 0, z: 0 },
    bow: 0,
    turned: 0,
    sag: 1,
    guard: 1,
    loose: 0.2,
    wander: 0,
    weak: 0,
    punch: 1,
    curl: 0,
    kneel: 0,
    roll: Math.sign(stance) || side,
    brace: 0.4,
    tone: { ...every(0.35), neck: 0.12 },
    fade: 0.5,
  }
  if (i === 0) {
    const q = clamp((off - 0.3) / 0.42, 0, 1)
    p.trunk = { x: r.z * 1.7, y: lever * 3.2, z: -r.x * 1.9 }
    p.head = { x: r.z * mix(7.5, 3.4, q), y: lever * 10.5, z: -r.x * 6 - side * q * 2.2 }
    if (!lethal) {
      // Dazed. The feet have to sort it out while the head clears.
      p.hold = mix(1.05, 2.1, 1 - grit) * wobble()
      p.depth = mix(0.42, 0.68, 1 - grit)
      p.kick = 0.2
      p.shove = toward * range(0.05, 0.2)
      p.drift = flat(toward * 0.3, r.z * 0.2)
      p.wander = mix(0.3, 0.8, 1 - grit)
      p.loose = 0.75
      return p
    }
    p.brace = 0
    if (behind) {
      // Nothing reaches out to break this fall.
      p.punch = mix(0.6, 1, stiff) * wobble()
      p.tone = { ...every(0), trunk: 0.45 * stiff, legL: 0.42 * stiff, legR: 0.42 * stiff }
      p.fade = mix(0.16, 0.42, stiff)
      return p
    }
    if (q < 0.24) {
      // High on the forehead the body locks and tips over backwards. Nearer
      // the eyes it goes slack at once and drops where it stands.
      const lock = clamp(0.5 + shot.y * 0.75 + (stiff - 0.5) * 0.75 + range(-0.1, 0.1), 0, 1)
      p.punch = mix(0.22, 1.1, lock) * wobble()
      p.fade = mix(0.09, 0.62, lock)
      p.tone = {
        ...every(mix(0, 0.85, lock * lock)),
        neck: 0.05,
        armL: 0.3 * lock * wobble(),
        armR: 0.3 * lock * wobble(),
      }
      return p
    }
    // Off centre the head whips round and the legs keep going for a while.
    p.hold = mix(mix(0.5, 1.9, q), 0.2, across * across) * mix(0.62, 1.4, grit) * wobble()
    p.kick = mix(0.34, 0.17, q)
    p.shove = toward * range(0.12, 0.34)
    p.drift = flat(toward * mix(0.55, 1.05, stiff), r.z * range(-0.25, 0.4))
    p.turned = Math.sign(lever || side) * range(0.2, 0.55)
    p.wander = range(0.5, 1.3)
    p.loose = 0.9
    p.guard = 0.55 * grit
    p.sag = range(0.45, 0.85)
    p.kneel = clamp(range(-0.6, 0.9), 0, 1)
    p.tone = { ...every(0.24), neck: 0.02, armL: 0.08, armR: 0.08 }
    p.fade = range(0.2, 0.45)
    return p
  }
  if (i === 1 || (i > 6 && i < 10) || i > 12) {
    const arm = i > 6
    const q = arm ? 1 : clamp((off - 0.32) / 0.4, 0, 1)
    const out = arm ? (i < 10 ? -1 : 1) : side
    const twist = arm ? clamp(-r.z * out + r.x * 0.4, -1, 1) : lever
    p.side = out
    // Through the middle the body locks and drains. On a shoulder it turns.
    p.hold = lethal ? mix(mix(0.85, 1.8, grit), mix(0.5, 1.25, grit), q) * wobble() : mix(0.62, 0.8, q)
    // Feet are apart sideways, so it takes more to move the character there.
    p.kick = lethal ? mix(0.24, 0.32, q) : 0.37 + 0.48 * across
    // On a frontal hit the wounded shoulder can drop. From the side
    // that same bias would pull the torso back towards the entry point.
    // The arm can be turned across the body while aiming, so its local
    // angle can't tell us which side of the chest the shot came from.
    const lateralHit = arm ? 0 : across
    const lean = out * q * (1 - lateralHit)
    p.trunk = { x: r.z * mix(1.9, 1.1, q), y: twist * mix(1.6, 5.4, q), z: -r.x * 1.5 - lean * 0.7 }
    p.head = { x: -r.z * 2.4, y: -twist * 2.6 * q, z: 0 }
    p.turned = twist * q * range(0.12, 0.3)
    // Locked in place, it goes down over whatever gives first. Knees that fold
    // take the trunk forward and legs that stay stiff tip it over backwards.
    const fold = clamp(range(-0.45, 1.25) + (0.5 - stiff) * 0.5, 0, 1) * (1 - 0.6 * q)
    p.kneel = lethal ? fold : 0
    if (lethal) p.kick *= 1 - 0.7 * fold
    p.drift = flat(
      lean * 0.42 + r.x * mix(0.25, 0.65, lateralHit) + stance * mix(0.3, 0.12, q),
      mix(r.z * 0.22 + 0.75 * fold, r.z * 0.22, q),
    )
    p.depth = mix(0.2, 0.26, q)
    p.bow = behind ? -0.12 : mix(lethal ? 0.12 + 0.36 * fold : 0.2, 0.08, q)
    p.loose = mix(0.15, 0.4, q)
    p.sag = mix(1, 0.7, q)
    p.brace = mix(0.35, 0.7, q) * (behind ? 1.2 : 1)
    p.tone = { ...every(mix(0.36, 0.3, q)), neck: 0.14 }
    p.fade = mix(0.75, 0.5, q) * wobble()
    if (behind) {
      p.kick = 0.46
      p.drift.z = 0.55
      p.bow = 0.1
      p.hold *= 0.62
    }
    return p
  }
  if (i === 2) {
    // The trunk folds over the wound and the knees give way under it.
    p.hold = lethal ? mix(0.8, 1.7, grit) * wobble() : 0.95
    p.kick = 0.16
    p.trunk = { x: behind ? -1.6 : 2.1, y: lever * 2.4, z: -r.x * 0.9 }
    p.head = { x: behind ? -2 : 2.2, y: 0, z: 0 }
    p.bow = behind ? -0.2 : lethal ? range(0.6, 0.9) : 0.16
    p.drift = flat(side * 0.3 * clamp(off, 0, 1) + stance * 0.12, behind ? 0.3 : 0.4)
    p.depth = 0.34
    p.curl = behind ? 0.2 : range(0.45, 0.95)
    p.brace = 0.25
    p.tone = { ...every(0.34), neck: 0.2 }
    p.fade = 0.9 * wobble()
    return p
  }
  // Hip. The support on that side goes first.
  p.hold = lethal ? mix(0.3, 0.75, grit) * wobble() : 0.8
  p.kick = 0.13
  p.weak = side
  p.trunk = { x: 0.9, y: lever * 2.4, z: -side * 1.6 }
  p.shove = side * 0.24
  p.drift = flat(side * 1.3, 0.22)
  p.depth = 0.36
  p.bow = 0.2
  p.brace = 0.7
  p.tone = { ...every(0.34), [side < 0 ? 'legL' : 'legR']: 0 }
  p.fade = 0.6 * wobble()
  return p
}
// The kneeling collapse of a wounded leg already exists. What was missing is
// the rest of the body still trying to hold on while it goes down.
export function buckling(a, gives) {
  const awake = a.hp > 0 ? 1 : 0.45
  return {
    punch: 1,
    curl: 0,
    kneel: awake === 1 ? gives?.kneel || 0 : 0,
    roll: a.hp > 0 ? 0 : a.leg,
    brace: awake * (gives?.brace ?? 1),
    tone: {
      ...every(0.42 * awake),
      neck: 0.3 * awake,
      [a.leg < 0 ? 'legL' : 'legR']: 0,
      [a.leg < 0 ? 'legR' : 'legL']: mix(0.12, 0.5, a.temper.grit) * awake * (gives?.other ?? 1),
    },
    fade: mix(0.55, 1.05, a.temper.grit),
  }
}

// Resting place of each ankle around the hips, as posed in people.js.
function nominal(a, s) {
  const low = a.hp <= 29 ? -0.21 * (s === (a.leg || a.lean) ? 1 : -0.35) : 0
  return flat(s * 0.217, s * 0.064 * (a.id === 2 ? -1 : 1) + low)
}
const spring = () => ({ x: 0, y: 0, z: 0, u: { x: 0, y: 0, z: 0 } })
function strike(part, spin, scale) {
  for (const k of ['x', 'y', 'z']) part.u[k] += spin[k] * scale
}
export function stagger(a, p, direction, factor) {
  const old = a.sway
  const r = direction.clone().applyQuaternion(a.inv)
  const moving = a.parts[3].momentum.clone().applyQuaternion(a.inv)
  const feet = {}
  for (const s of [-1, 1]) {
    const at = a.parts[s < 0 ? 6 : 12].prevAnchor || nominal(a, s)
    feet[s] = { x: at.x, y: Math.max(0, (at.y ?? SOLE) - SOLE), z: at.z }
  }
  const s = (a.sway = {
    ...p,
    t: 0,
    left: old?.left ?? 1,
    spent: old && p.lethal === old.lethal ? old.spent : 0,
    at: old?.at || flat(a.travel.x, a.travel.z),
    speed: old?.speed || flat(clamp(moving.x, -1.4, 1.4), clamp(moving.z, -1.4, 1.4)),
    feet: old?.feet || feet,
    step: old?.step || null,
    last: old?.last || 0,
    taken: old?.taken || 0,
    trunk: old?.trunk || spring(),
    head: old?.head || spring(),
    arm: old?.arm || flat(),
    armSpeed: old?.armSpeed || flat(),
    low: old?.low || 0,
    flail: old?.flail || 0,
    miss: old?.miss || flat(),
    phase: range(0, 6.28),
    home: null,
    over: false,
    done: false,
    pinned: 0,
  })
  push(s, p, r, factor)
  // Caught mid-stride: that boot still has to come down.
  if (!s.step)
    for (const k of [-1, 1])
      if (s.feet[k].y > 0.012) {
        const f = s.feet[k]
        s.step = { side: k, from: { ...f }, to: flat(f.x, f.z), t: 0.5, length: 0.3, lift: f.y }
        break
      }
  a.begin.copy(a.travel)
  a.destination.copy(a.travel)
  a.stride.set(0, 0, 0)
}
function push(s, p, r, factor) {
  const scale = clamp(factor, 0.2, 1.8)
  s.speed.x += (r.x * p.kick + p.shove) * scale
  s.speed.z += r.z * p.kick * scale
  strike(s.trunk, p.trunk, scale)
  strike(s.head, p.head, scale)
  if (p.upperKick) {
    // Start the chest turning before the hips catch up. Leave the hands
    // trailing the shoulders. A burst shares the same bounded springs.
    const kick = p.upperKick * scale
    const u = s.trunk.u
    u.x = clamp(u.x + r.z * kick, -9, 9)
    u.z = clamp(u.z - r.x * kick, -7, 7)
    const lag = s.armSpeed
    lag.z = clamp(lag.z + r.z * kick * 0.56, -3.8, 3.8)
    lag.x = clamp(lag.x + (0.32 * p.side + 0.22 * p.roll - r.x) * kick, -4, 4)
  }
}
// Another shot during the reaction adds to it instead of restarting it.
export function jolt(a, p, direction, factor, leg) {
  const s = a.sway,
    // Pellets of one volley push together. They don't count as new shots.
    fresh = a.since > 0.055
  push(s, p, direction.clone().applyQuaternion(a.inv), factor * 0.9)
  if (fresh) s.spent += leg ? 0.36 : 0.2
  if (leg) {
    s.weak = leg
    s.drift.x += leg * 0.7
    s.tone = { ...s.tone, [leg < 0 ? 'legL' : 'legR']: 0 }
  }
}

// Nearest point where the planted boots can push back, and how far outside
// of it the body is already heading.
function support(s, p, grip) {
  const { feet, step } = s
  let base
  if (step) base = feet[-step.side]
  else {
    const f = feet[-1],
      g = feet[1]
    const dx = g.x - f.x,
      dz = g.z - f.z
    const k = clamp(((p.x - f.x) * dx + (p.z - f.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
    base = flat(f.x + dx * k, f.z + dz * k)
  }
  const dx = p.x - base.x,
    dz = p.z - base.z
  const reach = Math.hypot(dx / (0.05 * grip), dz / ((dz > 0 ? 0.14 : 0.075) * grip))
  if (reach <= 1) return { base, x: p.x, z: p.z, out: 0 }
  return {
    base,
    x: base.x + dx / reach,
    z: base.z + dz / reach,
    out: Math.hypot(dx, dz) * (1 - 1 / reach),
  }
}
// Where the free boot has to land to stop the body, seen from now.
function landing(s, side, cop, heading, time) {
  const stance = s.feet[-side],
    grow = Math.exp(s.tip * time)
  const x = cop.x + (heading.x - cop.x) * grow,
    z = cop.z + (heading.z - cop.z) * grow
  const dx = x - stance.x,
    dz = z - stance.z
  const goal = flat(x + side * 0.07 + s.miss.x, z + Math.sign(dz) * 0.035 + s.miss.z)
  // Legs don't pass through each other, and a weak one doesn't reach far.
  const clear = stance.x + side * 0.1
  if ((goal.x - clear) * side < 0) goal.x = clear
  const length = gap(goal, stance),
    limit = mix(0.34, 0.74, s.left)
  if (length > limit) {
    goal.x = stance.x + ((goal.x - stance.x) * limit) / length
    goal.z = stance.z + ((goal.z - stance.z) * limit) / length
  }
  return { goal, short: Math.hypot(x - goal.x, z - goal.z), far: Math.hypot(dx, dz) }
}
function blocked(a, at) {
  const { solids, movables, barricades } = here
  const p = v(at.x, 0, at.z).applyQuaternion(a.rot).add(a.origin)
  const inside = (x, z, w, d) =>
    Math.abs(p.x - x) < w * 0.5 + 0.19 && Math.abs(p.z - z) < d * 0.5 + 0.19
  return (
    solids.some((b) => b.y - b.h / 2 < 0.9 && inside(b.x, b.z, b.w, b.d)) ||
    barricades.some((b) => b.g?.visible && inside(b.x, b.z, b.w, b.d)) ||
    movables.some((b) => b.g.position.y < 1 && inside(b.g.position.x, b.g.position.z, b.w, b.d))
  )
}
function settle(part, goal, stiffness, damping, dt, limit) {
  for (const k of ['x', 'y', 'z']) {
    part.u[k] += (stiffness * (goal[k] - part[k]) - damping * part.u[k]) * dt
    part[k] = clamp(part[k] + part.u[k] * dt, -limit[k], limit[k])
  }
}
export function balanceStep(a, dt) {
  const s = a.sway
  if (!s || !dt) return
  s.t += dt
  const age = s.t / s.hold
  s.left = clamp(
    (s.lethal ? 1 - Math.pow(clamp(age, 0, 1), 1.55) : 1 - s.depth * (1 - ease((age - 0.45) / 0.55))) -
      s.spent,
    0,
    1,
  )
  if (!s.lethal) s.spent *= Math.exp(-dt * 0.9)
  const { left, at, speed, feet } = s
  const grip = 0.4 + 0.6 * left
  const tip = (s.tip = Math.sqrt((a.gravity || 9.81) / HIPS))
  const heading = flat(at.x + speed.x / tip, at.z + speed.z / tip)

  // Once calm, bring both boots back under the hips.
  const calm = !s.lethal && age > 0.6 && Math.hypot(speed.x, speed.z) < 0.16
  let hold = support(s, heading, grip)
  if (calm && !s.step && !s.home && !hold.out) {
    const k = gap(at, feet[-1]) < gap(at, feet[1]) ? -1 : 1
    const n = nominal(a, k)
    s.home = flat(feet[k].x - n.x, feet[k].z - n.z)
    const m = nominal(a, -k),
      to = flat(s.home.x + m.x, s.home.z + m.z)
    if (gap(to, feet[-k]) > 0.012)
      s.step = { side: -k, from: { ...feet[-k] }, to, t: 0, length: 0.36, lift: 0.045, final: true }
    hold = support(s, heading, grip)
  }
  // Leaning on a crate or a wall the hips can't get back over the boots. The
  // boots come under the hips instead, or the recovery would never end.
  if (s.pinned > 0.35 && calm && !s.step && !hold.out) {
    s.home = { ...at }
    const off = (k) => {
      const n = nominal(a, k)
      return gap(flat(at.x + n.x, at.z + n.z), feet[k])
    }
    const k = off(-1) > off(1) ? -1 : 1
    if (off(k) > 0.012) {
      const n = nominal(a, k)
      const to = flat(at.x + n.x, at.z + n.z)
      s.step = { side: k, from: { ...feet[k] }, to, t: 0, length: 0.36, lift: 0.045, final: true }
    }
  }
  const middle = s.home || flat((feet[-1].x + feet[1].x) / 2, (feet[-1].z + feet[1].z) / 2)
  const wanted = flat(heading.x * 1.6 - middle.x * 0.6, heading.z * 1.6 - middle.z * 0.6)
  const cop = support(s, wanted, grip)
  const fading = s.lethal ? 1 : 1 - ease(age)
  const roam = s.wander * fading
  speed.x +=
    (tip * tip * (at.x - cop.x) + s.drift.x * fading + roam * Math.sin(3.1 * s.t + s.phase)) * dt
  speed.z +=
    (tip * tip * (at.z - cop.z) + s.drift.z * fading + 0.8 * roam * Math.sin(2.3 * s.t + s.phase * 2)) *
    dt
  const wall = blocked(a, flat(at.x + speed.x * 0.05, at.z + speed.z * 0.05))
  if (wall && !s.lethal) speed.x = speed.z = 0
  s.pinned = wall && !s.lethal ? s.pinned + dt : 0
  at.x += speed.x * dt
  at.z += speed.z * dt

  if (!s.step && hold.out > 0.008) {
    s.miss = flat(
      range(-1, 1) * 0.16 * (1 - left) * (0.4 + s.loose),
      range(-1, 1) * 0.16 * (1 - left) * (0.4 + s.loose),
    )
    const length = clamp(0.33 - 0.7 * hold.out, 0.2, 0.33) * mix(1.35, 1, left)
    // Prefer the boot that covers the fall. If either would do, alternate.
    let best = null
    for (const side of [-1, 1]) {
      const from = support({ feet, step: { side } }, heading, grip)
      const { goal, short } = landing(s, side, from, heading, length)
      const cost =
        short * 2.2 +
        gap(goal, feet[side]) * 0.35 +
        (side === s.last ? 0.16 : 0) +
        (side === s.weak ? 0.09 : 0) -
        (side === a.temper.lead ? 0.02 : 0)
      if (!best || cost < best.cost) best = { side, goal, cost }
    }
    const f = feet[best.side]
    s.step = { side: best.side, from: { ...f }, to: best.goal, t: 0, length, lift: 0.075 }
    s.home = null
  }
  if (s.step) {
    const k = s.step
    if (!k.final && k.t < 0.6 && k.t > 0) {
      // The body keeps moving, so keep correcting the landing point.
      const { goal } = landing(s, k.side, cop, heading, k.length * (1 - k.t))
      const w = 1 - Math.exp(-dt * 16)
      k.to.x = mix(k.to.x, goal.x, w)
      k.to.z = mix(k.to.z, goal.z, w)
    }
    k.t = Math.min(1, k.t + dt / k.length)
    const f = feet[k.side],
      w = ease(k.t)
    f.x = mix(k.from.x, k.to.x, w)
    f.z = mix(k.from.z, k.to.z, w)
    f.y = Math.sin(Math.PI * k.t) * k.lift * (0.45 + 0.55 * left)
    if (k.t === 1) {
      f.y = 0
      s.last = k.side
      s.taken++
      s.step = null
      if (k.side === s.weak) s.spent += s.lethal ? 0.3 : 0.06
    }
  }

  // Hips drop as the legs lose strength, and whenever a planted boot is
  // farther away than a straight leg.
  const low = s.sag * 0.33 * Math.pow(1 - left, 1.35) * (s.lethal ? 1 : 0.35)
  let stretch = 0
  for (const k of [-1, 1]) {
    const d2 = (at.x + k * 0.105 - feet[k].x) ** 2 + (at.z - feet[k].z) ** 2
    stretch = Math.max(stretch, 0.744 - Math.sqrt(Math.max(0.09, 0.551 - d2)) - feet[k].y)
  }
  // The straight leg is a hard limit. Easing into it would drag the boot.
  s.low = Math.max(stretch, mix(s.low, low, 1 - Math.exp(-dt * 15)))
  s.flail = mix(
    s.flail,
    clamp(hold.out * 5 + (s.step && !s.step.final ? 0.3 : 0), 0, 1) * left * (1 - 0.6 * s.loose),
    1 - Math.exp(-dt * 9),
  )

  const slump = 1 - left,
    grow = s.lethal ? ease(age * 1.9) : ease(age * 3) * (1 - ease((age - 0.5) / 0.5))
  const soft = 22 + 64 * left * (1 - 0.45 * s.loose)
  settle(
    s.trunk,
    {
      x: s.bow * grow + 0.17 * speed.z + (s.lethal ? 0.3 * slump * (speed.z < -0.25 ? -0.7 : 1) : 0),
      y: s.turned * grow,
      z: -0.24 * speed.x,
    },
    soft,
    0.95 * Math.sqrt(soft),
    dt,
    { x: 1.05, y: 0.85, z: 0.55 },
  )
  const nod = 16 + 90 * left * (1 - 0.5 * s.loose)
  settle(s.head, { x: 0.55 * slump, y: 0, z: -s.side * 0.22 * slump }, nod, 0.85 * Math.sqrt(nod), dt, {
    x: 0.6,
    y: 0.75,
    z: 0.5,
  })
  // Arms hang from the shoulders and lag behind the hips.
  for (const k of ['x', 'z']) {
    s.armSpeed[k] +=
      (-34 * s.arm[k] -
        4.2 * s.armSpeed[k] -
        ((9 * (speed[k] - (s.was?.[k] ?? speed[k]))) / dt) * 0.35) *
      dt
    s.arm[k] = clamp(s.arm[k] + s.armSpeed[k] * dt, -0.7, 0.7)
  }
  s.was = { ...speed }

  const reach = support(s, at, 1).base
  const lost = gap(at, reach)
  if (s.lethal) {
    if (left < 0.16 || lost > 0.5 || wall) s.over = true
  } else if (lost > 0.56) s.over = true
  else if (
    s.home &&
    !s.step &&
    age >= 1 &&
    gap(at, s.home) < 0.006 &&
    Math.hypot(speed.x, speed.z) < 0.03 &&
    Math.abs(s.trunk.x) + Math.abs(s.trunk.y) + Math.abs(s.trunk.z) < 0.03
  ) {
    a.travel.set(s.home.x, 0, s.home.z)
    a.begin.copy(a.travel)
    a.destination.copy(a.travel)
    s.done = true
  }
}
