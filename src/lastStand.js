// Someone wounded on the floor who still has a pistol at the hip. What the
// hand does is apart from the posture, see downed.js: it draws little by
// little, points at the player and gets tired. In the training that is all.
// Whoever attacks decides in enemy.js when to pull the trigger.
import { v, clamp, mix } from './engine.js'
import { range } from './balance.js'
import { targets, drawSidearm } from './physics.js'
import { gripSide, offHand } from './people.js'
import { grip, strength, off, farthest } from './downed.js'

// The strength it takes to hold a pistol up from the floor.
const HOLD = 0.24
// A wound in the back takes the arms away too. Otherwise one good arm is
// enough, and then it is the one that shoots.
export function canDraw(a) {
  if (!a.patrol || a.mercy || a.hurt.back || strength(a) < HOLD) return false
  if (a.weapon.small) return !a.weapon.loose && !a.hurt[gripSide(a) < 0 ? 'armL' : 'armR']
  return !(a.hurt.armL && a.hurt.armR)
}
// Advances the hand of `a`. `mark` is where it points and `calm` tells that
// there is nothing to point at right now.
export function holdOut(a, dt, mark, calm = false) {
  const g = a.ground
  if (!g?.key || a.hp <= 0) return null
  if (!a.hold) {
    if (g.moving || !canDraw(a)) return null
    // Pain first, then the idea.
    g.idea ??= range(0.25, 1.15) * mix(1.5, 0.8, strength(a))
    g.idea -= dt
    if (g.idea > 0) return null
    if (!a.weapon.small) drawSidearm(a)
    a.hold = grip(a)
    a.hold.mark.copy(mark)
  }
  const h = a.hold,
    power = strength(a),
    slow = offHand(a)
  h.mark.lerp(mark, 1 - Math.exp(-dt * (slow ? 3 : 5)))
  h.kick *= Math.exp(-dt * 13)
  if (!g.moving) h.draw = Math.min(1, h.draw + (dt * mix(0.6, 1.05, power)) / (slow ? 2.3 : 1.35))
  h.level = clamp(h.level + (h.draw > 0.44 && !g.moving ? dt * 2.6 : -dt * 3), 0, 1)
  h.look = clamp(h.look + (h.draw > 0.35 && !calm ? dt * 1.8 : -dt), 0, 1)
  // An arm can't stay up for long.
  h.tired = clamp(h.tired + (h.aim > 0.5 ? dt / mix(3.5, 10, power) : -dt / 2.4), 0, 1)
  if (h.tired === 1) h.resting = true
  else if (h.tired < 0.12) h.resting = false
  const ready = h.draw === 1 && !g.moving && !h.resting && !calm && h.room !== false
  const up = ready && Math.abs(off(a, g)) < farthest(g.posture)
  if (!h.aim) h.over = 0
  h.aim = clamp(h.aim + dt * (up ? (slow ? 0.9 : 1.7) : -2), 0, 1)
  return h
}

// In the training they never shoot.
export function trainees(dt, player) {
  for (const a of targets) {
    if (!a.fallen || !a.hp || !a.patrol || a.patrol.brain) continue
    // Only who can draw minds where the player is.
    a.threat = canDraw(a) ? player : null
    holdOut(a, dt, v(player.x, 1.2, player.z))
  }
}
