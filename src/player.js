import { longGun } from './longGun.js'
import { human } from './people.js'
import {
  T,
  hero,
  v,
  PI,
  half,
  mesh,
  mat,
  cyl,
  sphere,
  plane,
  group,
  line,
  box,
  loft,
  batch,
  paint,
  halo,
  rand,
  clamp,
  mix,
  cast,
  shadow,
} from './engine.js'
const fabric = (c, p = 0.12) => mat(c, 'cloth', 1.95, 4, p)
const leather = (c, p = 0.12) => mat(c, 'grain', 1.41, 4, p)
const metal = (c, p = 0.55) => mat(c, 'steel', 1.18, 4, p)
const shirt = fabric(0x447379),
  trim = fabric(0x294c50),
  stitch = fabric(0xa9a586),
  cap = fabric(0xe1ceb0),
  capshade = fabric(0x94836c),
  skin = leather(0xb8744d, 0.09),
  skin2 = leather(0x955739, 0.06),
  hair = leather(0x251d19, 0.02),
  locks = leather(0x3d3025, 0.04),
  vest = fabric(0x202527),
  web = fabric(0x383c3b),
  strap = fabric(0x484942),
  plastic = leather(0x14191a, 0.17),
  rubber = leather(0x151819, 0.05),
  ear = leather(0x474f49, 0.22),
  dark = metal(0x22272a, 0.24),
  steel = metal(0x485156),
  silver = metal(0x848989),
  glove = leather(0x262729, 0.07),
  ochre = leather(0xe28635, 0.18)
// The figure faces -Z. The spine turns at the waist and carries the head
// and torso. Limbs and weapon are posed in the space of the whole figure.
const WAIST = 0.98,
  pelvis = group(hero),
  spine = group(hero, 0, WAIST, 0),
  body = group(spine, 0, 1.73 - WAIST, 0),
  REST = v(0, -0.093, -0.012),
  head = group(body, REST.x, REST.y, REST.z),
  gun = group(hero),
  support = group(gun),
  slide = group(gun),
  bang = group(gun)
export const barrelTip = group(gun, 0, 0.073, -0.199),
  shellOrigin = group(gun, 0.015, 0.079, -0.076)
let flame, glow, clip
function sew(g, m, points, width = 0.001) {
  return line(g, m, points, width, 24, false, 5)
}
// The neck stays rooted in the collar and bends along its length. Only the
// top follows the head, which nods from just below the ears. Points are in
// the space of the head at rest.
const ROOT = v(0, -0.2, 0.026),
  NOD = v(0, -0.098, 0.018),
  soft = []
function supple(m) {
  const { position, normal } = m.geometry.attributes
  m.position.copy(REST)
  soft.push({ m, at: position.array.slice(), n: normal.array.slice() })
}
function bendNeck(turn) {
  const neck = new T.Quaternion().slerp(turn, 0.42)
  const shift = NOD.clone()
    .sub(ROOT)
    .applyQuaternion(neck)
    .add(ROOT)
    .sub(NOD.clone().applyQuaternion(turn))
  head.quaternion.copy(turn)
  head.position.copy(REST).add(shift)
  const a = v(),
    b = v()
  for (const { m, at, n } of soft) {
    const { position, normal } = m.geometry.attributes
    for (let i = 0; i < at.length; i += 3) {
      const w = ease((at[i + 1] + 0.225) / 0.135)
      a.fromArray(at, i)
      b.copy(a).applyQuaternion(turn).add(shift)
      a.lerp(b, w).toArray(position.array, i)
      a.fromArray(n, i)
      b.copy(a).applyQuaternion(turn)
      a.lerp(b, w).normalize().toArray(normal.array, i)
    }
    position.needsUpdate = normal.needsUpdate = true
  }
}
function hat() {
  // Neck, short hair, fitted cotton cap with stitched panels
  let h = head
  supple(
    loft(body, skin, [
      [-0.24, 0.097, 0.09, 0.028],
      [-0.215, 0.093, 0.087, 0.024],
      [-0.19, 0.089, 0.085, 0.019],
      [-0.16, 0.085, 0.082, 0.014],
      [-0.13, 0.081, 0.077, 0.021],
      [-0.103, 0.078, 0.074, 0.029],
      [-0.08, 0.079, 0.072, 0.02],
      [-0.054, 0.08, 0.07, 0.012],
    ]),
  )
  loft(
    h,
    skin,
    [
      [-0.147, 0.001, 0.002, -0.071],
      [-0.145, 0.044, 0.041, -0.076],
      [-0.117, 0.072, 0.072, -0.036],
      [-0.079, 0.085, 0.086, -0.023],
      [-0.04, 0.092, 0.106, -0.013],
      [0.016, 0.092, 0.103, -0.002],
      [0.068, 0.079, 0.091, 0],
      [0.105, 0.06, 0.07],
      [0.122, 0.001, 0.001],
    ],
    40,
    0.82,
  )
  loft(
    h,
    hair,
    [
      [-0.13, 0.071, 0.032, 0.061],
      [-0.108, 0.084, 0.061, 0.047],
      [-0.082, 0.092, 0.081, 0.032],
      [-0.024, 0.097, 0.101, 0.012],
      [0.042, 0.095, 0.099],
    ],
    52,
    1,
    ([x, y, z], a, i) => [x, y + (i < 3 ? 0.005 * Math.sin(a * 24) : 0), z],
  )
  for (let i = 0; i < 115; i++) {
    let a = rand() * 2.86 - 1.43
    let x = Math.sin(a) * 0.086,
      z = 0.024 + Math.cos(a) * 0.076,
      y = -0.056 - rand() * 0.054
    let lock = sphere(
      h,
      i % 6 == 1 ? locks : hair,
      x,
      y,
      z,
      0.008 + rand() * 0.006,
      0.032 + rand() * 0.012,
      0.014,
      9,
    )
    lock.rotation.set(0.085 + rand() * 0.3, 0, Math.sin(a) * 0.29 + rand() * 0.27 - 0.12)
  }
  let rings = [
    [-0.027, 0.108, 0.122],
    [-0.023, 0.112, 0.125],
    [-0.012, 0.111, 0.126],
    [0.029, 0.108, 0.123],
    [0.065, 0.102, 0.114],
    [0.087, 0.089, 0.099],
    [0.104, 0.064, 0.074],
    [0.118, 0.034, 0.039],
    [0.122, 0.004, 0.004],
  ]
  function hatpoint([y, w, d], a, i) {
    return [
      Math.sin(a) * w,
      y - (i < 3 ? 0.004 * Math.cos(a) : 0) + 0.002 * Math.sin(6 * a),
      -Math.cos(a) * d - 0.002,
    ]
  }
  loft(h, cap, rings, 72, 0.99, (p, a, i) => hatpoint(rings[i], a, i))
  for (let i = 0; i < 6; i++) {
    const a = (PI / 3) * i
    for (let j of [-0.021, 0.021])
      sew(
        h,
        capshade,
        rings.map((r, k) => hatpoint(r, a + j, k)),
        0.00088,
      )
    let o = cyl(
      h,
      capshade,
      Math.sin(a + 0.52) * 0.098,
      0.058,
      -Math.cos(a + 0.52) * 0.109,
      0.0046,
      0.004,
    )
    o.quaternion.setFromUnitVectors(
      v(0, 1, 0),
      v(Math.sin(a + 0.52), 0.22, -Math.cos(a + 0.52)).normalize(),
    )
  }
  cyl(h, capshade, 0, 0.123, 0, 0.01, 0.006)
  for (let j of [0, 0.005])
    sew(
      h,
      capshade,
      Array.from({ length: 24 }, (_, i) => hatpoint([-0.02 + j, 0.112, 0.1265], (PI * 2 * i) / 23, 1)),
      0.0008,
    )
  let aperture = sphere(h, hair, 0, -0.017, 0.121, 0.049, 0.034, 0.009)
  box(h, capshade, 0, -0.024, 0.13, 0.102, 0.017, 0.007, 0.002)
  box(h, cap, 0.003, -0.024, 0.134, 0.084, 0.012, 0.004, 0.001)
  box(h, metal(0x625846), 0.024, -0.024, 0.138, 0.014, 0.016, 0.004, 0.0015)
  for (let i = 0; i < 5; i++)
    sphere(h, plastic, -0.032 + i * 0.01, -0.024, 0.136, 0.0019, 0.0019, 0.0008, 8)
  const outline = new T.Shape()
  outline.moveTo(-0.104, -0.045)
  outline.lineTo(0.104, -0.045)
  outline.bezierCurveTo(0.126, -0.179, 0.052, -0.195, 0, -0.203)
  outline.bezierCurveTo(-0.052, -0.195, -0.126, -0.179, -0.104, -0.045)
  const bill = new T.ExtrudeGeometry(outline, {
    depth: 0.004,
    bevelEnabled: true,
    bevelThickness: 0.0017,
    bevelSize: 0.0014,
    bevelSegments: 3,
  })
  let a = bill.attributes.position
  for (let i = 0; i < a.count; i++)
    a.setZ(i, a.getZ(i) + 2.6 * a.getX(i) ** 2 - 0.1 * a.getY(i) + 0.016)
  bill.computeVertexNormals()
  mesh(h, bill, cap, 0, -0.004, 0).rotation.x = half
  face(h)
  // Ear defenders, yokes, coiled lead
  for (let s of [-1, 1]) {
    const e = group(h, s * 0.103, -0.047, 0.01)
    e.rotation.x = 0.152
    sphere(e, rubber, 0, 0, 0, 0.023, 0.066, 0.054)
    box(e, ear, s * 0.021, 0, 0, 0.041, 0.116, 0.098, 0.019)
    box(e, plastic, s * 0.041, 0.004, 0, 0.01, 0.081, 0.079, 0.005)
    box(e, ear, s * 0.047, 0.004, 0, 0.009, 0.069, 0.061, 0.004)
    for (let j = 0; j < 3; j++)
      box(e, plastic, s * 0.052, -0.009 + j * 0.011, -0.002, 0.002, 0.003, 0.035)
    for (let k of [-1, 1]) {
      cyl(e, steel, s * 0.023, -0.008, 0.051 * k, 0.008, 0.008).rotation.x = half
      line(
        e,
        dark,
        [
          [s * 0.024, -0.008, 0.054 * k],
          [s * 0.027, 0.024, k * 0.052],
          [s * 0.022, 0.071, 0.028 * k],
          [s * 0.024, 0.104, 0.021 * k],
        ],
        0.0038,
      )
    }
    box(e, plastic, s * 0.024, 0.101, 0, 0.018, 0.029, 0.069, 0.005)
    box(e, ochre, s * 0.031, 0.097, 0.012, 0.005, 0.006, 0.023)
    for (let k of [-1, 1])
      line(
        h,
        plastic,
        [
          [s * 0.123, 0.058, 0.021 * k],
          [s * 0.106, 0.105, 0.021 * k],
          [s * 0.072, 0.118, 0.021 * k],
          [0, 0.129, 0.021 * k],
        ],
        0.0052,
      )
    box(e, dark, s * 0.01, 0.015, -0.07, 0.012, 0.013, 0.069, 0.004)
  }
  line(
    h,
    web,
    [
      [-0.106, 0.084, 0],
      [-0.063, 0.11, 0],
      [0, 0.125, 0],
      [0.063, 0.11, 0],
      [0.106, 0.084, 0],
    ],
    0.021,
    24,
    false,
    12,
  )
  const cord = line(
    body,
    plastic,
    [
      [0.113, -0.086, 0.035],
      [0.118, -0.136, 0.088],
      [0.091, -0.173, 0.126],
      [0.04, -0.19, 0.143],
      [0.012, -0.24, 0.187],
    ],
    0.0042,
    24,
  )
  supple(cord)
  batch(head)
}
// The old framing never showed the front of the head.
function face(h) {
  loft(
    h,
    skin,
    [
      [-0.078, 0.013, 0.012, -0.108],
      [-0.068, 0.019, 0.019, -0.111],
      [-0.052, 0.013, 0.017, -0.108],
      [-0.016, 0.01, 0.01, -0.1],
    ],
    16,
  )
  loft(
    h,
    hair,
    [
      [-0.161, 0.012, 0.012, -0.075],
      [-0.147, 0.053, 0.055, -0.069],
      [-0.117, 0.077, 0.083, -0.036],
      [-0.093, 0.087, 0.09, -0.023],
      [-0.066, 0.09, 0.084, -0.015],
    ],
    32,
    0.84,
    ([x, y, z], a, i) => [x, y + (i === 4 ? -Math.cos(a) * 0.017 : 0), z],
  )
  sphere(h, skin2, 0, -0.105, -0.119, 0.026, 0.005, 0.006)
  for (const s of [-1, 1]) {
    sphere(h, hair, s * 0.022, -0.089, -0.113, 0.028, 0.009, 0.01).rotation.z = -s * 0.22
    const lens = box(h, plastic, s * 0.039, -0.04, -0.109, 0.071, 0.037, 0.012, 0.006)
    lens.rotation.y = -s * 0.27
    box(h, dark, s * 0.081, -0.034, -0.056, 0.006, 0.008, 0.098)
  }
  box(h, dark, 0, -0.033, -0.117, 0.024, 0.007, 0.007)
}
function torso() {
  const b = group(body)
  loft(
    b,
    shirt,
    [
      [-0.74, 0.178, 0.137, 0.066],
      [-0.52, 0.213, 0.162, 0.035],
      [-0.372, 0.245, 0.163, 0.024],
      [-0.313, 0.251, 0.154, 0.021],
      [-0.261, 0.227, 0.137, 0.024],
      [-0.241, 0.177, 0.13, 0.016],
      [-0.216, 0.105, 0.101, 0.012],
      [-0.212, 0.072, 0.078, 0.01],
    ],
    48,
    0.88,
  )
  let collar = cyl(b, trim, 0, -0.214, 0.007, 0.094, 0.041, 0.109, 40)
  collar.rotation.x = -0.167
  loft(
    b,
    vest,
    [
      [-0.71, 0.205, 0.168, 0.083],
      [-0.64, 0.226, 0.176, 0.073],
      [-0.46, 0.255, 0.187, 0.047],
      [-0.342, 0.251, 0.172, 0.033],
      [-0.28, 0.198, 0.149, 0.016],
      [-0.262, 0.106, 0.139, 0.011],
    ],
    40,
    0.64,
  )
  box(b, web, 0, -0.489, 0.235, 0.354, 0.396, 0.065, 0.032)
  box(b, vest, 0, -0.496, 0.255, 0.329, 0.377, 0.047, 0.021)
  for (let i = 0; i < 6; i++) {
    box(b, web, 0, -0.403 - i * 0.046, 0.281, 0.303, 0.028, 0.007, 0.003)
    for (let j = -3; j <= 3; j++)
      box(b, vest, 0.041 * j, -0.403 - i * 0.046, 0.285, 0.005, 0.027, 0.003)
  }
  for (let s of [-1, 1]) {
    let loop = [
      [s * 0.131, -0.381, 0.241],
      [s * 0.133, -0.276, 0.153],
      [s * 0.145, -0.229, 0.072],
      [s * 0.145, -0.226, -0.025],
      [s * 0.143, -0.27, -0.12],
      [s * 0.14, -0.369, -0.17],
    ]
    for (let j = -4; j <= 4; j++)
      line(
        b,
        j === 4 || j === -4 ? vest : web,
        loop.map(([x, y, z]) => [x + 0.008 * j, y, z]),
        0.012,
        24,
      )
    let clasp = box(b, plastic, s * 0.134, -0.294, 0.186, 0.101, 0.091, 0.026, 0.006)
    clasp.rotation.x = -0.66
    box(b, strap, s * 0.134, -0.289, 0.206, 0.063, 0.083, 0.011, 0.005).rotation.x = -0.66
    for (let j = 0; j < 3; j++)
      box(b, web, s * 0.14, -0.32 - 0.025 * j, 0.25, 0.071, 0.012, 0.022, 0.005)
  }
  box(b, plastic, 0, -0.332, 0.277, 0.133, 0.055, 0.009, 0.003)
  for (let i = -1; i <= 1; i++)
    box(b, ochre, i * 0.024, -0.332, 0.282, 0.014, 0.033, 0.004).rotation.z = -0.39
  // Magazine pouches and a radio, seen when the camera comes around.
  for (let i = -1; i <= 1; i++) {
    box(b, web, i * 0.098, -0.52, -0.137, 0.086, 0.145, 0.052, 0.012)
    box(b, strap, i * 0.098, -0.468, -0.146, 0.088, 0.052, 0.047, 0.009)
    box(b, plastic, i * 0.098, -0.49, -0.171, 0.026, 0.015, 0.006, 0.002)
  }
  box(b, plastic, -0.136, -0.375, -0.151, 0.05, 0.096, 0.036, 0.007)
  cyl(b, dark, -0.151, -0.294, -0.148, 0.004, 0.09)
  batch(b)
  // The bust leaned back for the old fixed framing. Stand it upright.
  const lean = new T.Matrix4().makeShear(0, 0, 0, 0, 0, 0)
  lean.elements[6] = 0.14
  lean.elements[14] = 0.14 * 0.26
  b.children.forEach((m) => {
    m.geometry.applyMatrix4(lean)
    m.geometry.computeVertexNormals()
  })
}
function limb(parent, start, end, sections, m, folds) {
  let d = end.clone().sub(start),
    l = d.length(),
    g = group(parent)
  g.position.copy(start)
  g.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize())
  loft(
    g,
    m,
    sections.map(([t, r, z = r]) => [l * t, r, z]),
    48,
    1,
    ([x, y, z], a, i) => {
      let k = folds
        ? 0.0034 * Math.sin(a * 6 + i * 0.6) + 0.0016 * Math.sin(a * 12 - i * 0.9)
        : 0.0016 * Math.sin(a * 5 + i * 0.37)
      return [
        x + Math.sin(a) * k,
        y + (folds ? 0.004 * Math.sin(a * 4 + i * 0.3) : 0),
        z - Math.cos(a) * k,
      ]
    },
  )
  return g
}
const receivers = [],
  arms = [],
  legs = []
let selected = 0,
  freeHand
const UPPER = 0.305,
  FORE = 0.3,
  THIGH = 0.391,
  SHIN = 0.368,
  ANKLE = 0.121
// Each bone hangs from its joint along -Y, so the solver only turns it.
function makeArms() {
  for (let s of [-1, 1]) {
    const upper = group(hero),
      fore = group(hero),
      shoulder = v(),
      elbow = v(0, -UPPER, 0),
      wrist = v(0, -FORE, 0)
    arms.push({ s, upper, fore })
    let sleeve = limb(
      upper,
      shoulder,
      elbow,
      [
        [-0.23, 0.001],
        [-0.21, 0.041],
        [-0.12, 0.075],
        [0.01, 0.091],
        [0.14, 0.095],
        [0.25, 0.09],
        [0.31, 0.092],
        [0.4, 0.083],
        [0.45, 0.087],
        [0.49, 0.085],
        [0.52, 0.081],
        [0.543, 0.081],
        [0.55, 0.08],
        [0.565, 0.077],
        [0.57, 0.068],
      ],
      shirt,
      true,
    )
    const L = shoulder.distanceTo(elbow)
    cyl(sleeve, trim, 0, L * 0.54, 0, 0.084, 0.012, 0.083, 48)
    cyl(sleeve, shirt, 0, L * 0.535, 0, 0.085, 0.006, 0.084, 48)
    const up = limb(
      upper,
      shoulder,
      elbow,
      [
        [0.42, 0.073],
        [0.56, 0.076],
        [0.65, 0.077],
        [0.74, 0.071],
        [0.87, 0.057],
        [0.96, 0.053],
        [1, 0.046],
        [1.1, 0.034],
        [1.16, 0.001],
      ],
      skin,
      false,
    )
    limb(
      fore,
      shoulder,
      wrist,
      [
        [-0.13, 0.001],
        [-0.102, 0.028],
        [-0.03, 0.048],
        [0.09, 0.059],
        [0.23, 0.061],
        [0.39, 0.055],
        [0.64, 0.045],
        [0.83, 0.037],
        [0.97, 0.036],
        [1.1, 0.031],
      ],
      skin,
      false,
    )
    if (s > 0) {
      cyl(up, mat(0x443830, 'grain', 1.5, 4, 0.08), 0, L * 0.684, 0, 0.077, 0.015, 0.078, 48)
      cyl(up, skin2, 0, L * 0.738, 0, 0.073, 0.004, 0.074, 48)
    }
    let gloveBase = limb(
      fore,
      shoulder,
      wrist,
      [
        [0.799, 0.037],
        [0.82, 0.043],
        [0.86, 0.044],
        [0.9, 0.042],
        [0.96, 0.044],
        [1.06, 0.041],
      ],
      glove,
      false,
    )
    cyl(gloveBase, rubber, 0, FORE * 0.89, 0, 0.045, 0.031, 0.046, 32)
    batch(upper)
    if (s < 0) {
      // Seen while the pistol is lowered. The grip has its own left hand.
      freeHand = group(fore, 0, -FORE, 0)
      sphere(freeHand, glove, 0, -0.045, 0, 0.026, 0.052, 0.044)
      for (let i = 0; i < 4; i++)
        sphere(freeHand, glove, 0.006, -0.1, 0.029 - i * 0.019, 0.013, 0.043, 0.011, 10).rotation.z =
          0.2
      sphere(freeHand, glove, 0.013, -0.052, -0.044, 0.014, 0.041, 0.014, 10).rotation.x = 0.42
      box(freeHand, web, -0.024, -0.052, 0, 0.008, 0.052, 0.062, 0.003)
      batch(freeHand)
    } else batch(fore)
  }
}
// Trousers and boots share the wardrobe built for the other characters.
function makeLegs() {
  const turned = (parent, index, x, y, z) => {
    const m = human(index, 2)
    m.rotation.y = PI
    m.position.set(x, y, z)
    parent.add(m)
  }
  turned(pelvis, 3, 0, -0.009, 0)
  for (const s of [-1, 1]) {
    const i = s < 0 ? 10 : 4
    const leg = { s, thigh: group(hero), shin: group(hero), boot: group(hero) }
    turned(leg.thigh, i, 0, -THIGH * 0.487, 0)
    turned(leg.shin, i + 1, 0, -SHIN * 0.49, 0)
    turned(leg.boot, i + 2, 0, 0.064 - ANKLE, -0.048)
    legs.push(leg)
  }
  // Drop-leg holster on the strong side.
  const g = legs[1].thigh
  box(g, plastic, 0.1, -0.09, -0.004, 0.03, 0.17, 0.075, 0.01)
  box(g, web, 0.03, -0.075, 0, 0.142, 0.022, 0.198, 0.02)
  box(g, web, 0.03, -0.135, 0, 0.136, 0.022, 0.186, 0.02)
}
function pistol() {
  const base = group(gun)
  receivers.push(base)
  let grip = box(base, rubber, 0, -0.004, -0.004, 0.041, 0.131, 0.062, 0.008)
  grip.rotation.x = -0.23
  box(base, dark, 0, 0.048, -0.068, 0.038, 0.038, 0.195, 0.005)
  box(base, steel, 0, 0.054, -0.042, 0.04, 0.018, 0.102, 0.003)
  box(base, dark, 0, 0.021, -0.08, 0.032, 0.047, 0.013, 0.004)
  box(base, dark, 0, 0.003, -0.055, 0.028, 0.01, 0.052, 0.004)
  box(slide, steel, 0, 0.079, -0.083, 0.044, 0.046, 0.226, 0.004)
  box(slide, dark, 0, 0.096, -0.081, 0.042, 0.014, 0.217, 0.003)
  box(slide, plastic, 0, 0.078, 0.03, 0.036, 0.033, 0.007, 0.003)
  box(slide, steel, 0, 0.079, 0.034, 0.03, 0.026, 0.004, 0.003)
  for (let i = 0; i < 4; i++) box(slide, dark, 0, 0.071 + i * 0.004, 0.037, 0.028, 0.0015, 0.003)
  box(slide, dark, 0, 0.105, 0.008, 0.041, 0.007, 0.019)
  for (let s of [-1, 1]) {
    box(slide, plastic, s * 0.014, 0.111, 0.011, 0.012, 0.012, 0.016, 0.002)
    sphere(slide, mat(0xffefa5, 'white', 1.5, 5), s * 0.014, 0.112, 0.02, 0.0027)
    for (let i = 0; i < 9; i++)
      box(slide, dark, s * 0.022, 0.078, 0.021 - i * 0.005, 0.002, 0.034, 0.0024).rotation.x = -0.25
  }
  box(slide, dark, 0, 0.106, -0.182, 0.006, 0.012, 0.011)
  box(slide, ochre, 0, 0.109, -0.176, 0.004, 0.005, 0.001)
  box(slide, plastic, 0, 0.092, -0.067, 0.047, 0.019, 0.048, 0.002)
  cyl(slide, silver, 0, 0.079, -0.197, 0.012, 0.016).rotation.x = half
  clip = box(gun, dark, 0, -0.075, 0.014, 0.045, 0.018, 0.067, 0.003)
  let hand = sphere(base, glove, 0.027, -0.003, 0.037, 0.042, 0.053, 0.068)
  hand.rotation.x = 0.48
  sphere(support, glove, -0.037, -0.006, 0.013, 0.043, 0.055, 0.07).rotation.x = -0.29
  for (let i = 0; i < 4; i++) {
    let y = 0.016 - 0.017 * i
    let knuckle = box(base, i === 0 ? glove : rubber, 0.032, y, -0.016, 0.044, 0.018, 0.066, 0.008)
    knuckle.rotation.y = 0.19
    box(base, glove, 0.021, y - 0.007, -0.043, 0.045, 0.016, 0.04, 0.007).rotation.y = -0.32
    box(support, glove, -0.014, y - 0.009, -0.056, 0.064, 0.018, 0.046, 0.008).rotation.y = 0.31
    box(base, glove, -0.022, y - 0.007, -0.019, 0.02, 0.016, 0.043, 0.006)
    sphere(base, web, 0.052 - i * 0.001, y, 0.012, 0.007, 0.007, 0.019, 10)
  }
  box(support, glove, -0.029, 0.031, -0.015, 0.024, 0.026, 0.105, 0.01).rotation.x = 0.17
  box(base, glove, 0.022, 0.026, 0.038, 0.037, 0.019, 0.074, 0.008).rotation.z = 0.75
  batch(base)
  batch(support)
  batch(slide)
  const flashTex = paint(256, 256, (c) => {
    c.translate(128, 128)
    for (let i = 0; i < 21; i++) {
      c.rotate(rand() * PI)
      c.fillStyle = i < 21 ? '#ff722444' : '#ffeca3a0'
      c.beginPath()
      c.ellipse(0, -24, 6 + rand() * 19, 10 + rand() * 40, 0, 0, 2 * PI)
      c.fill()
    }
    const fire = c.createRadialGradient(0, 0, 4, 0, 0, 117)
    fire.addColorStop(0, '#ffffee')
    fire.addColorStop(0.23, '#ffb858bb')
    fire.addColorStop(1, '#ff450000')
    c.fillStyle = fire
    c.fillRect(-128, -128, 256, 256)
    c.fillStyle = '#fffddf'
    c.beginPath()
    c.arc(0, 0, 21, 0, PI * 2)
    c.fill()
  })
  bang.position.copy(barrelTip.position)
  bang.position.z -= 0.052
  flame = new T.Sprite(
    new T.SpriteMaterial({
      map: flashTex,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  bang.add(flame)
  glow = halo(0, 0, 0, 0.76, 0.71, 0xff9327, 0.86, bang)
}
// Boots, in world space, for the tests to check that they don't slide.
export const boots = () => legs.map(({ boot }) => boot.getWorldPosition(v()))
let ground
export function createPlayer() {
  hat()
  torso()
  makeArms()
  makeLegs()
  pistol()
  for (const pump of [false, true]) {
    const model = longGun(pump, true)
    gun.add(model)
    receivers.push(model)
  }
  cast(hero)
  // The muzzle flash is light, it must not reach the shadow map.
  bang.traverse((o) => o.layers.disable(1))
  ground = shadow(0, 0, 0.92, 0.78, 0.62)
  selectWeapon(0)
}
export function selectWeapon(id) {
  selected = id
  receivers.forEach((m, i) => (m.visible = id === i))
  clip.visible = slide.visible = support.visible = id === 0
  gun.scale.setScalar(id ? 1.02 : 1.12)
  barrelTip.position.set(0, id ? 0.099 : 0.073, [-0.199, -0.56, -0.674][id])
  bang.position.copy(barrelTip.position)
  bang.position.z -= 0.046
}
export function showPlayer(visible) {
  hero.visible = visible
  ground.visible = visible && !fallen
}

// The player's own fall. The bones are read from a body of the physics
// world, whose parts are numbered as in people.js and face +Z.
let fallen = null,
  rightHand = null
const back = new T.Quaternion().setFromAxisAngle(v(0, 1, 0), PI)
const movable = () => [
  pelvis,
  spine,
  ...arms.flatMap(({ upper, fore }) => [upper, fore]),
  ...legs.flatMap(({ thigh, shin, boot }) => [thigh, shin, boot]),
]
// Where the weapon is now, for the copy that drops from the hands.
export function heldWeapon() {
  return {
    id: selected,
    at: gun.getWorldPosition(v()),
    turn: gun.getWorldQuaternion(new T.Quaternion()),
  }
}
export function startFall() {
  hero.updateMatrixWorld()
  fallen = movable().map((o) => ({
    at: o.getWorldPosition(v()),
    turn: o.getWorldQuaternion(new T.Quaternion()),
  }))
  hero.position.set(0, 0, 0)
  hero.rotation.y = 0
  // Two-handed weapons bring their own gloves, which stay with them.
  if (!rightHand) {
    rightHand = freeHand.clone()
    rightHand.scale.x = -1
    arms[1].fore.add(rightHand)
  }
  rightHand.visible = selected > 0
  freeHand.visible = true
  support.visible = bang.visible = false
  gun.visible = selected === 0
}
export function endFall() {
  if (!fallen) return
  fallen = null
  rightHand.visible = false
  gun.visible = true
}
// `k` goes from the last pose on foot (0) to the body on its own (1).
export function fold(a, k) {
  const turnOf = (i) =>
    a.parts[i].g.quaternion.clone().multiply(a.parts[i].restQuaternion.clone().invert())
  const at = (i, x, y, z) =>
    v(x, y, z).sub(a.home[i]).applyQuaternion(turnOf(i)).add(a.parts[i].g.position)
  pelvis.position.copy(at(3, 0, 0.93, 0))
  pelvis.quaternion.copy(turnOf(3)).multiply(back)
  spine.position.copy(at(3, 0, WAIST, 0)).lerp(at(1, 0, WAIST, 0), 0.5)
  spine.quaternion.copy(turnOf(1)).multiply(back)
  bendNeck(spine.quaternion.clone().invert().multiply(turnOf(0)).multiply(back))
  spine.updateMatrixWorld()
  // Lengths are the player's own. Only the directions come from the body.
  const toward = (from, a, b, length) => from.clone().addScaledVector(b.sub(a).normalize(), length)
  const rear = (i) => v(0, 0, -1).applyQuaternion(turnOf(i))
  for (const { s, upper, fore } of arms) {
    const i = s > 0 ? 7 : 13
    const shoulder = body.localToWorld(v(s * 0.204, -0.295, 0)),
      bend = at(i, -s * 0.294, 1.14, 0.026)
    const elbow = toward(shoulder, at(i, -s * 0.226, 1.436, 0), bend.clone(), UPPER),
      wrist = toward(elbow, bend, at(i + 1, -s * 0.32, 0.89, 0.121), FORE)
    place(upper, shoulder, elbow, rear(i))
    place(fore, elbow, wrist, rear(i + 1))
  }
  for (const { s, thigh, shin, boot } of legs) {
    const i = s > 0 ? 4 : 10
    const hip = at(3, -s * 0.105, 0.86, 0),
      joint = at(i, -s * 0.17, 0.48, 0.066)
    const knee = toward(hip, hip, joint.clone(), THIGH),
      ankle = toward(knee, joint, at(i + 1, -s * 0.217, ANKLE, 0), SHIN)
    place(thigh, hip, knee, rear(i))
    place(shin, knee, ankle, rear(i + 1))
    boot.position.copy(ankle)
    boot.quaternion.copy(turnOf(i + 2)).multiply(back)
  }
  if (k < 1) {
    const w = 1 - ease(k)
    movable().forEach((o, i) => {
      o.position.lerp(fallen[i].at, w)
      o.quaternion.slerp(fallen[i].turn, w)
    })
  }
  if (selected === 0) {
    const { fore } = arms[1]
    gun.quaternion.copy(fore.quaternion).multiply(turned(-1.25, 0))
    gun.position
      .copy(v(0, -FORE, 0).applyQuaternion(fore.quaternion).add(fore.position))
      .sub(grips[0].right.clone().multiply(gun.scale).applyQuaternion(gun.quaternion))
  }
  hero.updateMatrixWorld()
}

// Grip positions for each wrist, in the space of the weapon.
const grips = [
  { right: v(0.048, -0.015, 0.054), left: v(-0.037, -0.019, 0.013) },
  { right: v(0.06, -0.026, 0.062), left: v(-0.033, 0.012, -0.239) },
]
const DUTY = 0.54
const ease = (x) => {
  x = clamp(x, 0, 1)
  return x * x * (3 - 2 * x)
}
const turned = (x, y, z = 0) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ'))
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
// Half the distance a boot covers while planted, and the phase speed that
// keeps it still on the floor at that pace.
// Running shortens the time on the ground until both boots are in the air.
const jog = (pace) => ease((pace - 2.9) / 1.5)
const duty = (pace) => mix(DUTY, 0.33, jog(pace))
const stride = (pace) => mix(0.16 + 0.085 * pace, 0.47, jog(pace)) * Math.min(1, pace / 0.5)
export const cadence = (pace) => (pace < 0.02 ? 0 : (pace * duty(pace) * PI) / stride(pace))
// How far the body goes down behind cover. It comes up to aim over the top
// and to move, so the camera and the shots ask for the same height.
export const sink = (duck, aim, pace) =>
  duck * mix(mix(0.53, 0.47, Math.min(1, pace / 1.2)), 0.16, ease(aim))

const basis = new T.Matrix4()
function place(bone, from, to, front) {
  const y = from.clone().sub(to).normalize()
  const x = y.clone().cross(front).normalize()
  bone.position.copy(from)
  bone.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, x.clone().cross(y)))
}
// Two bones reach for a goal and bend toward the pole. Returns the end.
function chain(upper, lower, start, goal, a, b, pole, front) {
  const aim = goal.clone().sub(start)
  const d = clamp(aim.length(), Math.abs(a - b) + 0.03, a + b - 0.0004)
  aim.normalize()
  const along = (a * a - b * b + d * d) / (2 * d)
  const side = pole.clone().addScaledVector(aim, -pole.dot(aim)).normalize()
  const joint = start
    .clone()
    .addScaledVector(aim, along)
    .addScaledVector(side, Math.sqrt(Math.max(0, a * a - along * along)))
  const end = start.clone().addScaledVector(aim, d)
  place(upper, start, joint, front)
  place(lower, joint, end, front)
  return end
}

// `yaw` turns the whole figure. `heading` is the direction of travel and
// `look` the direction of the camera, both as world angles.
export function pose({
  at,
  yaw,
  look,
  target,
  aim,
  pace,
  step,
  heading,
  recoil,
  loading,
  t,
  blast,
  duck = 0,
}) {
  hero.position.set(at.x, 0, at.z)
  hero.rotation.y = yaw
  hero.updateMatrixWorld()
  ground.position.x = at.x
  ground.position.z = at.z
  const going = wrap(heading - yaw),
    travel = v(-Math.sin(going), 0, -Math.cos(going)),
    straight = Math.cos(going),
    walk = Math.min(1, pace / 1.2),
    reach = stride(pace),
    raised = ease(aim),
    breath = Math.sin(t * 1.9)
  const run = jog(pace),
    held = duty(pace),
    // One knee on the ground, only while still and with the weapon down.
    kneel = duck * (1 - walk) * (1 - raised)
  const bounce = mix(0.014 * Math.cos(step * 2), 0.034 * Math.cos(step * 2 - 2.1), run)
  const drop =
    0.014 + 0.012 * raised + walk * (0.016 + 0.008 * pace + bounce) + 0.02 * run + sink(duck, aim, pace)

  // Legs. A planted boot travels back under the hip, then swings ahead.
  pelvis.position.set(0.012 * walk * Math.sin(step), 0.93 - drop, 0)
  pelvis.rotation.set(-0.03 * walk * straight, 0.11 * walk * Math.cos(step) * straight, 0)
  for (const { s, thigh, shin, boot } of legs) {
    const phase = (((step / (2 * PI) + (s < 0 ? 0.5 : 0)) % 1) + 1) % 1
    const swing = phase > held ? (phase - held) / (1 - held) : 0
    const along = swing ? 2 * ease(swing) - 1 : 1 - (2 * phase) / held
    // A runner's heel comes up behind before the knee drives forward.
    const lift = Math.sin(PI * (run ? Math.pow(swing, 1 - 0.3 * run) : swing)) * (1 + 0.7 * run)
    const heel = swing ? 1 - ease(swing * 1.7) : ease((phase / held - 0.62) / 0.38)
    const hip = v(s * 0.1, 0.86 - drop, 0).add(v(pelvis.position.x, 0, 0))
    const ankle = v(
      s * mix(mix(0.135, 0.165, raised), 0.095, walk * Math.abs(straight)),
      ANKLE + walk * (lift * (0.05 + 0.03 * pace) + 0.05 * heel * Math.max(0, straight)),
      s * mix(0.03, 0.12, raised) * (1 - 0.7 * walk * Math.abs(straight)),
    ).addScaledVector(travel, along * reach)
    ankle.add(s > 0 ? v(0, 0.045, 0.31).multiplyScalar(kneel) : v(0.01, 0, -0.27).multiplyScalar(kneel))
    const bend = v(s * 0.16, 0, -1)
    if (s > 0) bend.lerp(v(0.12, -1, -0.3), kneel)
    const end = chain(thigh, shin, hip, ankle, THIGH, SHIN, bend, v(0, 0, 1))
    boot.position.copy(end)
    boot.quaternion.copy(
      turned(
        walk *
          straight *
          (-0.62 * heel * (1 + 0.5 * run) +
            0.24 * (swing ? ease((swing - 0.5) * 2) : 1 - ease(phase * 7))) -
          (s > 0 ? 0.95 * kneel : 0),
        -s * mix(0.17, 0.05, walk),
      ),
    )
  }

  // Torso blades toward the weapon. The head keeps following the camera
  // even while the body walks somewhere else.
  spine.position.set(0, WAIST - drop, 0)
  spine.quaternion.copy(
    turned(
      -0.025 -
        0.028 * pace * straight * (1 - 0.5 * raised) -
        0.1 * run -
        duck * mix(0.6, 0.16, raised) +
        raised * (look.pitch * 0.3 - 0.05) +
        0.035 * recoil -
        0.05 * loading,
      -0.36 * raised - (0.09 + 0.1 * run) * walk * Math.cos(step) * straight * (1 - raised),
      0.018 * walk * Math.sin(step),
    ),
  )
  const turn = wrap(look.yaw - yaw)
  const attention = 1 - ease((Math.abs(turn) - 1.9) / 0.7)
  bendNeck(
    spine.quaternion
      .clone()
      .invert()
      .multiply(
        turned(
          clamp(look.pitch * mix(0.6, 0.72, raised), -0.52, 0.5) * attention - 0.24 * loading,
          clamp(turn, -1.12, 1.12) * attention,
          -0.07 * raised,
        ),
      ),
  )
  spine.updateMatrixWorld()
  const socket = (s) => hero.worldToLocal(body.localToWorld(v(s * 0.204, -0.295 + 0.003 * breath, 0)))
  const shoulders = { '-1': socket(-1), 1: socket(1) }

  // Weapon: hanging or held low across the chest, raised, and reloading.
  const long = selected > 0,
    grip = grips[+long]
  const point = hero.worldToLocal(target.clone())
  const centre = v(0, 1.435 - drop, 0)
  const sight = point
    .clone()
    .sub(centre)
    .sub(v(0.17, 0.12, 0))
  const aimed = turned(
    Math.atan2(sight.y, Math.hypot(sight.x, sight.z)),
    Math.atan2(-sight.x, -sight.z),
  )
  const swingArm = 0.17 * walk * Math.cos(step) * straight
  const lowered = long
    ? turned(-0.55 + 0.02 * breath, 0.75 + 0.05 * walk * Math.sin(step), 0.15)
    : turned(-1.32 + swingArm * 0.9, 0.06, 0.05)
  const rest = long
    ? v(0.11, 1.16 - drop + 0.012 * walk * Math.sin(step * 2), -0.21)
    : v(0.272, 0.838 - drop + 0.02 * Math.abs(swingArm), -0.05 + swingArm)
  // Crouched, the weapon is kept ready in front of the chest. Running, the
  // elbows bend and the arms pump against the legs.
  const pump = 0.2 * Math.cos(step)
  if (long) rest.add(v(0, -0.03 * duck, -0.14 * duck + 0.05 * run * Math.sin(step)))
  else {
    rest.lerp(v(0.15, 1.2 - drop, -0.4), duck)
    rest.lerp(v(0.235, 1.07 - drop - 0.5 * pump, -0.16 + pump), run)
    lowered.slerp(turned(-0.42, 0.3, 0), duck).slerp(turned(-0.25 - pump, 0.1, 0), run)
  }
  const hold = (long ? v(0.15, 0.03, -0.31) : v(0.19, 0.035, -0.5)).applyQuaternion(aimed).add(centre)
  gun.position.lerpVectors(rest, hold, raised)
  // Swing out in front of the thigh instead of cutting through the vest.
  gun.position.z -= 0.13 * Math.sin(PI * raised) * +!long
  gun.quaternion.copy(lowered).slerp(aimed, raised)
  if (loading > 0) {
    const w = ease(loading * 1.7),
      hands = long ? v(0.13, 1.25, -0.27) : v(0.1, 1.24, -0.36)
    // Behind cover the hands stay in front of the lowered chest.
    hands.add(v(0, -sink(duck, aim, pace), -0.08 * duck))
    gun.position.lerp(hands, w)
    gun.quaternion.slerp(turned(0.3, 0.36, -0.42), w)
  }
  gun.position.add(v(0, 0, 0.05 * recoil).applyQuaternion(gun.quaternion))
  gun.quaternion.multiply(turned(0.17 * recoil, 0))
  gun.updateMatrix()

  const both = long ? 1 : Math.max(ease((aim - 0.45) / 0.45), ease(loading * 2.2))
  support.visible = !long && both > 0.6
  freeHand.visible = !long && both <= 0.6
  for (const { s, upper, fore } of arms) {
    const wrist = (s > 0 ? grip.right : grip.left).clone()
    if (s < 0) wrist.lerp(long ? v(-0.03, -0.06, -0.1) : v(-0.03, -0.12, 0.03), loading)
    wrist.applyMatrix4(gun.matrix)
    if (s < 0) {
      const free = v(-0.285, 0.868 - drop, -0.035 - swingArm)
      free.lerp(v(-0.17, 1.03 - drop, -0.36), duck * (1 - 0.4 * walk))
      free.lerp(v(-0.225, 1.08 - drop + 0.5 * pump, -0.18 - pump), run)
      wrist.lerpVectors(free, wrist.clone(), both)
    }
    const bent = s > 0 ? Math.max(raised, +long, loading, 0.7 * duck) : both
    const pole = v(s * 0.35, -0.12, 1).lerp(v(s * 0.72, -1, 0.22), bent)
    chain(upper, fore, shoulders[s], wrist, UPPER, FORE, pole, v(0, 0, 1).lerp(v(0, 1, 0.3), bent))
  }

  slide.position.z = recoil * 0.038
  clip.position.y = -0.075 - loading * 0.064
  bang.visible = blast > 0.02
  if (bang.visible) {
    flame.material.rotation = t * 123
    flame.scale.setScalar((selected === 2 ? 0.46 : 0.315) * blast)
    glow.material.opacity = 0.78 * blast
  }
  hero.updateMatrixWorld()
}
