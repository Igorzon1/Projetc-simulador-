// Trades picture resolution for speed. The share goes from 1, every pixel,
// down to a floor. It only changes how sharp the picture is, never the game.
export const LEVELS = { high: 1, medium: 0.75, low: 0.55 }
const clamp = (x, low, high) => Math.min(high, Math.max(low, x))
const SLOW = 1 / 48,
  VERY_SLOW = 1 / 28,
  FAST = 1 / 57,
  GOAL = 1 / 58,
  WINDOW = 0.5
export function createPacer() {
  return {
    share: 1,
    skip: 6,
    time: 0,
    frames: 0,
    worst: 0,
    // Raising: how long it has been fast, and how long that has to last.
    steady: 0,
    patience: 3,
    sinceRaise: Infinity,
    below: 1,
    // Lowering: the step being judged, and the rest after a useless one.
    tried: null,
    hold: 0,
    rest: 15,
  }
}
function change(p, share) {
  p.share = share
  // The first frames at a new size also pay for the new buffers.
  p.skip = 3
  p.steady = 0
}
function lower(p, mean, least) {
  if (p.sinceRaise < 4) {
    // The last step up was too much. Wait longer before the next one.
    p.patience = Math.min(60, p.patience * 2)
    p.sinceRaise = Infinity
    return change(p, p.below)
  }
  if (p.tried) {
    const fewer = 1 - (p.share / p.tried.share) ** 2,
      faster = 1 - mean / p.tried.mean,
      back = p.tried.share
    p.tried = null
    if (faster < fewer * 0.35) {
      // Something else is the limit, such as the processor or a screen
      // capped at 30. Losing more detail would not pay off.
      p.hold = p.rest
      p.rest = Math.min(120, p.rest * 2)
      return change(p, back)
    }
  }
  const slow = mean > VERY_SLOW,
    floor = Math.max(least, slow ? 0 : 0.7)
  if (p.share <= floor + 0.005) return
  p.tried = { share: p.share, mean }
  change(p, Math.max(floor, p.share * clamp(Math.sqrt(GOAL / mean), slow ? 0.7 : 0.8, 0.94)))
}
// Call once for each frame drawn right after another one, with the seconds
// between them. `least` is the smallest share this screen can use.
export function pace(p, delta, least = 0.5) {
  if (p.skip > 0) {
    p.skip--
    return p.share
  }
  p.time += delta
  p.frames++
  p.worst = Math.max(p.worst, delta)
  if (p.time < WINDOW || p.frames < 6) return p.share
  // A single hitch says nothing about the resolution.
  const mean = (p.time - p.worst) / (p.frames - 1),
    span = p.time
  p.time = p.frames = p.worst = 0
  p.hold = Math.max(0, p.hold - span)
  p.sinceRaise += span
  if (mean > SLOW) {
    p.steady = 0
    if (p.hold === 0 || p.sinceRaise < 4) lower(p, mean, least)
    return p.share
  }
  p.tried = null
  if (mean < FAST && p.share < 1) {
    p.steady += span
    if (p.steady >= p.patience) {
      p.sinceRaise = 0
      p.below = p.share
      change(p, p.share > 0.94 ? 1 : p.share * 1.08)
    }
  } else p.steady = 0
  return p.share
}
