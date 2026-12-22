// The player's health in the yard, what counts as being hit, and how the
// screen tells about it.
import { v, clamp } from './engine.js'
import { sound } from './effects.js'

const $ = (id) => document.getElementById(id)
const FULL = 100,
  // Seconds without being hit before it comes back, and how fast.
  REST = 4.2,
  HEAL = 21
export const me = {
  at: v(),
  top: 1.78,
  pace: 0,
  hp: FULL,
  alive: true,
  since: 99,
  onFall: () => {},
  // A bullet goes from `a` to `b`. Head, trunk and legs, as wide as the figure.
  struck(a, b) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      t = clamp(((me.at.x - a.x) * dx + (me.at.z - a.z) * dz) / Math.max(1e-9, dx * dx + dz * dz), 0, 1)
    const point = v().lerpVectors(a, b, t),
      off = Math.hypot(point.x - me.at.x, point.z - me.at.z)
    if (point.y < 0 || point.y > me.top) return null
    const part = point.y > me.top - 0.26 ? 'head' : point.y < me.top * 0.46 ? 'leg' : 'body'
    return off < { head: 0.12, body: 0.23, leg: 0.19 }[part] ? { point, part } : null
  },
  hurt(damage, hit, shot) {
    if (!me.alive) return
    me.hp = Math.max(0, me.hp - damage * { head: 1.5, body: 1, leg: 0.7 }[hit.part])
    me.since = 0
    pain = 1
    point(shot.from)
    sound('hurt')
    if (me.hp > 0) return
    me.alive = false
    me.onFall(hit, shot.dir)
  },
}
export function resetVitals() {
  Object.assign(me, { hp: FULL, alive: true, since: 99 })
  pain = 0
  for (const m of marks) m.life = 0
  shown = {}
}
export function heal(dt) {
  me.since += dt
  if (me.alive && me.hp < FULL && me.since > REST) me.hp = Math.min(FULL, me.hp + HEAL * dt)
}

// Marks around the crosshair, one for each shooter.
const marks = Array.from({ length: 4 }, () => ({ life: 0, from: v(), el: null }))
let pain = 0,
  shown = {}
function point(from) {
  let m = marks.find((m) => m.life > 0 && m.from.distanceTo(from) < 2)
  m ??= marks.reduce((a, b) => (b.life < a.life ? b : a))
  m.life = 1.5
  m.from.copy(from)
}
const write = (key, value, fn) => {
  if (shown[key] === value) return
  shown[key] = value
  fn(value)
}
export function showVitals(dt, yaw) {
  pain = Math.max(0, pain - dt * 2.4)
  write('hp', Math.ceil(me.hp), (hp) => {
    $('vitalBar').style.transform = 'scaleX(' + hp / FULL + ')'
    $('vitalText').textContent = hp
    $('vital').classList.toggle('low', hp <= 35)
  })
  const wounded = clamp((62 - me.hp) / 62, 0, 1)
  write('pain', Math.round(100 * Math.min(1, 0.72 * wounded + 0.5 * pain)), (x) => {
    $('pain').style.opacity = x / 100
    $('pain').style.visibility = x ? 'visible' : 'hidden'
  })
  marks.forEach((m, i) => {
    m.life = Math.max(0, m.life - dt)
    m.el ??= $('danger').children[i]
    const strength = Math.round(20 * Math.min(1, m.life * 1.6))
    write('mark' + i, strength, (x) => {
      m.el.style.opacity = x / 20
    })
    if (!strength) return
    const dx = m.from.x - me.at.x,
      dz = m.from.z - me.at.z
    const right = dx * Math.cos(yaw) - dz * Math.sin(yaw),
      ahead = -dx * Math.sin(yaw) - dz * Math.cos(yaw)
    m.el.style.transform = 'rotate(' + Math.atan2(right, ahead).toFixed(3) + 'rad)'
  })
}
