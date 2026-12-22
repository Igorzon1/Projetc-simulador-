import { T, v } from './engine.js'

// Keep only the local positions and indices of the face, before batching
// with ears, hair or headwear. One shared lookup per portrait. Nearby
// triangles in the loft share a small box, so most are skipped at contact.
const heads = []
const block = 32 * 3
const ray = new T.Ray(),
  a = v(),
  b = v(),
  c = v(),
  point = v()
export function headVolume(id, geometry, sides) {
  if (heads[id]) return heads[id]
  const positions = geometry.attributes.position
  // The rendered loft duplicates its UV seam and leaves a narrow opening
  // at each pole. Close both in the lookup only, including axial shots.
  const stride = sides + 1
  const source = geometry.index.array
  const indices = new Uint16Array(source.length + 6 * (sides - 2))
  for (let i = 0; i < source.length; i++) {
    const j = source[i]
    indices[i] = j % stride === sides ? j - sides : j
  }
  let next = source.length
  for (const base of [0, positions.count - stride]) {
    for (let i = 1; i < sides - 1; i++) {
      indices[next++] = base
      indices[next++] = base + i
      indices[next++] = base + i + 1
    }
  }
  const boxes = []
  for (let start = 0; start < indices.length; start += block) {
    const box = new T.Box3()
    const end = Math.min(start + block, indices.length)
    for (let i = start; i < end; i++) box.expandByPoint(point.fromBufferAttribute(positions, indices[i]))
    boxes.push(box.expandByScalar(1e-6))
  }
  heads[id] = { positions, indices, boxes }
  return heads[id]
}

// For those who hide the same head under a helmet.
export const headOf = (id) => heads[id]

// Measure both crossings on the same line, even when the first visible
// contact is an ear. No extra scene raycast or projectile penetration.
export function headSpan({ positions, indices, boxes }, at, way) {
  ray.direction.copy(way)
  ray.origin.copy(at).addScaledVector(way, -at.dot(way) - 0.25)
  let first = Infinity,
    last = -Infinity
  for (let k = 0; k < boxes.length; k++) {
    if (!ray.intersectsBox(boxes[k])) continue
    const end = Math.min((k + 1) * block, indices.length)
    for (let i = k * block; i < end; i += 3) {
      a.fromBufferAttribute(positions, indices[i])
      b.fromBufferAttribute(positions, indices[i + 1])
      c.fromBufferAttribute(positions, indices[i + 2])
      if (!ray.intersectTriangle(a, b, c, false, point)) continue
      const t = point.dot(way)
      first = Math.min(first, t)
      last = Math.max(last, t)
    }
  }
  return Math.max(0, last - first)
}
