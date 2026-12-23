// The people who attack wear a single skin over the sixteen bones, made from a
// generated model. The video card bends it, so there are no gaps at the
// joints and each one is a single drawing. Bullets never look at the skin:
// they look at plain copies of its pieces, one for each bone, as they do with
// everyone else. docs/CONTEXTO.md tells how the two files in assets were made.
import { T, v, mat, mesh, sliced } from './engine.js'
import { headOf } from './headVolume.js'

const BONES = 16
// Left and right are the same numbers six apart. See people.js.
const other = (i) => (i < 4 ? i : i < 10 ? i + 6 : i - 6)
// Three faces stand side by side at the bottom of the picture.
const FACES = { top: 208 / 1024, step: 320 / 1024 }
// Dyes for the uniform, in the order in which the squad is made.
const DYES = [0xf2f2ea, 0xffe2b4, 0xc3d0e4, 0xb3b795, 0xffcf96, 0xaab4c4]
// Seen from inside as well: a bullet that slips in at a bent joint still stops.
const hidden = new T.MeshBasicMaterial({ visible: false, side: T.DoubleSide })

// Everything is written one after the other: how many corners and how many
// numbers in the triangles, the box that contains it, and then the lists.
function open(text) {
  const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)),
    head = new DataView(bytes.buffer),
    count = head.getUint32(0, true),
    length = head.getUint32(4, true),
    box = Array.from({ length: 6 }, (_, i) => head.getFloat32(8 + i * 4, true))
  let at = 32
  const take = (Type, n) => {
    const list = new Type(bytes.buffer, at, n)
    at = (at + list.byteLength + 3) & ~3
    return list
  }
  const packed = take(Uint16Array, count * 3)
  return {
    count,
    position: Float32Array.from(packed, (x, i) => box[i % 3] + (x / 65535) * box[3 + (i % 3)]),
    uv: Float32Array.from(take(Uint16Array, count * 2), (x) => x / 65535),
    normal: take(Int8Array, count * 4),
    bone: take(Uint8Array, count * 4),
    weight: take(Uint8Array, count * 4),
    index: take(Uint16Array, length),
  }
}
// Whoever stands with the other foot forward is the same person in a mirror.
function mirrored(m) {
  const flip = (list, n) => list.map((x, i) => (i % n ? x : -x))
  return {
    ...m,
    position: flip(m.position, 3),
    normal: flip(m.normal, 4),
    bone: m.bone.map(other),
    index: m.index.map((_, i, all) => all[i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i]),
  }
}
let plain = null,
  reflected = null
function shape(mirror) {
  plain ??= open(MODELS.soldier)
  if (!mirror) return plain
  return (reflected ??= mirrored(plain))
}

const skins = []
function skin(id) {
  if (skins[id]) return skins[id]
  const m = shape(id === 2),
    geo = new T.BufferGeometry(),
    uv = m.uv.slice()
  for (let i = 0; i < uv.length; i += 2) if (uv[i + 1] < FACES.top) uv[i] += id * FACES.step
  geo.setAttribute('position', new T.BufferAttribute(m.position, 3))
  geo.setAttribute('normal', new T.BufferAttribute(m.normal, 4, true))
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
  geo.setAttribute('skinIndex', new T.BufferAttribute(m.bone, 4))
  geo.setAttribute('skinWeight', new T.BufferAttribute(m.weight, 4, true))
  geo.setIndex(new T.BufferAttribute(m.index, 1))
  return (skins[id] = geo)
}
// The piece of the skin that moves with each bone, seen from the bone. Near a
// joint a triangle belongs to every bone that pulls on it, however little, so
// the pieces overlap and a bent knee leaves no hole.
const pieces = []
function piece(id, bone, inverse) {
  const list = (pieces[id] ??= [])
  if (list[bone]) return list[bone]
  const m = shape(id === 2),
    renamed = new Map(),
    position = [],
    index = [],
    p = v()
  const share = (i) => {
    let w = 0
    for (let k = i * 4; k < i * 4 + 4; k++) if (m.bone[k] === bone) w += m.weight[k]
    return w / 255
  }
  for (let i = 0; i < m.index.length; i += 3) {
    const corners = [m.index[i], m.index[i + 1], m.index[i + 2]]
    if (corners.reduce((sum, c) => sum + share(c), 0) < 0.3) continue
    for (const c of corners) {
      if (!renamed.has(c)) {
        renamed.set(c, renamed.size)
        position.push(...p.fromArray(m.position, c * 3).applyMatrix4(inverse))
      }
      index.push(renamed.get(c))
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setIndex(index)
  return (list[bone] = geo)
}

let made = 0
// `a` has just been made and still stands in the pose of the model. Gives each
// part the piece that bullets find, and `a.skin`, which is what is seen.
export function enrol(a) {
  const bones = a.parts.map((o) => o.g)
  const inverses = bones.map((g) => {
    g.updateMatrix()
    return g.matrix.clone().invert()
  })
  a.parts.forEach((o, i) => {
    o.uniform = new T.Group()
    const part = mesh(o.uniform, piece(a.id, i, inverses[i]), hidden)
    part.matrixAutoUpdate = false
    sliced(part)
    part.userData.slice?.()
  })
  a.parts[0].uniform.headVolume = headOf(a.id)
  const cloth = mat(DYES[made++ % DYES.length], 'soldier', 1.3, 4, 0.03)
  cloth.defines.DYED = 1
  const o = (a.skin = new T.SkinnedMesh(skin(a.id), cloth))
  o.bind(new T.Skeleton(bones, inverses), new T.Matrix4())
  o.matrixAutoUpdate = false
  o.layers.enable(1)
  // Follows the hip. Arms and legs never get further than this.
  o.boundingSphere = new T.Sphere(bones[3].position, 1.35)
}
