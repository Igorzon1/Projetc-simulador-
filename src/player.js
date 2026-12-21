import { longGun } from './longGun.js'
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
} from './engine.js'
const fabric = (c, p = 0.12) => mat(c, 'cloth', 1.95, 2, p)
const leather = (c, p = 0.12) => mat(c, 'grain', 1.41, 2, p)
const metal = (c, p = 0.55) => mat(c, 'steel', 1.18, 2, p)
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
const body = group(hero),
  head = group(body, 0, -0.093, -0.048),
  armPivot = group(body, 0, -0.268, 0),
  gun = group(armPivot),
  slide = group(gun),
  bang = group(gun)
export const barrelTip = group(gun, 0, 0.073, -0.199),
  shellOrigin = group(gun, 0.015, 0.079, -0.076)
let flame, glow, clip
function sew(g, m, points, width = 0.001) {
  return line(g, m, points, width, 24, false, 5)
}
function hat() {
  // Neck, short hair, fitted cotton cap with stitched panels
  let h = head
  loft(h, skin, [
    [-0.24, 0.097, 0.09, 0.028],
    [-0.16, 0.085, 0.082, 0.014],
    [-0.103, 0.078, 0.074, 0.029],
    [-0.054, 0.08, 0.07, 0.012],
  ])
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
  for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) + 2.6 * a.getX(i) ** 2 - 0.1 * a.getY(i) + 0.016)
  bill.computeVertexNormals()
  mesh(h, bill, cap, 0, -0.004, 0).rotation.x = half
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
  line(
    h,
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
  batch(head)
}
function torso() {
  const b = group(body)
  loft(
    b,
    shirt,
    [
      [-0.85, 0.18, 0.145, 0.083],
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
      [-0.91, 0.211, 0.177, 0.111],
      [-0.681, 0.232, 0.179, 0.079],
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
    for (let j = -3; j <= 3; j++) box(b, vest, 0.041 * j, -0.403 - i * 0.046, 0.285, 0.005, 0.027, 0.003)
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
  batch(b)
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
const armTypes = [],
  receivers = []
let selected = 0
function arms(long = false) {
  const arm = group(armPivot)
  armTypes.push(arm)
  for (let s of [-1, 1]) {
    const shoulder = v(s * 0.204, -0.027, 0),
      elbow = long
        ? s > 0
          ? v(0.347, -0.224, -0.151)
          : v(-0.104, -0.153, -0.286)
        : s > 0
          ? v(0.317, -0.148, -0.253)
          : v(-0.104, -0.184, -0.281),
      wrist = long
        ? s > 0
          ? v(0.205, 0.046, -0.273)
          : v(0.11, 0.085, -0.58)
        : s > 0
          ? v(0.201, 0.064, -0.506)
          : v(0.098, 0.062, -0.551)
    let sleeve = limb(
      arm,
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
      arm,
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
      arm,
      elbow,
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
      cyl(up, mat(0x443830, 'grain', 1.5, 2, 0.08), 0, L * 0.684, 0, 0.077, 0.015, 0.078, 48)
      cyl(up, skin2, 0, L * 0.738, 0, 0.073, 0.004, 0.074, 48)
    }
    let gloveBase = limb(
      arm,
      elbow,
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
    cyl(gloveBase, rubber, 0, elbow.distanceTo(wrist) * 0.89, 0, 0.045, 0.031, 0.046, 32)
  }
  batch(arm)
}
function pistol() {
  gun.position.set(0.14, 0.083, -0.566)
  gun.scale.setScalar(1.12)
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
  sphere(base, glove, -0.037, -0.006, 0.013, 0.043, 0.055, 0.07).rotation.x = -0.29
  for (let i = 0; i < 4; i++) {
    let y = 0.016 - 0.017 * i
    let knuckle = box(base, i === 0 ? glove : rubber, 0.032, y, -0.016, 0.044, 0.018, 0.066, 0.008)
    knuckle.rotation.y = 0.19
    box(base, glove, 0.021, y - 0.007, -0.043, 0.045, 0.016, 0.04, 0.007).rotation.y = -0.32
    box(base, glove, -0.014, y - 0.009, -0.056, 0.064, 0.018, 0.046, 0.008).rotation.y = 0.31
    sphere(base, web, 0.052 - i * 0.001, y, 0.012, 0.007, 0.007, 0.019, 10)
  }
  box(base, glove, -0.029, 0.031, -0.015, 0.024, 0.026, 0.105, 0.01).rotation.x = 0.17
  box(base, glove, 0.022, 0.026, 0.038, 0.037, 0.019, 0.074, 0.008).rotation.z = 0.75
  batch(base)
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
export function createPlayer() {
  hat()
  torso()
  arms()
  arms(true)
  pistol()
  for (const pump of [false, true]) {
    const model = longGun(pump, true)
    gun.add(model)
    receivers.push(model)
  }
  selectWeapon(0)
}
export function selectWeapon(id) {
  selected = id
  armTypes.forEach((a, i) => (a.visible = +!!id === i))
  receivers.forEach((m, i) => (m.visible = id === i))
  clip.visible = slide.visible = id === 0
  gun.position.set(...(id ? [0.144, 0.073, -0.336] : [0.14, 0.083, -0.566]))
  gun.scale.setScalar(id ? 1.02 : 1.12)
  barrelTip.position.set(0, id ? 0.099 : 0.073, [-0.199, -0.56, -0.674][id])
  bang.position.copy(barrelTip.position)
  bang.position.z -= 0.046
}
const still = { x: 0, z: 0 }
// `lag` is how far the body runs ahead of the camera, in metres to its right
// and towards the viewer. It gives starts, stops and turns some weight.
export function pose(
  aspect,
  zoom,
  xaim,
  yaim,
  recoil,
  loading,
  walk,
  step,
  t,
  blast,
  lag = still,
  climb = 0,
) {
  let side = Math.min(1, aspect / 1.51),
    portrait = clamp((1.2 - aspect) * 1.25, 0, 1)
  const stride = walk * (1 - 0.62 * zoom)
  let shiftX =
    (-0.522 + 0.004 * Math.cos(t * 1.7) - 0.042 * zoom) * side -
    0.116 * portrait -
    0.085 * Math.max(-xaim, 0)
  body.position.set(
    shiftX + Math.sin(step) * stride * 0.02 + lag.x * 0.34,
    -0.044 +
      Math.sin(t * 1.99) * 0.003 -
      stride * 0.02 * Math.abs(Math.cos(step)) -
      0.204 * portrait -
      Math.abs(lag.z) * 0.05,
    -1.03 + zoom * 0.147 - portrait * 0.51 + lag.z * 0.45 + recoil * 0.018,
  )
  body.rotation.set(
    -0.034 + recoil * 0.039 + loading * 0.09 + lag.z * 0.5,
    -0.252 * side - 0.075 * xaim - 0.12 * portrait + 0.03 * stride * Math.sin(step),
    0.031 + 0.021 * stride * Math.sin(step) - lag.x * 0.42,
    'YXZ',
  )
  head.rotation.set(-0.08 + 0.17 * yaim + 0.13 * loading, -0.2 - 0.4 * xaim, 0.08, 'YXZ')
  armPivot.rotation.set(
    0.056 +
      0.61 * yaim +
      0.121 * recoil +
      1.1 * climb +
      0.108 * portrait -
      0.63 * loading +
      0.055 * zoom,
    -0.71 * xaim + 0.161 * (1 - side) - 0.103 * portrait + 0.15 * loading,
    -0.38 * loading,
    'YXZ',
  )
  gun.rotation.set(
    -0.04 + 0.198 * recoil + 0.5 * loading,
    (selected ? 0.044 : 0.059) * side - 0.07 * xaim,
    0.04 - 0.33 * loading + lag.x * 0.35,
    'YXZ',
  )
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
