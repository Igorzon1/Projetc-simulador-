// Dimensions in millimetres. Each row gives height, half-width, front,
// back, nose relief, bridge width and the corresponding line of the atlas.
// More rings at the eyelids, nostrils and lips, fewer under the hat.
import { PI, loft, mat, group } from './engine.js'
import { headVolume } from './headVolume.js'

// prettier-ignore
const profile = [
  [-118,  2,  68,  65,  0, 11, 549],
  [-115, 36,  94,  27,  0, 11, 534],
  [-106, 54, 102,   3,  0, 11, 511],
  [ -91, 69, 104, -23,  0, 11, 475],
  [ -79, 73, 102, -56,  0, 11, 445],
  [ -70, 75, 106, -73,  0, 11, 428],
  [ -66, 76, 105, -80,  0, 11, 417],
  [ -61, 77, 108, -85,  0, 11, 405],
  [ -48, 79, 106, -91,  0, 11, 373],
  [ -42, 80, 104, -94,  8, 13, 360],
  [ -38, 81, 103, -96, 21, 19, 349],
  [ -33, 82, 102, -98, 29, 19, 335],
  [ -28, 83, 101,-100, 28, 17, 321],
  [ -19, 85, 100,-102, 22, 14, 300],
  [ -10, 85,  98,-104, 17, 13, 278],
  [  -4, 84,  97,-105, 15, 12, 266],
  [   1, 84,  97,-106, 14, 12, 255],
  [   6, 84,  98,-107, 12, 13, 244],
  [  13, 85, 102,-108,  8, 14, 225],
  [  21, 86, 103,-109,  4, 15, 208],
  [  39, 87, 101,-108,  0, 15, 168],
  [  61, 85,  96,-105,  0, 15, 117],
  [  80, 77,  84, -95,  0, 15,  78],
  [  97, 62,  63, -76,  0, 15,  44],
  [ 111, 38,  39, -48,  0, 15,  24],
  [ 117,  1,   1,  -2,  0, 15,  16],
]
const bump = (x, width) => Math.exp(-(x * x) / (width * width))
const panel = [
  // Centre of face, vertical offset, width of jaw, breadth of nose.
  [326, 0, 1.04, 1],
  [945, -4, 0.97, 1.17],
  [324, 634, 1, 1.03],
  [950, 635, 1.02, 0.96],
]
const atlas = mat(0xffffff, 'faces', 1.06, 4, 0.023)
function mapPanel(geometry, coords) {
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, coords[2 * i] / 1254, 1 - coords[2 * i + 1] / 1254)
}

export function portrait(parent, id, hair) {
  const root = group(parent)
  const player = id === 3
  if (player) {
    root.rotation.y = PI
    root.position.set(0, -0.044, -0.008)
    root.scale.set(1.05, 1.01, 1.03)
  }
  const [cx, cy, jaw, nose] = panel[id]
  const coords = []
  const sides = 64
  const skull = loft(root, atlas, profile, sides, 1, (_, a, i) => {
    const [y, width, front, back, bridge, radius, line] = profile[i]
    const facing = -Math.cos(a)
    const side = Math.sin(a)
    // Pack extra samples near the centre line, where the nose turns.
    const t = side * (0.67 + 0.33 * side * side)
    const x = width * t * (1 + (jaw - 1) * bump(y + 83, 43))
    const d = Math.abs(x)
    const z0 = (front + back) / 2
    let z = z0 + (front - z0) * Math.sign(facing) * (1 - t * t) ** 0.38
    let v = y
    if (facing > 0) {
      z += bridge * bump(d, radius * nose)
      z += 7 * bump(d - 18 * nose, 6) * bump(y + 36, 6)
      z += 5 * bump(d - 50, 20) * bump(y + 21, 15)
      z -= 6 * bump(d - 36, 18) * bump(y - 3, 10)
      z += 3.8 * bump(d - 36, 13) * bump(y - 1, 4)
      z += 3 * bump(d - 37, 24) * bump(y - 15, 7)
      z -= 4 * bump(d - 41, 14) * bump(y + 60, 26)
    }
    // Lift the underside of the jaw toward the ear.
    v += (1 - facing) * 14 * bump(y + 105, 35)
    // Leave UV space for the temples instead of stretching the last
    // column of a frontal projection across the whole cheek.
    const u = (2.16 - 0.61 * t * t) * x + 0.29 * width * (1 - facing) ** 2 * Math.sign(side)
    const col = facing >= 0 ? u : Math.sign(side) * (width * (1.84 - 0.5 * facing * facing))
    coords.push(cx + col, cy + line)
    return [x / 1000, v / 1000, z / 1000]
  })
  mapPanel(skull.geometry, coords)
  if (!player) parent.headVolume = headVolume(id, skull.geometry, sides)
  if (!player)
    for (const sign of [-1, 1]) {
      const uv = []
      const ear = loft(
        root,
        atlas,
        [
          [-0.058, 0.001, 0.003],
          [-0.054, 0.008, 0.011],
          [-0.045, 0.011, 0.015],
          [-0.018, 0.014, 0.02],
          [0.001, 0.012, 0.018],
          [0.007, 0.007, 0.012],
          [0.009, 0.001, 0.002],
        ],
        12,
        1,
        ([x, y, z], a, i) => {
          uv.push(cx + sign * (183 - 10 * Math.cos(a)), cy + [365, 355, 343, 305, 273, 266, 263][i])
          return [x + sign * (0.086 + 0.12 * y - 0.17 * z), y, z - 0.005 + 0.18 * y]
        },
      )
      mapPanel(ear.geometry, uv)
    }
  // A single tapered shell follows the hairline, including behind the ears.
  // Interpolate the same sections as the skull to avoid gaps at the nape.
  const hairProfile = [0, 0.025, 0.12, 0.26, 0.46, 0.68, 0.86, 1].map((t) => [t, 1, 1])
  loft(root, hair, hairProfile, 48, 1, ([, t], a, i) => {
    const c = Math.cos(a)
    const jitter = (id === 1 ? 1 : 2.2) * Math.sin(a * 17 + i * 0.4)
    const hairline = Math.max(-76, Math.min(62, -25 - 195 * c)) + jitter
    const y = hairline + t * (117 - hairline)
    const j = profile.findIndex((row) => row[0] >= y - 1e-6)
    const lo = profile[j - 1],
      hi = profile[j]
    const f = (y - lo[0]) / (hi[0] - lo[0])
    const sample = (n) => lo[n] + (hi[n] - lo[n]) * f
    const pad = i === 0 ? -4 : (7 + jitter * 0.45) * (1 - t * t)
    const side = Math.sin(a)
    const mid = (sample(2) + sample(3)) * 0.5
    const depth = (sample(2) - mid + pad) * Math.sign(c) * Math.abs(c) ** 0.76
    return [((sample(1) + pad) * side) / 1000, (y + t * 2.5) / 1000, (mid - depth) / 1000]
  })
}
