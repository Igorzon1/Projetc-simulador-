// The people who attack in the yard. They come in through the gate and the
// sides, run from cover to cover, come out to shoot and go back to reload.
// The walk, the wounds and the falls are the same as everyone else's.
import { T, v, clamp, mix, camera, sceneFX } from './engine.js'
import { range } from './balance.js'
import { foot, gait, resume } from './patrol.js'
import { offHand } from './people.js'
import { strength } from './downed.js'
import { canDraw, holdOut } from './lastStand.js'
import * as nav from './nav.js'
import { entries } from './yard.js'
import {
  targets,
  arrive,
  dismiss,
  drawSidearm,
  letGo,
  squadOf,
  belongings,
  spareKit,
  expire,
  sinkInto,
  hitTest,
  resolvePlayerCollision,
} from './physics.js'
import { muzzleFlash, impact, pool, wipe, sound, heard } from './effects.js'

// Gameplay values. `want` is the distance each one likes to fight at.
const KITS = {
  carbine: {
    burst: [3, 5],
    gap: 0.135,
    clip: 20,
    damage: 7,
    speed: 245,
    pellets: 1,
    spread: 0,
    want: 10.5,
    load: 2,
    kick: 0.7,
    tip: v(0, 0.057, -0.444),
    sound: 'carbine',
  },
  shotgun: {
    burst: [1, 2],
    gap: 0.95,
    clip: 5,
    damage: 3.6,
    speed: 170,
    pellets: 7,
    spread: 0.05,
    want: 7,
    load: 2.5,
    kick: 1.5,
    tip: v(0, 0.057, -0.501),
    sound: 'pump',
  },
  // Only for those who have lost the one above.
  pistol: {
    burst: [2, 3],
    gap: 0.36,
    clip: 10,
    damage: 6,
    speed: 170,
    pellets: 1,
    spread: 0,
    want: 9,
    load: 1.5,
    kick: 0.9,
    tip: v(0, 0.042, -0.125),
    sound: 'shot',
  },
}
export const rules = {
  // At the same time in the yard, and coming out to shoot together.
  most: 4,
  tokens: 2,
  damage: 1,
  miss: 1,
  // From the floor: how much worse they aim, and how many seconds the
  // strongest of them lasts.
  low: 2,
  last: 20,
}
const POOL = 6
export const squad = {
  active: false,
  down: 0,
  time: 0,
  // Where they last saw the player, and for how long nobody has.
  known: v(),
  lost: 0,
  next: 0,
  entry: null,
}
const shots = []
let foe = null,
  onDown = () => {}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const bell = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15
const fighting = () => targets.filter((a) => a.patrol?.brain && !a.fallen)
// Also those on the floor who haven't given up. They take up a place too.
const engaged = () => targets.filter((a) => a.patrol?.brain && !a.patrol.beaten)
const out = { peek: 1, fire: 1, open: 1 }
const busy = (but) => engaged().filter((a) => a !== but && out[a.patrol.mode]).length

// `player` is read at every step: at, top, pace and alive. It also decides
// what a bullet does to it.
export function deploy(player, down) {
  recall()
  foe = player
  onDown = down
  nav.survey()
  squadOf(POOL)
  Object.assign(squad, { active: true, down: 0, time: 0, lost: 0, next: 1.4, entry: null })
  squad.known.copy(foe.at)
}
// Everyone who can come, with all they carry and shoot. See warm().
export function enlist() {
  return [...squadOf(POOL).flatMap(belongings), ...spareKit(), new T.Line(thread, threadMaterial)]
}
export function recall() {
  for (const a of targets.filter((a) => a.patrol?.brain)) dismiss(a)
  for (const s of shots) s.trail.removeFromParent()
  shots.length = 0
  squad.active = false
}

function soldier(a, entry) {
  const kit = a.id === 1 ? KITS.shotgun : KITS.carbine
  const p = (a.patrol = {
    brain: think,
    kit,
    clip: kit.clip,
    mode: 'enter',
    state: 'Chegando',
    path: entry.path.slice(1).map((q) => q.clone()),
    inside: false,
    spot: null,
    // How long the current mode has lasted and when it ends.
    t: 0,
    wait: 0,
    peeks: 0,
    burst: 0,
    gap: 0,
    pace: 0,
    nerve: range(0.75, 1.25),
    speed: range(2.6, 3.1),
    want: kit.want * range(0.85, 1.2),
    aim: 0,
    draw: 1,
    mark: squad.known.clone().setY(1.2),
    kick: 0,
    focus: 0,
    sees: false,
    look: range(0, 0.1),
    scare: 0,
    still: 0,
    from: a.origin.clone(),
    // What the walk and the pose read.
    danger: 0,
    duck: 0,
    tuck: 0,
    rush: 0,
    peek: 0,
    glance: 0,
    walk: 0,
    yaw: Math.atan2(entry.path[1].x - a.origin.x, entry.path[1].z - a.origin.z),
    velocity: v(),
    goal: v(),
    step: null,
    nextFoot: Math.random() < 0.5 ? -1 : 1,
    feet: {},
    recovering: false,
    weaving: 0,
    bob: 0,
  })
  for (const s of [-1, 1]) p.feet[s] = foot(s, a.id).applyQuaternion(a.rot).add(a.origin)
}
function go(p, mode, wait = 0) {
  p.mode = mode
  p.t = 0
  p.wait = wait
}

// The best place to fight from, given where the player was last seen.
function choose(a, p) {
  const at = squad.known,
    mates = fighting().filter((b) => b !== a && b.patrol.spot)
  const mine = Math.atan2(a.origin.x - at.x, a.origin.z - at.z)
  let best = null,
    most = -Infinity
  for (const s of nav.places()) {
    const d = Math.hypot(s.x - at.x, s.z - at.z)
    if (d < 4.6 || d > 19) continue
    if (mates.some((b) => Math.hypot(b.patrol.spot.x - s.x, b.patrol.spot.z - s.z) < 1.7)) continue
    const walk = Math.hypot(s.x - a.origin.x, s.z - a.origin.z)
    let score = range(0, 1.8) - 0.42 * Math.abs(d - p.want) - 0.2 * walk
    if (p.spot && Math.hypot(p.spot.x - s.x, p.spot.z - s.z) < 1.5) score -= 2.4
    // Come from different sides.
    const angle = Math.atan2(s.x - at.x, s.z - at.z)
    let apart = 1.2
    for (const b of mates)
      apart = Math.min(
        apart,
        Math.abs(wrap(angle - Math.atan2(b.patrol.spot.x - at.x, b.patrol.spot.z - at.z))),
      )
    score += 1.4 * apart - 0.35 * Math.abs(wrap(angle - mine))
    if (score + 3 <= most) continue
    const c = nav.cover(s, at)
    if (!c) continue
    // The player stays down: look for an angle on where they hide.
    if (squad.lost > 3.5 && nav.sight(v(c.out.x, 1.4, c.out.z), v(at.x, 0.75, at.z))) score += 3
    if (score > most) {
      most = score
      best = c
    }
  }
  const path = best && nav.route(a.origin, v(best.x, 0, best.z), at)
  if (!path) return false
  p.spot = best
  p.path = path
  p.state = 'Buscando abrigo'
  go(p, 'run')
  return true
}
// Nothing to hide behind from there: get closer until the player shows.
function hunt(a, p) {
  p.spot = null
  p.path = nav.route(a.origin, squad.known) || []
  p.state = 'Procurando'
  go(p, 'hunt')
}
function sidearm(a, p) {
  drawSidearm(a)
  p.kit = KITS.pistol
  p.clip = p.kit.clip
  p.want = p.kit.want * range(0.85, 1.2)
  p.draw = p.aim = p.burst = 0
  if (p.inside && !duckBack(a, p) && !choose(a, p)) hunt(a, p)
  p.state = 'Sacando a pistola'
}
// Hurt or disarmed right beside the shelter: get back behind it.
function duckBack(a, p) {
  const { spot } = p
  if (!spot || flat(a.origin, spot) > 1.7 || !nav.cover(spot.at, squad.known)) return false
  retreat(p)
  p.path = [v(spot.x, 0, spot.z)]
  return true
}
function flee(a, p) {
  let best = null,
    least = Infinity
  for (const e of entries) {
    const d = flat(e.path[2], a.origin) - 0.4 * flat(e.path[2], squad.known)
    if (d < least) {
      least = d
      best = e
    }
  }
  p.path = [
    ...(nav.route(a.origin, best.path[2], squad.known) || []),
    best.path[1].clone(),
    best.path[0].clone(),
  ]
  p.spot = null
  p.state = 'Fugindo'
  p.danger = 1
  go(p, 'flee')
}

function watch(a, p, dt) {
  p.look -= dt
  if (p.look <= 0) {
    p.look = 0.1
    const eye = a.fallen
      ? a.parts[0].g.position.clone()
      : v(a.origin.x, 1.56 - 0.45 * p.duck, a.origin.z)
    p.sees =
      foe.alive &&
      (p.inside || a.fallen) &&
      (nav.sight(eye, v(foe.at.x, foe.top - 0.14, foe.at.z)) ||
        nav.sight(eye, v(foe.at.x, foe.top * 0.66, foe.at.z)))
    // From the floor the barrel can be much lower than the eyes, and then what
    // shows of the player may be only the head.
    if (a.hold) {
      const from = a.weapon.g.position
      p.high = !nav.sight(from, v(foe.at.x, foe.top * 0.7, foe.at.z))
      p.clear = !p.high || nav.sight(from, v(foe.at.x, foe.top - 0.14, foe.at.z))
    }
  }
  if (p.sees) {
    squad.known.copy(foe.at)
    squad.lost = 0
  }
  p.focus = clamp(p.focus + (p.sees && p.aim > 0.8 ? dt / (offHand(a) ? 3.4 : 1.9) : -dt / 2.6), 0, 1)
  // The weapon trails behind someone who moves.
  const goal = p.sees
    ? v(foe.at.x, a.hold && p.high ? foe.top - 0.14 : foe.top * 0.7, foe.at.z)
    : v(squad.known.x, Math.min(1.12, foe.top * 0.9), squad.known.z)
  p.mark.lerp(goal, 1 - Math.exp(-dt * (p.sees ? 8 : 5)))
}

function decide(a, p, dt) {
  const { kit } = p
  if (a.weapon.loose && p.mode !== 'flee') {
    if (!a.dropped) {
      if (a.time - p.disarmedAt > 0.35) sidearm(a, p)
      return
    }
    // Without the pistol too there is nothing left to do.
    if (!p.inside && p.path.length) return
    p.inside = true
    return flee(a, p)
  }
  if (!foe.alive) {
    if (p.mode !== 'idle' && p.inside) {
      p.path = []
      p.state = 'Vigiando'
      go(p, 'idle')
    }
    if (p.inside) return
  }
  switch (p.mode) {
    case 'enter':
      if (p.path.length) return
      p.inside = true
      if (!choose(a, p)) hunt(a, p)
      return
    case 'run':
      if (!p.path.length) {
        p.peeks = Math.round(range(1.6, 3.4))
        p.state = 'Em cobertura'
        go(p, 'cover', range(0.35, 1.3))
      } else if (p.sees && flat(foe.at, a.origin) < 4) go(p, 'open', range(0.2, 0.4))
      return
    case 'hunt':
      if (p.sees) {
        p.path = []
        go(p, 'open', range(0.3, 0.6))
      } else if (!p.path.length || p.t > 6) {
        // Nobody there. Someone always hears the player in the end.
        squad.known.copy(foe.at)
        if (!choose(a, p)) hunt(a, p)
      }
      return
    case 'cover': {
      if (p.clip <= 0) {
        if (p.state !== 'Recarregando') {
          p.state = 'Recarregando'
          sound('reload', 1, ...heard(a.origin, 0.7))
          p.wait = Math.max(p.wait, p.t + kit.load)
        }
        if (p.t < p.wait) return
        p.clip = kit.clip
        p.state = 'Em cobertura'
      }
      // Seen from here means the player has come around.
      if (p.sees && p.t > 0.25) {
        const still = nav.cover(p.spot.at, squad.known)
        if (!still) {
          if (flat(foe.at, a.origin) < 8 || !choose(a, p)) go(p, 'open', range(0.12, 0.35))
          return
        }
      }
      if (p.t < p.wait || p.scare > 0) return
      if (p.peeks <= 0 || !nav.cover(p.spot.at, squad.known)) {
        if (!choose(a, p)) hunt(a, p)
        return
      }
      if (busy(a) >= rules.tokens) return
      p.peeks--
      p.path = p.spot.over ? [] : [p.spot.out.clone()]
      p.state = 'Mirando'
      go(p, 'peek', range(0.3, 0.65) * p.nerve)
      return
    }
    case 'peek':
    case 'open':
      if (p.scare > 0 && p.mode === 'peek' && p.t > 0.25) return retreat(p)
      if (p.aim < 0.97 || p.path.length) {
        p.wait = Math.max(p.wait, p.t + 0.12)
        return
      }
      if (p.sees && p.t > p.wait) return open(p)
      if (p.t > p.wait + 1.5 * p.nerve) {
        // Nobody showed up. Sometimes they shoot at the hiding place.
        if (p.mode === 'peek' && squad.lost < 5 && Math.random() < 0.5) return open(p)
        if (p.mode === 'peek') return retreat(p)
        if (!choose(a, p)) hunt(a, p)
      }
      return
    case 'fire':
      if (p.gap > 0) return
      if (p.burst > 0 && p.clip > 0) {
        if (p.scare > 0.4 && p.spot) return retreat(p)
        if (mateInLine(a, p)) {
          p.gap = 0.12
          if (p.t > 1.6) p.burst = 0
          return
        }
        shoot(a, p)
        return
      }
      if (p.clip > 0 && p.sees && p.t < 2.6 && Math.random() < 0.35) {
        p.burst = Math.round(range(...kit.burst))
        p.gap = range(0.35, 0.7)
        return
      }
      if (p.spot) return retreat(p)
      if (!choose(a, p)) go(p, 'open', 0.5)
      if (p.clip <= 0) p.clip = kit.clip
      return
    case 'flee':
      if (!p.path.length) {
        p.gone = true
        p.out = true
      } else if (flat(p.path[p.path.length - 1], a.origin) < 6 && p.path.length < 3) p.inside = false
      return
    default:
  }
}
function open(p) {
  p.state = 'Atirando'
  p.burst = Math.round(range(...p.kit.burst))
  p.gap = 0
  go(p, 'fire')
}
function retreat(p) {
  p.state = 'Em cobertura'
  p.path = p.spot.over ? [] : [v(p.spot.x, 0, p.spot.z)]
  go(p, 'cover', range(0.8, 2.1) * p.nerve)
}
const mateInLine = (a, p, from = a.origin) =>
  fighting().some(
    (b) =>
      b !== a && flat(b.origin, from) < flat(p.mark, from) && nav.passes(from, p.mark, b.origin, 0.42),
  )

const line = new T.Raycaster()
// What a wounded arm costs. The left one only helps to hold a pistol, but the
// other hand never learned to shoot.
export function unsteady(a) {
  const low = a.fallen ? rules.low : 1
  if (offHand(a)) return 2.7 * low
  if (!a.arm) return low
  return low * (a.weapon.small ? 1.2 : a.arm < 0 ? 1.8 : 1.45)
}
function shoot(a, p) {
  const { kit } = p,
    prop = a.weapon.g
  const tip = kit.tip.clone().applyQuaternion(prop.quaternion).add(prop.position)
  const way = p.mark.clone().sub(tip).normalize(),
    side = v(way.z, 0, -way.x).normalize(),
    up = v().crossVectors(way, side)
  // Hurried shots and moving targets make them miss.
  const error = mix(0.05, 0.02, p.focus) * (1 + 0.13 * foe.pace) * rules.miss * unsteady(a)
  const dx = bell() * error,
    dy = bell() * error * 0.7
  for (let i = 0; i < kit.pellets; i++) {
    const angle = i * 2.4 + squad.time,
      s = i ? kit.spread * Math.sqrt(i / kit.pellets) : 0
    const dir = way
      .clone()
      .addScaledVector(side, dx + s * Math.cos(angle))
      .addScaledVector(up, dy + s * Math.sin(angle))
      .normalize()
    // The scenery stands still, so one look ahead is enough.
    line.set(tip, dir)
    line.near = 0
    line.far = 60
    const wall = hitTest(line, false)
    shots.push({
      at: tip.clone(),
      from: tip.clone(),
      dir,
      wall,
      left: wall ? wall.distance : 60,
      speed: kit.speed,
      damage: kit.damage * rules.damage,
      near: false,
      trail: tracer(),
    })
  }
  p.burst--
  p.clip--
  p.gap = kit.gap * range(0.92, 1.12) * (offHand(a) ? 1.75 : 1) * (a.fallen ? 1.5 : 1)
  p.kick = Math.min(1.8, p.kick + kit.kick)
  muzzleFlash(tip, way, kit.pellets > 1 ? 1.3 : 1)
  sound(kit.sound, 1, ...heard(tip))
}
const thread = new T.BufferGeometry().setFromPoints([v(), v(0, 0, 1)])
const threadMaterial = new T.LineBasicMaterial({
  color: 0xffd08a,
  transparent: true,
  opacity: 0.8,
  blending: T.AdditiveBlending,
  depthWrite: false,
})
function tracer() {
  const o = new T.Line(thread, threadMaterial)
  o.scale.z = 0.001
  sceneFX.add(o)
  return o
}
const nose = v(0, 0, 1)
function fly(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i],
      go = Math.min(s.left, s.speed * dt),
      to = s.at.clone().addScaledVector(s.dir, go)
    const hit = foe.alive && foe.struck(s.at, to)
    if (hit) {
      s.left = 0
      foe.hurt(s.damage, hit, s)
    } else {
      s.left -= go
      if (!s.near && foe.alive && nav.passes(s.at, to, foe.at, 1.1) && Math.abs(to.y - foe.top) < 1) {
        s.near = true
        sound('whiz', 1, ...heard(to))
      }
      if (s.left <= 0 && s.wall) impact(s.wall)
    }
    s.at.copy(to)
    if (s.left <= 0) {
      s.trail.removeFromParent()
      shots.splice(i, 1)
      continue
    }
    const length = Math.min(2.6, s.at.distanceTo(s.from))
    s.trail.position.copy(s.at).addScaledVector(s.dir, -length)
    s.trail.quaternion.setFromUnitVectors(nose, s.dir)
    s.trail.scale.z = length
  }
}

function move(a, p, dt) {
  const slow = a.leg ? 0.5 : a.hp <= 29 ? 0.7 : 1
  const top = (p.mode === 'peek' || p.mode === 'cover' ? 1.7 : p.speed) * slow
  const want = v()
  let next = p.path[0]
  while (next && flat(next, a.origin) < (p.path.length > 1 ? 0.4 : 0.07)) {
    p.path.shift()
    next = p.path[0]
  }
  if (next) {
    want.set(next.x - a.origin.x, 0, next.z - a.origin.z)
    const d = want.length()
    want.multiplyScalar(Math.min(top, p.path.length > 1 ? top : d * 4.6) / d)
  }
  for (const b of targets) {
    if (b === a || b.fallen) continue
    const d = flat(a.origin, b.origin)
    if (d < 0.95 && d > 1e-3)
      want.addScaledVector(v(a.origin.x - b.origin.x, 0, a.origin.z - b.origin.z), ((0.95 - d) * 4) / d)
  }
  p.velocity.lerp(want, 1 - Math.exp(-7 * dt))
  a.origin.addScaledVector(p.velocity, dt)
  if (p.inside) {
    resolvePlayerCollision(a.origin, 0.3, [])
    a.origin.y = 0
    const d = flat(a.origin, foe.at)
    if (foe.alive && d < 0.75 && d > 1e-3)
      a.origin.addScaledVector(v(a.origin.x - foe.at.x, 0, a.origin.z - foe.at.z), (0.75 - d) / d)
  }
  // A crate that rolled into the way, or two people in one passage.
  p.still += dt
  if (p.still > 0.9) {
    if (next && p.inside && flat(a.origin, p.from) < 0.12 && p.mode !== 'peek') {
      nav.survey()
      if (p.mode === 'flee') flee(a, p)
      else if (!choose(a, p)) hunt(a, p)
    }
    p.still = 0
    p.from.copy(a.origin)
  }
  const pace = p.velocity.length(),
    to = Math.atan2(squad.known.x - a.origin.x, squad.known.z - a.origin.z),
    along = pace > 0.9 && p.mode !== 'peek' && p.mode !== 'cover'
  const yaw = along ? Math.atan2(p.velocity.x, p.velocity.z) : to
  const turn = wrap(yaw - p.yaw)
  p.yaw = wrap(p.yaw + clamp(turn * 9, -6.4, 6.4) * dt)
  a.rot.setFromAxisAngle(v(0, 1, 0), p.yaw)
  a.inv.copy(a.rot).invert()
  p.glance = mix(p.glance, clamp(wrap(to - p.yaw), -1, 1), 1 - Math.exp(-dt * 6))
  return Math.abs(wrap(to - p.yaw))
}

// Called from the animation, once per step, for whoever is still standing.
export function think(a, dt) {
  const p = a.patrol
  if (!dt) return
  p.kick *= Math.exp(-dt * 13)
  p.scare = Math.max(0, p.scare - dt)
  // A wound takes over until the balance is back.
  if (a.sway || a.since < (a.leg ? 1.9 : 0.85)) {
    p.recovering = true
    for (const k of ['duck', 'tuck', 'rush', 'weaving', 'bob', 'walk', 'aim']) p[k] *= Math.exp(-dt * 7)
    return
  }
  if (p.recovering) {
    resume(a, p)
    if (p.inside) {
      resolvePlayerCollision(a.origin, 0.3, [])
      a.origin.y = 0
      p.path = []
      if (!a.weapon.loose && !duckBack(a, p) && !choose(a, p)) hunt(a, p)
    }
  }
  p.t += dt
  p.gap -= dt
  if (!a.weapon.loose) p.draw = Math.min(1, p.draw + dt / (offHand(a) ? 1.7 : 0.85))
  watch(a, p, dt)
  decide(a, p, dt)
  const off = move(a, p, dt)
  const aiming = !!out[p.mode] && off < 0.6 && !a.weapon.loose && p.draw === 1
  p.aim = clamp(p.aim + dt * (aiming ? (offHand(a) ? 1.4 : 3.1) : -4), 0, 1)
  // Down behind low cover, half down beside a wall or in the open.
  const hidden = p.mode === 'cover' && !p.path.length
  const duck = hidden
    ? p.spot.over
      ? 1
      : 0.4
    : p.mode === 'open' || (p.mode === 'fire' && !p.spot)
      ? 0.3
      : p.mode === 'run' && p.sees
        ? 0.22
        : 0.05
  p.duck = mix(p.duck, duck, 1 - Math.exp(-dt * 8))
  const low = 1 - Math.exp(-dt * 8)
  p.tuck = mix(p.tuck, +(hidden && p.spot.over), low)
  p.rush = mix(p.rush, clamp((p.velocity.length() - 1.6) / 1.1, 0, 1), low)
  gait(a, p, dt)
  // The run stays higher on the legs than the slow patrol of the warehouse.
  p.bob *= 1 - 0.36 * p.rush
}

// What a wound takes from the will to go on.
const GRAVE = { chest: 0.13, belly: 0.13, legs: 0.13, head: 0.1, hip: 0.07, arm: 0.05 }
export const will = (a) =>
  0.55 * strength(a) +
  0.45 * a.temper.grit -
  (GRAVE[a.hurt.legL && a.hurt.legR ? 'legs' : a.sore?.spot] || 0)
const NERVE = 0.29
// Out of the fight: without life, without strength or without will.
function beat(a, p, yields = false) {
  p.beaten = true
  p.mode = 'down'
  p.aim = p.burst = 0
  a.threat = null
  squad.down++
  squad.next = Math.max(squad.next, squad.time + range(1.6, 3.4))
  onDown(a, false, yields)
}
function giveUp(a, p) {
  letGo(a)
  a.mercy = { t: 0, long: range(3.5, 6) }
  p.last = Math.min(p.last, p.downFor + range(6, 9))
  beat(a, p, true)
}
// Down with some life left. The posture comes from the wound, see downed.js.
// From there they go on with the pistol, or they have had enough.
function lastStand(a, p, dt) {
  if (p.downFor == null) {
    p.downFor = p.aim = p.burst = p.rest = 0
    p.mode = 'down'
    p.last = mix(0.6, 1, strength(a)) * rules.last
    a.threat = squad.known
  }
  p.downFor += dt
  p.kick *= Math.exp(-dt * 13)
  p.scare = Math.max(0, p.scare - dt)
  p.gap -= dt
  if (p.beaten) {
    if (a.hp > 0 && p.downFor > p.last) expire(a)
    return
  }
  if (a.hp <= 0) return beat(a, p)
  if (p.downFor > p.last) {
    expire(a)
    return beat(a, p)
  }
  // They look at the wound first. Some have already lost the pistol, or have
  // no arm or no room for it.
  const settled = a.ground?.key && !a.ground.moving
  if (settled && p.mind == null) p.mind = will(a) < NERVE ? range(0.4, 1.6) : Infinity
  if (settled) p.mind -= dt
  const empty = a.hold && p.clip <= 0 && p.kick < 0.02
  const helpless = a.hold ? a.hold.stuck : settled ? !canDraw(a) : p.downFor > 7
  if (p.mind < 0 || empty || helpless) return giveUp(a, p)
  watch(a, p, dt)
  const drew = a.hold
  const h = holdOut(a, dt, p.mark, !foe.alive || p.scare > 0)
  if (!h) return
  if (!drew && p.kit !== KITS.pistol) {
    p.kit = KITS.pistol
    p.clip = p.kit.clip
  }
  h.kick = p.kick
  p.aim = h.aim
  // Nobody holds on for as long with nothing in sight.
  if (!p.sees) p.last -= 0.6 * dt
  // Over what is in the way, as high as the eyes.
  if (h.aim > 0.9 && p.sees && !p.clear) h.over = Math.min(1, h.over + 1.4 * dt)
  if (h.aim < 0.95 || !p.sees || !p.clear || p.scare > 0) {
    p.mode = 'down'
    p.burst = 0
    p.rest = Math.max(p.rest, range(0.35, 0.8))
    return
  }
  p.rest -= dt
  if (p.burst > 0) {
    if (p.gap > 0) return
    if (!mateInLine(a, p, a.weapon.g.position)) shoot(a, p)
    // With one of their own in the way, another time.
    else p.burst = 0
    if (p.burst > 0) return
    p.mode = 'down'
    p.rest = range(1.9, 3.6)
  } else if (p.rest <= (busy(a) < rules.tokens ? 0 : -2.4)) {
    p.mode = 'fire'
    p.burst = Math.round(range(0.6, 2.4))
    p.gap = 0
  }
}

// The player pulled the trigger. Everyone hears it, and those who feel it
// pass close by get back down.
// `loud` is how far the shot gives the player away. With a silencer only those
// nearby know, but a bullet that goes past the head scares them all the same.
export function shotHeard(from, dir, loud = Infinity) {
  if (!squad.active) return
  if (engaged().some((a) => flat(a.origin, foe.at) < loud)) squad.known.copy(foe.at)
  for (const a of engaged()) {
    const p = a.patrol,
      to = (a.fallen ? a.parts[1].g.position.clone() : a.origin.clone().setY(1.3)).sub(from),
      along = to.dot(dir)
    if (along < 0) continue
    const miss = to.addScaledVector(dir, -along).length()
    if (miss < 1.1 && p.inside) p.scare = Math.max(p.scare, range(0.5, 1.1) * p.nerve)
  }
}

const seen = (at) => {
  const p = v(at.x, 1, at.z).project(camera)
  return p.z < 1 && Math.abs(p.x) < 1.15 && Math.abs(p.y) < 1.3
}
function reinforce() {
  const pool = squadOf(POOL)
  const absent = pool.filter((a) => !targets.includes(a))
  if (!absent.length) {
    // The oldest body makes room, if nobody is looking at it.
    const bodies = pool
      .filter((a) => a.patrol.beaten)
      .sort((a, b) => b.patrol.downFor - a.patrol.downFor)
    const old = bodies.find((a) => a.patrol.downFor > 5 && !seen(a.parts[1].g.position))
    if (old) dismiss(old)
    else {
      const last = bodies.find((a) => a.hp <= 0 && a.patrol.downFor > 11)
      if (last) last.patrol.sinking ??= 0
    }
    return false
  }
  const ways = entries
    .filter((e) => e !== squad.entry && flat(e.path[2], foe.at) > 7)
    .map((e) => ({ e, score: Math.random() + (flat(e.path[2], foe.at) > 22 ? -0.3 : 0) }))
    .sort((a, b) => b.score - a.score)
  const { e } = ways[0]
  squad.entry = e
  const a = absent[Math.floor(Math.random() * absent.length)]
  const start = e.path[0]
  wipe(a)
  arrive(a, start, Math.atan2(e.path[1].x - start.x, e.path[1].z - start.z), (a) => soldier(a, e))
  return true
}

export function stepSquad(dt) {
  if (!squad.active) return
  squad.time += dt
  squad.lost += dt
  fly(dt)
  for (const a of [...targets]) {
    const p = a.patrol
    if (!p?.brain) continue
    if (p.gone) {
      squad.down++
      dismiss(a)
      onDown(a, true)
      continue
    }
    if (!a.fallen) continue
    lastStand(a, p, dt)
    if (!p.pooled && a.hp === 0 && p.downFor > 1.6 && a.parts[1].g.position.y < 0.5) {
      p.pooled = true
      pool(a.parts[1].g.position)
    }
    if (p.sinking != null) {
      p.sinking += dt
      sinkInto(a, dt * 0.45)
      if (p.sinking > 1.1) dismiss(a)
    }
  }
  if (!foe.alive || squad.time < squad.next) return
  const wanted = Math.min(rules.most, 2 + Math.floor(squad.down / 3))
  if (engaged().length < wanted) squad.next = squad.time + (reinforce() ? range(0.7, 1.6) : 0.4)
}
