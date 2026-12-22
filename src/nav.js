// Where people can walk, hide and shoot from in the active place. Everything
// is worked out from the boxes that also stop the player and the bullets.
import { v, clamp } from './engine.js'
import { here } from './place.js'

const CELL = 0.4,
  // Room for the shoulders beside an obstacle.
  RADIUS = 0.36,
  // Up to this height people shoot over the top.
  LOW = 1.3
let boxes = [],
  spots = [],
  wide = 0,
  deep = 0,
  open = null,
  floor = null

function read(place) {
  boxes = []
  const add = (x, y, z, w, h, d) =>
    boxes.push({
      x0: x - w / 2,
      x1: x + w / 2,
      y0: y - h / 2,
      y1: y + h / 2,
      z0: z - d / 2,
      z1: z + d / 2,
    })
  for (const b of place.solids) add(b.x, b.y, b.z, b.w, b.h, b.d)
  for (const { body } of place.movables) {
    if (!body) continue
    if (body.aabbNeedsUpdate) body.updateAABB()
    const { lowerBound: a, upperBound: b } = body.aabb
    boxes.push({ x0: a.x, x1: b.x, y0: a.y, y1: b.y, z0: a.z, z1: b.z })
  }
}
const low = (b) => b.y0 < 1.7
// Loose barrels and boxes move, so this is called again now and then.
export function survey(place = here) {
  read(place)
  floor = place.floor
  wide = Math.floor((floor.maxX - floor.minX) / CELL) + 1
  deep = Math.floor((floor.maxZ - floor.minZ) / CELL) + 1
  open = new Uint8Array(wide * deep).fill(1)
  for (const b of boxes) {
    if (!low(b)) continue
    const i0 = Math.max(0, Math.ceil((b.x0 - RADIUS - floor.minX) / CELL)),
      i1 = Math.min(wide - 1, Math.floor((b.x1 + RADIUS - floor.minX) / CELL)),
      j0 = Math.max(0, Math.ceil((b.z0 - RADIUS - floor.minZ) / CELL)),
      j1 = Math.min(deep - 1, Math.floor((b.z1 + RADIUS - floor.minZ) / CELL))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) open[j * wide + i] = 0
  }
  spots = shelters()
}
export function free(x, z, r = RADIUS) {
  if (x < floor.minX || x > floor.maxX || z < floor.minZ || z > floor.maxZ) return false
  for (const b of boxes)
    if (low(b) && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return false
  return true
}
// Whether the segment crosses a box grown by `r` on the floor plan.
function crosses(b, ax, ay, az, dx, dy, dz, r) {
  let a = 0,
    e = 1
  if (Math.abs(dx) < 1e-7) {
    if (ax < b.x0 - r || ax > b.x1 + r) return false
  } else {
    const p = (b.x0 - r - ax) / dx,
      q = (b.x1 + r - ax) / dx
    a = Math.max(a, Math.min(p, q))
    e = Math.min(e, Math.max(p, q))
  }
  if (Math.abs(dz) < 1e-7) {
    if (az < b.z0 - r || az > b.z1 + r) return false
  } else {
    const p = (b.z0 - r - az) / dz,
      q = (b.z1 + r - az) / dz
    a = Math.max(a, Math.min(p, q))
    e = Math.min(e, Math.max(p, q))
  }
  if (a > e) return false
  if (Math.abs(dy) < 1e-7) return ay > b.y0 && ay < b.y1
  const p = (b.y0 - ay) / dy,
    q = (b.y1 - ay) / dy
  return Math.max(a, Math.min(p, q)) <= Math.min(e, Math.max(p, q))
}
// A clear line between two points, for looking and for shooting.
export function sight(a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z
  for (const o of boxes) if (crosses(o, a.x, a.y, a.z, dx, dy, dz, 0)) return false
  return true
}
// A straight walk without touching anything.
export function straight(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  for (const o of boxes)
    if (low(o) && crosses(o, a.x, o.y0 + 0.01, a.z, dx, 0, dz, RADIUS - 0.02)) return false
  return true
}

const cellOf = (p) => [
  clamp(Math.round((p.x - floor.minX) / CELL), 0, wide - 1),
  clamp(Math.round((p.z - floor.minZ) / CELL), 0, deep - 1),
]
// The closest open cell, for someone leaning on an obstacle.
function nearest(p) {
  const [i, j] = cellOf(p)
  for (let r = 0; r < 6; r++) {
    let best = -1,
      least = Infinity
    for (let b = -r; b <= r; b++)
      for (let a = -r; a <= r; a++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue
        const x = i + a,
          z = j + b
        if (x < 0 || z < 0 || x >= wide || z >= deep || !open[z * wide + x]) continue
        const d = Math.hypot(floor.minX + x * CELL - p.x, floor.minZ + z * CELL - p.z)
        if (d < least) {
          least = d
          best = z * wide + x
        }
      }
    if (best >= 0) return best
  }
  return -1
}
const steps = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
]
// A* over the cells, then the corners that aren't needed are dropped.
// `avoid` makes cells near a point cost more, so nobody runs past the player.
export function route(from, to, avoid = null) {
  if (straight(from, to) && !(avoid && passes(from, to, avoid, 3))) return [to.clone()]
  const start = nearest(from),
    goal = nearest(to)
  if (start < 0 || goal < 0) return null
  const cost = new Float32Array(open.length).fill(Infinity),
    came = new Int32Array(open.length).fill(-1),
    done = new Uint8Array(open.length),
    gx = goal % wide,
    gz = (goal / wide) | 0
  // Binary heap of [estimate, cell].
  const heap = [[0, start]]
  const push = (n) => {
    let i = heap.push(n) - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (heap[p][0] <= heap[i][0]) break
      ;[heap[p], heap[i]] = [heap[i], heap[p]]
      i = p
    }
  }
  const pop = () => {
    const top = heap[0],
      last = heap.pop()
    if (heap.length) {
      heap[0] = last
      for (let i = 0; ; ) {
        let k = 2 * i + 1
        if (k >= heap.length) break
        if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++
        if (heap[i][0] <= heap[k][0]) break
        ;[heap[i], heap[k]] = [heap[k], heap[i]]
        i = k
      }
    }
    return top
  }
  cost[start] = 0
  while (heap.length) {
    const [, c] = pop()
    if (done[c]) continue
    if (c === goal) break
    done[c] = 1
    const x = c % wide,
      z = (c / wide) | 0
    for (const [a, b] of steps) {
      const i = x + a,
        j = z + b
      if (i < 0 || j < 0 || i >= wide || j >= deep) continue
      const n = j * wide + i
      if (!open[n] || done[n] || (a && b && !(open[z * wide + i] && open[j * wide + x]))) continue
      let w = a && b ? 1.414 : 1
      if (avoid) {
        const near = Math.hypot(floor.minX + i * CELL - avoid.x, floor.minZ + j * CELL - avoid.z)
        if (near < 5) w += (5 - near) * 1.6
      }
      const g = cost[c] + w
      if (g >= cost[n]) continue
      cost[n] = g
      came[n] = c
      push([g + Math.hypot(i - gx, j - gz), n])
    }
  }
  if (came[goal] < 0 && goal !== start) return null
  const line = [to.clone()]
  for (let c = came[goal]; c >= 0 && c !== start; c = came[c])
    line.push(v(floor.minX + (c % wide) * CELL, 0, floor.minZ + ((c / wide) | 0) * CELL))
  line.reverse()
  const path = []
  let at = from
  for (let i = 0; i < line.length; ) {
    let k = i
    while (
      k + 1 < line.length &&
      straight(at, line[k + 1]) &&
      !(avoid && passes(at, line[k + 1], avoid, 2.5))
    )
      k++
    path.push((at = line[k]))
    i = k + 1
  }
  return path
}
// Whether the walk from a to b comes within `r` of a point.
export function passes(a, b, p, r) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / Math.max(1e-6, dx * dx + dz * dz), 0, 1)
  return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) < r
}

// Places right beside something at least waist high.
function shelters() {
  const list = []
  for (const b of boxes) {
    if (b.y0 > 0.3 || b.y1 < 0.95 || Math.max(b.x1 - b.x0, b.z1 - b.z0) < 0.8) continue
    // Whoever ducks behind something low also leans forward.
    const around = b.y1 < LOW ? 0.76 : 0.52
    const edge = (length) => {
      const n = Math.max(1, Math.round(length / 0.8))
      return Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * Math.max(0.1, length - 0.3))
    }
    const mx = (b.x0 + b.x1) / 2,
      mz = (b.z0 + b.z1) / 2
    for (const s of [-1, 1]) {
      for (const k of edge(b.x1 - b.x0))
        list.push({ x: mx + k, z: s < 0 ? b.z0 - around : b.z1 + around, nx: 0, nz: s, b })
      for (const k of edge(b.z1 - b.z0))
        list.push({ x: s < 0 ? b.x0 - around : b.x1 + around, z: mz + k, nx: s, nz: 0, b })
    }
  }
  return list.filter((s) => free(s.x, s.z, RADIUS))
}
export const shelterCount = () => spots.length

const EYES = 1.5,
  CHEST = 1.18,
  // Height of a shouldered weapon, standing.
  GUN = 1.4
// How one of those places works against someone standing at `foe`: null if it
// doesn't hide, otherwise where to come out to shoot. Low cover is shot over,
// tall cover from beside it.
export function cover(s, foe) {
  const dx = foe.x - s.x,
    dz = foe.z - s.z
  // The obstacle has to be on the side of the danger.
  if (dx * s.nx + dz * s.nz > -0.35 * Math.hypot(dx, dz)) return null
  // Behind low cover they duck. Tall cover has to hide them on their feet.
  const eyes = v(foe.x, EYES, foe.z)
  if (sight(eyes, v(s.x, s.b.y1 < LOW ? 0.8 : 1.45, s.z))) return null
  const chest = v(foe.x, CHEST, foe.z)
  if (s.b.y1 < LOW)
    return sight(v(s.x, GUN, s.z), chest)
      ? { at: s, x: s.x, z: s.z, out: v(s.x, 0, s.z), over: true }
      : null
  for (const away of [0.55, 0.85, 1.15])
    for (const k of [-1, 1]) {
      const out = v(s.x + s.nz * away * k, 0, s.z + s.nx * away * k)
      if (free(out.x, out.z) && sight(v(out.x, GUN, out.z), chest))
        return { at: s, x: s.x, z: s.z, out, over: false }
    }
  return null
}
export const places = () => spots
