import { portrait } from './portrait.js'
import { patrolStep, gaitAnkle } from './patrol.js'
import { balance, givesWay, range } from './balance.js'
import { temper, foresee, buckling, stagger, balanceStep } from './stagger.js'
import {
  T,
  mat,
  v,
  group,
  sphere,
  box,
  cyl,
  line,
  loft,
  PI,
  clamp,
  half,
  cast,
  batch,
  mix,
} from './engine.js'
const fabric = (c, s = 1.92) => mat(c, 'cloth', s, 4, 0.025)
const twill = (c) => mat(c, 'serge', 1.5, 4, 0.025)
const hide = (c, p = 0.05) => mat(c, 'grain', 1.46, 4, p)
const black = hide(0x161820),
  charcoal = fabric(0x25292c),
  white = hide(0xe4d9bd),
  silver = mat(0x8e9393, 'steel', 1.15, 4, 0.43)
const model = [
  { top: 0x9b4831, trim: 0x803828, pants: 0x354660, skin: 0x9f6348, hair: 0x301f1b },
  { top: 0x276457, trim: 0x22463a, pants: 0x816c53, skin: 0x764332, hair: 0x211917 },
  { top: 0xb18a4b, trim: 0x785a38, pants: 0x303943, skin: 0xbd7f60, hair: 0x543527 },
]
function cloth(g, m, rings, k = 0.003, power = 0.89) {
  return loft(g, m, rings, 24, power, ([x, y, z], a, i) => {
    const w = k * (Math.sin(7 * a + i * 0.53) + 0.53 * Math.cos(4 * a - i * 1.3))
    return [x + w * Math.sin(a), y + k * Math.sin(a * 3 + i), z - w * Math.cos(a)]
  })
}
function face(g, id, skin, hair, trim) {
  loft(
    g,
    skin,
    [
      [-0.211, 0.087, 0.078, -0.019],
      [-0.171, 0.072, 0.069, -0.021],
      [-0.13, 0.064, 0.065, -0.018],
      [-0.093, 0.064, 0.067, -0.016],
      [-0.055, 0.069, 0.071, -0.012],
    ],
    20,
  )
  portrait(g, id, hair)
  if (id === 1) {
    loft(
      g,
      charcoal,
      [
        [0.034, 0.095, 0.112, -0.003],
        [0.061, 0.098, 0.114, -0.004],
        [0.089, 0.091, 0.105, -0.007],
        [0.124, 0.068, 0.078, -0.009],
        [0.141, 0.04, 0.05, -0.01],
        [0.146, 0, 0],
      ],
      32,
    )
    loft(
      g,
      charcoal,
      [
        [0.03, 0.094, 0.111, -0.003],
        [0.031, 0.1, 0.117, -0.003],
        [0.036, 0.103, 0.12, -0.003],
        [0.066, 0.101, 0.117, -0.004],
        [0.07, 0.096, 0.113, -0.004],
      ],
      32,
    )
    box(g, trim, 0, 0.05, 0.117, 0.042, 0.022, 0.004)
    for (let j = -1; j <= 1; j++)
      box(g, white, j * 0.008, 0.05, 0.1195, 0.004, 0.011, 0.001).rotation.z = -0.32
  }
}
// A separate transform lets the brim catch a shot independently of the head.
export function headwear(id, choice = model[id]) {
  if (id === 1) return null
  const g = new T.Group()
  if (id === 2) {
    const trim = fabric(choice.trim)
    const crown = [
      [-0.046, 0.091, 0.109],
      [-0.043, 0.102, 0.118],
      [-0.023, 0.103, 0.12],
      [0.002, 0.102, 0.116],
      [0.03, 0.087, 0.098],
      [0.05, 0.055, 0.064],
      [0.055, 0, 0],
    ]
    // Stitch along the crown vertices so the seams stay on its surface.
    const cap = loft(g, trim, crown, 36, 0.92)
    const points = cap.geometry.attributes.position
    for (let j = 3; j < 36; j += 6) {
      const seam = crown.map(([y], i) => {
        const k = i * 37 + j
        return [y, 0.0014, 0.0014, points.getZ(k), points.getX(k)]
      })
      loft(g, trim, seam, 4)
    }
    loft(
      g,
      trim,
      [
        [-0.044, 0, 0, 0.129],
        [-0.044, 0.098, 0.068, 0.129],
        [-0.038, 0.098, 0.068, 0.129],
        [-0.038, 0, 0, 0.129],
      ],
      24,
      0.82,
      ([x, y, z]) => [x, y - 1.5 * x * x - 0.095 * (z - 0.116), z],
    )
    box(g, white, 0, -0.014, 0.12, 0.048, 0.022, 0.004)
    for (let j = -1; j <= 1; j++)
      box(g, trim, j * 0.009, -0.014, 0.123, 0.005, 0.014, 0.002).rotation.z = -0.32
  } else {
    const felt = fabric(0x99663c)
    const leather = hide(0x392624)
    loft(
      g,
      felt,
      [
        [-0.046, 0, 0],
        [-0.046, 0.109, 0.127],
        [-0.046, 0.176, 0.194],
        [-0.042, 0.183, 0.2],
        [-0.035, 0.181, 0.2],
        [-0.035, 0.109, 0.127],
        [0.019, 0.106, 0.124],
        [0.056, 0.088, 0.109],
        [0.063, 0.075, 0.097],
        [0.046, 0.062, 0.082],
        [0.044, 0, 0],
      ],
      48,
      1,
      ([x, y, z], a, i) => [
        x,
        y + (i >= 2 && i <= 4 ? x * x * 1.18 - z * 0.047 : i > 6 ? -x * x * 0.81 : 0),
        z,
      ],
    )
    cyl(g, leather, 0, -0.014, 0, 0.11, 0.028, 0.112, 36).scale.z = 1.17
    box(g, mat(0xe2ab5b, 'steel', 1.37, 4, 0.45), 0.108, -0.013, 0.012, 0.01, 0.022, 0.034, 0.003)
  }
  return {
    g: cast(batch(g)),
    name: id === 0 ? 'Chapéu' : 'Boné',
    height: id === 0 ? 0.105 : 0.087,
    w: id === 0 ? 0.35 : 0.214,
    h: 0.107,
    d: id === 0 ? 0.39 : 0.25,
  }
}
// The same cross sections drive the shirt and its sewn-on panels.
const chest = [
  [-0.232, 0.163, 0.117],
  [-0.209, 0.175, 0.13],
  [-0.187, 0.172, 0.126],
  [-0.155, 0.172, 0.125],
  [-0.11, 0.174, 0.124],
  [-0.063, 0.189, 0.133],
  [-0.015, 0.199, 0.136],
  [0.049, 0.218, 0.144],
  [0.089, 0.222, 0.136],
  [0.122, 0.221, 0.121],
  [0.146, 0.211, 0.11],
  [0.164, 0.164, 0.096],
  [0.178, 0.089, 0.077],
  [0.177, 0.001, 0.001],
]
function shirtFront(x, y) {
  const i = chest.findIndex((r) => r[0] >= y)
  const a = chest[i - 1],
    b = chest[i]
  const t = (y - a[0]) / (b[0] - a[0])
  return mix(a[2], b[2], t) * (1 - Math.abs(x / mix(a[1], b[1], t)) ** (2 / 0.89)) ** (0.89 / 2)
}
function uniform(g, id, top, trim) {
  cloth(g, top, chest, 0.0019)
  loft(
    g,
    trim,
    [
      [0.155, 0.089, 0.083],
      [0.168, 0.1, 0.094],
      [0.18, 0.096, 0.089],
      [0.186, 0.09, 0.083],
      [0.186, 0.067, 0.067],
      [0.164, 0.068, 0.063],
    ],
    28,
    1,
    ([x, y, z]) => [x, y - 0.025 * z, z + 0.003],
  )
  // Follow the chest curvature even at the corners of each pocket.
  function patch(m, rows, lift) {
    loft(g, m, rows, 14, 0.54, ([x, y, z]) => [x, y, z + lift + shirtFront(x, y)])
  }
  if (id === 0) {
    patch(
      trim,
      chest.slice(1, 11).map(([y]) => [y, 0.014, 0.004]),
      0.004,
    )
    for (let j = 0; j < 6; j++) {
      const y = 0.108 - j * 0.059
      sphere(g, silver, 0, y, shirtFront(0, y) + 0.009, 0.005, 0.005, 0.0025, 7)
    }
    for (const k of [-1, 1]) {
      const x = k * 0.097
      patch(
        top,
        [
          [-0.025, 0.001, 0.001, 0, x],
          [-0.011, 0.05, 0.004, 0, x],
          [0.049, 0.051, 0.006, 0, x],
          [0.073, 0.051, 0.005, 0, x],
          [0.076, 0.051, 0.001, 0, x],
        ],
        0.006,
      )
      patch(
        trim,
        [
          [0.04, 0.001, 0.001, 0, x],
          [0.052, 0.052, 0.003, 0, x],
          [0.077, 0.052, 0.003, 0, x],
          [0.079, 0.052, 0.001, 0, x],
        ],
        0.012,
      )
      sphere(g, silver, x, 0.055, shirtFront(x, 0.055) + 0.016, 0.004, 0.004, 0.002, 7)
      patch(
        trim,
        [
          [0.088, 0.002, 0.001, 0, k * 0.082],
          [0.134, 0.045, 0.005, 0, k * 0.061],
          [0.162, 0.041, 0.005, 0, k * 0.052],
          [0.174, 0.018, 0.003, 0, k * 0.042],
        ],
        0.009,
      )
    }
  } else if (id === 1) {
    line(
      g,
      silver,
      [
        [-0.078, 0.177, 0.052],
        [-0.06, 0.14, 0.116],
        [-0.04, 0.092, 0.143],
        [0, 0.057, 0.149],
        [0.04, 0.092, 0.143],
        [0.06, 0.14, 0.116],
        [0.078, 0.177, 0.052],
      ],
      0.0023,
      18,
      false,
      5,
    )
    box(g, silver, 0.002, 0.043, 0.15, 0.018, 0.032, 0.004).rotation.z = -0.13
  } else {
    // Padded vest with side panels, shoulder straps, webbing and pockets.
    loft(
      g,
      charcoal,
      [
        [-0.162, 0.169, 0.123],
        [-0.153, 0.19, 0.14],
        [-0.104, 0.196, 0.147],
        [-0.014, 0.215, 0.16],
        [0.066, 0.212, 0.163],
        [0.104, 0.178, 0.157],
        [0.124, 0.139, 0.133],
        [0.138, 0.105, 0.085],
      ],
      28,
      0.72,
    )
    for (const k of [-1, 1]) {
      const x = k * 0.119
      loft(
        g,
        charcoal,
        [
          [0.06, 0.044, 0.149, 0, x],
          [0.129, 0.043, 0.132, 0, x],
          [0.165, 0.042, 0.102, 0, x],
          [0.184, 0.041, 0.073, 0, x],
          [0.185, 0.04, 0.004, 0, x],
        ],
        16,
        0.64,
      )
      box(g, black, x, 0.12, 0.135, 0.082, 0.039, 0.019).rotation.x = -0.4
      box(g, trim, x, 0.122, 0.144, 0.052, 0.038, 0.013).rotation.x = -0.4
      const pouch = group(g, k * 0.084, -0.088, 0.146)
      pouch.rotation.y = k * 0.21
      loft(
        pouch,
        trim,
        [
          [-0.051, 0.069, 0.01],
          [-0.048, 0.074, 0.028],
          [0.036, 0.074, 0.029],
          [0.045, 0.07, 0.023],
          [0.046, 0.068, 0],
        ],
        16,
        0.45,
      )
      box(pouch, charcoal, 0, 0.022, 0.029, 0.14, 0.034, 0.009)
      for (const s of [-1, 1]) box(pouch, black, s * 0.038, 0.005, 0.035, 0.02, 0.062, 0.009)
    }
    for (let j = 0; j < 3; j++) {
      const y = 0.071 - j * 0.037
      box(g, black, 0, y, 0.162, 0.234, 0.02, 0.006)
      for (let i = -2; i <= 2; i++) box(g, charcoal, i * 0.044, y, 0.166, 0.006, 0.022, 0.005)
    }
    box(g, trim, -0.065, 0.052, 0.17, 0.088, 0.04, 0.006)
    for (let j = -1; j <= 1; j++)
      box(g, white, -0.065 + j * 0.016, 0.052, 0.175, 0.009, 0.024, 0.003).rotation.z = -0.36
  }
}

function boot(g, id, trim) {
  const leather = id === 0 ? hide(0x573526) : charcoal
  const shape = ([x, y, z]) => [x * (1 + 0.58 * z), y, z]
  loft(
    g,
    black,
    [
      [-0.064, 0.001, 0.001],
      [-0.064, 0.06, 0.133, 0.007],
      [-0.057, 0.066, 0.142, 0.009],
      [-0.037, 0.066, 0.142, 0.009],
      [-0.031, 0.064, 0.139, 0.009],
      [-0.03, 0.06, 0.134, 0.009],
    ],
    20,
    0.64,
    shape,
  )
  loft(
    g,
    leather,
    [
      [-0.038, 0.063, 0.137, 0.009],
      [-0.01, 0.064, 0.134, 0.007],
      [0.009, 0.062, 0.128, 0.003],
      [0.02, 0.06, 0.106, -0.015],
      [0.029, 0.059, 0.087, -0.03],
      [0.063, 0.058, 0.069, -0.048],
      [0.089, 0.06, 0.07, -0.051],
      [0.1, 0.055, 0.063, -0.05],
      [0.098, 0.036, 0.042, -0.05],
    ],
    20,
    0.76,
    shape,
  )
  for (let j = 0; j < 4; j++) {
    const y = 0.061 - 0.009 * j,
      z = 0.026 + 0.009 * j
    line(
      g,
      trim,
      [
        [-0.035, y - 0.004, z - 0.008],
        [0, y, z],
        [0.035, y + 0.004, z - 0.008],
      ],
      0.003,
      4,
      false,
      4,
    )
  }
}

export function hand(g, skin, s) {
  loft(
    g,
    skin,
    [
      [-0.023, 0.009, 0.033],
      [-0.012, 0.019, 0.043],
      [0.014, 0.026, 0.047],
      [0.048, 0.03, 0.041],
      [0.071, 0.029, 0.033, 0, -s * 0.003],
      [0.092, 0.021, 0.026, 0, -s * 0.004],
      [0.098, 0, 0],
    ],
    14,
    0.86,
  )
  // Each fingertip curls inward, a little more towards the little finger.
  for (let j = 0; j < 4; j++) {
    const l = [0.055, 0.069, 0.076, 0.07][j],
      z = (j - 1.5) * 0.021
    const r = [0.009, 0.0104, 0.011, 0.0106][j]
    const bend = 0.022 + (3 - j) * 0.006
    loft(
      g,
      skin,
      [
        [-l - 0.006, 0.003, 0.004],
        [-l, r * 0.77, r * 0.8],
        [-l * 0.81, r * 0.91, r * 0.88],
        [-l * 0.52, r, r * 0.94],
        [-l * 0.23, r * 1.09, r],
        [0.008, r * 1.15, r * 1.08],
      ],
      8,
      1,
      ([x, y, w]) => [x + s * (0.005 - bend * (y / l) ** 2), y, z * (1 - y * 0.6) + w],
    )
  }
  loft(
    g,
    skin,
    [
      [-0.028, 0.003, 0.003, 0.052, -s * 0.029],
      [-0.022, 0.01, 0.011, 0.053, -s * 0.028],
      [0.003, 0.013, 0.012, 0.049, -s * 0.024],
      [0.025, 0.016, 0.017, 0.035, -s * 0.02],
      [0.05, 0.014, 0.018, 0.022, -s * 0.015],
      [0.062, 0.008, 0.01, 0.021, -s * 0.01],
    ],
    10,
  )
}
// The meshes rotate independently. Near their junction, blend the
// shading towards a common radial normal in the relaxed pose, once at load.
function elbowSurface(g, skin, side, upper, rings) {
  const sides = 16
  const arm = loft(g, skin, rings, sides)
  const { position, normal } = arm.geometry.attributes
  const n = v(),
    out = v()
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i)
    const distance = Math.abs(y - (upper ? -0.15 : 0.132))
    if (distance >= 0.049) continue
    const a = ((i % (sides + 1)) * 2 * PI) / sides,
      x = Math.sin(a),
      z = -Math.cos(a)
    out.set(x, (upper ? -1 : 1) * (0.05 * x * side - 0.14 * z), z).normalize()
    n.fromBufferAttribute(normal, i)
      .lerp(out, 0.91 * (1 - distance / 0.049))
      .normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
  }
}
export function human(index, id, choice = model[id]) {
  const top = twill(choice.top),
    trim = fabric(choice.trim),
    pants = twill(choice.pants)
  // Keep exposed skin close to the portrait even in alternate outfits.
  const tint = new T.Color(model[id].skin).lerp(new T.Color(choice.skin), 0.12)
  const skin = hide(tint.getHex()),
    hair = mat(choice.hair, 'cloth', 1.86, 4, 0.055, 3, 1),
    g = new T.Group()
  const s = index >= 10 ? 1 : -1
  if (index === 0) face(g, id, skin, hair, trim)
  else if (index === 1) uniform(g, id, top, trim)
  else if (index === 2) {
    cloth(
      g,
      top,
      [
        [-0.108, 0.15, 0.108],
        [-0.081, 0.164, 0.119],
        [-0.072, 0.177, 0.131],
        [-0.052, 0.18, 0.134],
        [-0.037, 0.171, 0.125],
        [-0.022, 0.177, 0.128],
        [0.001, 0.169, 0.123],
        [0.019, 0.168, 0.122],
        [0.053, 0.16, 0.11],
        [0.111, 0.157, 0.112],
        [0.124, 0.001, 0.001],
      ],
      0.0036,
    )
  } else if (index === 3) {
    cloth(
      g,
      pants,
      [
        [-0.106, 0.034, 0.052],
        [-0.075, 0.153, 0.109],
        [-0.021, 0.178, 0.127],
        [0.032, 0.175, 0.126],
        [0.049, 0.167, 0.117],
        [0.078, 0.149, 0.103],
        [0.08, 0.001, 0.001],
      ],
      0.0025,
    )
    loft(
      g,
      black,
      [
        [0.016, 0.17, 0.121],
        [0.019, 0.184, 0.136],
        [0.061, 0.184, 0.136],
        [0.065, 0.178, 0.131],
        [0.064, 0.157, 0.113],
      ],
      28,
      0.78,
    )
    box(g, silver, 0, 0.041, 0.138, 0.068, 0.035, 0.009)
    box(g, black, 0, 0.041, 0.143, 0.053, 0.024, 0.003)
    box(g, silver, 0.02, 0.041, 0.146, 0.03, 0.005, 0.004)
    for (const k of [-1, 1]) {
      box(g, pants, k * 0.088, 0.041, 0.127, 0.017, 0.055, 0.014).rotation.y = k * 0.31
      box(g, pants, k * 0.108, 0.041, -0.117, 0.017, 0.055, 0.014).rotation.y = -k * 0.41
    }
  } else
    switch ((index - 4) % 6) {
      case 0:
        cloth(
          g,
          pants,
          [
            [-0.255, 0, 0],
            [-0.238, 0.047, 0.054],
            [-0.22, 0.061, 0.071],
            [-0.201, 0.064, 0.071],
            [-0.18, 0.072, 0.083],
            [-0.154, 0.078, 0.087],
            [-0.12, 0.073, 0.085],
            [-0.01, 0.089, 0.096],
            [0.096, 0.097, 0.105],
            [0.188, 0.095, 0.108],
            [0.238, 0.071, 0.088],
            [0.248, 0, 0],
          ],
          0.0046,
        )
        if (id !== 0) {
          box(g, pants, s * 0.088, 0.01, 0, 0.023, 0.136, 0.109, 0.01)
          box(g, charcoal, s * 0.096, 0.061, 0, 0.022, 0.024, 0.12)
        }
        break
      case 1:
        cloth(
          g,
          pants,
          [
            [-0.192, 0.049, 0.06],
            [-0.161, 0.072, 0.079],
            [-0.145, 0.073, 0.075],
            [-0.128, 0.066, 0.067],
            [-0.072, 0.06, 0.068],
            [0.055, 0.08, 0.082],
            [0.108, 0.073, 0.078],
            [0.13, 0.074, 0.074],
            [0.184, 0.073, 0.084],
            [0.22, 0.024, 0.031],
          ],
          0.004,
        )
        break
      case 2:
        boot(g, id, trim)
        break
      case 3:
        // A single shoulder slope reaches inwards under the shirt.
        cloth(
          g,
          top,
          [
            [-0.037, 0.06, 0.067],
            [-0.033, 0.07, 0.075],
            [-0.02, 0.072, 0.077],
            [0.003, 0.073, 0.079],
            [0.04, 0.081, 0.084],
            [0.094, 0.083, 0.089, 0, -s * 0.004],
            [0.139, 0.082, 0.09, 0, -s * 0.013],
            [0.16, 0.076, 0.085, 0, -s * 0.022],
            [0.18, 0.067, 0.073, 0, -s * 0.036],
            [0.193, 0.05, 0.057, 0, -s * 0.051],
            [0.204, 0.001, 0.001, 0, -s * 0.067],
          ],
          0.0024,
        )
        loft(
          g,
          trim,
          [
            [-0.041, 0.065, 0.072],
            [-0.039, 0.078, 0.085],
            [-0.017, 0.078, 0.085],
            [-0.014, 0.069, 0.073],
          ],
          18,
        )
        elbowSurface(g, skin, s, true, [
          [-0.199, 0, 0, -0.009],
          [-0.18, 0.037, 0.039, -0.008],
          [-0.152, 0.047, 0.05, -0.004],
          [-0.129, 0.05, 0.055],
          [-0.093, 0.057, 0.062, 0.005],
          [-0.064, 0.061, 0.068, 0.004],
          [-0.034, 0.062, 0.067],
          [0.02, 0.062, 0.067],
        ])
        break
      case 4:
        elbowSurface(g, skin, s, false, [
          [-0.149, 0.024, 0.027],
          [-0.122, 0.03, 0.034],
          [-0.079, 0.034, 0.038],
          [-0.004, 0.044, 0.047, 0.004],
          [0.052, 0.053, 0.054, 0.006, -s * 0.003],
          [0.089, 0.052, 0.054, 0.004, -s * 0.004],
          [0.128, 0.047, 0.05, 0, -s * 0.003],
          [0.154, 0.044, 0.045, -0.004],
          [0.174, 0.03, 0.03, -0.007],
          [0.186, 0, 0, -0.006],
        ])
        if (s === 1) {
          cyl(g, black, 0, -0.088, 0, 0.037, 0.026).scale.z = 1.1
          cyl(g, silver, 0.039, -0.087, 0, 0.019, 0.011).rotation.z = half
        }
        break
      case 5:
        hand(g, skin, s)
    }
  return cast(batch(g))
}
export function prepareWardrobe(target) {
  target.parts.forEach((o, i) => {
    o.rigIndex = i
    o.restQuaternion = o.g.quaternion.clone()
    o.uniform ??= target.bare ? new T.Group() : human(i, target.id)
    o.dummy = new T.Group()
    if (o.g.children.length) o.dummy.add(...o.g.children.slice())
    o.g.add(o.dummy)
  })
}

// Pose all segments around the same bind-pose pivots used by the solver.
// An actor can switch to dynamic bodies at any point in a stagger.
const quat = (x = 0, y = 0, z = 0) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'ZYX'))
const smooth = (x) => {
  x = clamp(x, 0, 1)
  return x * x * (3 - 2 * x)
}
const pulse = (t, r, d) => smooth(t / r) * (1 - smooth((t - r) / d))
export function resetActor(a, human) {
  Object.assign(a, {
    human,
    patrol: null,
    supported: 0,
    fallen: false,
    hp: 100,
    time: 0,
    phase: range(0, 6.28),
    alertDelay: range(0.055, 0.235),
    startle: range(0.65, 1.23),
    reaction: null,
    since: 8,
    alert: 8,
    leg: 0,
    foot: 0,
    ground: null,
    // Where the last wound is and which limbs have one.
    sore: null,
    hurt: {},
    // The pistol in the hand of someone down, see lastStand.js. `threat` is
    // where the danger is and `mercy` the moment they gave up.
    hold: null,
    threat: null,
    mercy: null,
    floorTime: 0,
    leant: 0,
    arm: 0,
    legLoad: 0,
    quiet: 0,
    contact: v(),
    lean: 1,
    travel: v(),
    destination: v(),
    begin: v(),
    stride: v(),
    dirX: 0,
    dirZ: -1,
    turn: 0,
    collapse: null,
    sway: null,
    tension: null,
    temper: temper(),
    landing: 0,
    stepFoot: 1,
    intensity: 0,
    kind: '',
    criticalAge: 0,
  })
  for (const p of a.parts) {
    p.g.clear()
    p.g.add(human ? p.uniform : p.dummy)
    p.momentum = v()
    p.spin = v()
    p.prevRotation = null
    p.prevAnchor = null
  }
}
export function takeDamage(a, o, damage, fatal = false) {
  const i = o.rigIndex
  if (fatal) {
    a.hp = 0
    return
  }
  const scale = i === 0 ? 1.65 : i < 4 ? 1 : (i - 4) % 6 < 3 ? 0.8 : 0.65
  a.hp = Math.max(0, a.hp - Math.max(1, Math.round(damage * scale)))
}
export function wound(a, o, hit, direction, damage, factor, load, shot, fatal) {
  const i = o.rigIndex,
    limb = i >= 4,
    leg = limb && (i - 4) % 6 < 3,
    hand = limb && !leg
  const offset = hit.point.clone().sub(a.parts[1].g.position).applyQuaternion(a.inv)
  const r = direction.clone().applyQuaternion(a.inv)
  a.contact.copy(hit.point).sub(o.g.position).applyQuaternion(o.g.quaternion.clone().invert())
  const side = limb ? (i < 10 ? -1 : 1) : a.contact.x >= 0 ? 1 : -1
  // Signed moment about the actor's up axis, also for rear and oblique hits.
  a.turn = clamp((offset.z * r.x - offset.x * r.z) * 4.6, -1, 1)
  takeDamage(a, o, damage, fatal)
  // Keep the actor's current local rotations and support points. A second hit
  // can then start mid-step without straightening the limbs in one frame.
  for (const bone of a.parts) {
    bone.prevRotation = bone.poseRotation?.clone()
    bone.prevAnchor = bone.anchor?.clone()
  }
  if (a.patrol && !a.weapon.loose) {
    a.weapon.previous = {
      position: a.weapon.g.position.clone(),
      rotation: a.weapon.g.quaternion.clone(),
    }
  }
  // A pellet striking the shin in the same volley must not cancel the
  // withdrawal already started at the ankle.
  a.foot = i === 6 || i === 12 ? side : leg && a.since < 0.04 && a.foot === side ? side : 0
  a.kind = leg ? 'leg' : hand ? 'arm' : ['head', 'chest', 'belly', 'hip'][i]
  if (leg) {
    a.leg = side
    a.legLoad += load
  }
  if (hand) a.arm = side
  a.lean = side
  a.since = 0
  a.intensity = clamp(0.46 * factor + damage / 64, 0.44, 1.46)
  const falling = !a.hp || a.legLoad >= 1
  const response = (a.reaction = balance(a, leg, leg ? side : a.leg || side, factor, falling))
  a.dirX = r.x
  a.dirZ = r.z
  const gives = falling && leg ? givesWay(a, response, side, a.sore.spot) : null
  a.stepFoot = leg ? side : Math.sign(response.side) || -a.stepFoot
  const radius = a.id === 0 ? 1.3 : 0.81
  a.begin.copy(a.travel)
  const stride = v(r.x + 0.16 * response.side * Math.abs(r.z), 0, r.z).clampLength(0, 1.15)
  a.destination
    .copy(a.begin)
    .addScaledVector(stride, clamp(0.2 * a.intensity * response.step, 0.08, 0.36))
    .clampLength(0, radius)
  a.stride
    .copy(stride)
    .multiplyScalar(a.leg && a.hp > 29 && a.legLoad < 1 ? 0.54 * response.step : 0)
    .add(a.destination)
    .clampLength(0, radius)
    .sub(a.destination)
  const buckle = falling && (leg || (a.leg && i !== 0 && a.legLoad >= 0.7))
  // Everything but a leg is decided by where the line of fire crossed.
  if (!buckle && !leg) {
    const plan = foresee(a, o, shot, direction, factor, falling)
    if (!falling || plan.hold) stagger(a, plan, direction, factor)
    else a.sway = null
    if (falling)
      a.collapse = {
        duration: plan.hold ? Infinity : 0.085 * response.delay,
        knee: 0,
        side: plan.side,
        plan,
      }
    return
  }
  a.sway = null
  if (falling) {
    // Brief last attempt to steady the trunk. A damaged leg yields first.
    const hold =
      (a.foot ? 0.392 * response.delay : 0.395 + 0.034 * (response.delay - 1)) * (gives?.time || 1)
    // Off the hurt foot, one or two hops on the other one come first.
    const hops =
      gives && a.sore.spot === 'foot' && a.hp && !a.patrol?.walk && !(a.hurt.legL && a.hurt.legR)
        ? Math.round(range(-0.2, 1.1) + 1.4 * a.temper.grit)
        : 0
    const hopping = 0.3 * hops
    a.collapse = {
      duration: hold + hopping,
      hops,
      sit: gives?.sit || 0,
      share: hopping / (hold + hopping),
      knee: a.leg,
      side,
      plan: buckling(a, gives),
    }
  }
}
const reactions = {
  head: 'Atordoado',
  chest: 'Tórax ferido',
  belly: 'Abdômen',
  hip: 'Quadril',
  arm: 'Braço ferido',
  leg: 'Perna ferida',
}
const postures = { kneel: 'Ajoelhado', sit: 'Sentado' }
function postureName(a, g) {
  const { hold } = a
  if (hold && !g.moving) {
    if (hold.draw < 1) return 'Sacando a pistola'
    if (a.patrol?.mode === 'fire' || a.patrol?.kick > 0.02) return 'Atirando'
    if (hold.aim > 0.6) return 'Apontando'
  }
  if (a.mercy && !g.moving) return 'Desistiu'
  if (g.moving) return g.posture === 'kneel' || g.posture === 'sit' ? 'Se erguendo' : 'Virando'
  if (g.drag) return 'Se arrastando'
  return postures[g.posture] || 'No chão'
}
export function actorState(a) {
  if (a.sway?.lethal) return 'Cambaleando'
  if (a.hp === 0) return 'Sem vida'
  if (a.fallen && a.ground) return postureName(a, a.ground)
  if (a.fallen) return a.collapse || a.parts[1].g.position.y > 0.6 ? 'Caindo' : 'No chão'
  if (a.leg && ((a.since < 2.7 && a.kind === 'leg') || (a.patrol?.walk > 0.25 && !a.patrol.recovering)))
    return 'Mancando'
  if (a.patrol && !a.patrol.recovering && a.since > 1.2) {
    if (a.weapon.loose && a.patrol.disarmedAt != null && a.time - a.patrol.disarmedAt < 1.15)
      return 'Desarmado'
    return a.patrol.state
  }
  if (a.hp <= 29) return 'Crítico'
  return reactions[a.kind] || ''
}
// The hand that drew the pistol keeps it, whatever is wounded later.
export const gripSide = (a) => a.weapon.side || -1
// Everyone here is right-handed (-1). With that arm wounded the pistol goes to
// the other hand, which is slower and shakes.
export const offHand = (a) => a.weapon.small && gripSide(a) > 0
// Brings the weapon from across the chest up to the shoulder, pointing at
// `mark`. The hands follow it as usual.
function shoulderWeapon(a, p, pose, grip, chest, thorax, home) {
  const w = smooth(p.aim),
    { small } = a.weapon,
    side = gripSide(a),
    shaky = offHand(a) ? 0.028 : 0
  const centre = v(0, 1.45, 0.01).sub(home[1]).applyQuaternion(chest).add(thorax)
  const way = p.mark.clone().sub(a.origin).applyQuaternion(a.inv).sub(centre)
  const aimed = new T.Quaternion().setFromEuler(
    new T.Euler(
      Math.atan2(way.y, Math.hypot(way.x, way.z)) +
        (small ? 0.15 : 0.05) * p.kick * (shaky ? 1.7 : 1) +
        shaky * (Math.sin(7.3 * a.time) + 0.6 * Math.sin(11.9 * a.time)),
      Math.atan2(-way.x, -way.z) + shaky * (Math.sin(5.9 * a.time + 1) + 0.5 * Math.sin(13.1 * a.time)),
      shaky * 6 * side,
      'YXZ',
    ),
  )
  grip.lerp(
    (small
      ? v(-side * (a.arm ? 0.1 : 0.035), 0.035, -0.46 + 0.04 * p.kick)
      : v(0.15, -0.015, -0.27 + 0.045 * p.kick)
    )
      .applyQuaternion(aimed)
      .add(centre),
    w,
  )
  pose.slerp(aimed, w)
}
// Targets are attached to moving body segments in actor space. The elbow
// pole keeps the arm in front of the torso as the hand closes the gap.
function protectiveReach(a, s, shoulder, elbow, pivot, palm, upper, lower, weight) {
  const p = a.parts
  const at = (i, x, y, z) => v(x, y, z).applyQuaternion(p[i].orientation).add(p[i].center)
  let goal,
    pole = v(s * 0.83, -0.85, 0.59)
  const x = clamp(a.contact.x, -0.129, 0.129)
  const y = clamp(a.contact.y, -0.085, 0.085)
  const rear = a.contact.z < -0.055
  switch (a.kind) {
    case 'head':
      goal = at(0, s * 0.118, clamp(y, -0.046, 0.025), rear ? -0.015 : 0.049)
      pole.set(s * 0.37, -0.39, 1)
      break
    case 'chest':
      goal = at(1, rear ? s * 0.195 : x, y, rear ? 0.012 : 0.175)
      break
    case 'belly':
      goal = at(2, rear ? s * 0.19 : x, 0.58 * y, rear ? -0.021 : 0.162)
      break
    case 'hip':
      goal = at(3, s * 0.156, 0.021, 0.111)
      break
    case 'arm':
      goal = at(1, -s * 0.257, -0.163, 0.147)
      pole.set(s * 0.23, -0.95, 0.92)
      break
    case 'leg':
      // As far down the leg as someone on their feet reaches.
      goal = at(
        s < 0 ? 4 : 10,
        s * 0.049,
        a.sore?.i % 6 === 4 ? clamp(a.sore.at.y, -0.06, 0.15) : -0.04,
        a.sore?.at.z < -0.03 && a.sore.i % 6 === 4 ? -0.09 : 0.107,
      )
      pole.set(s * 0.89, -0.47, -0.15)
      break
    default:
      return
  }
  reachPoint(
    shoulder,
    elbow,
    pivot,
    palm,
    upper,
    lower,
    weight,
    goal,
    pole.applyQuaternion(p[1].orientation),
    true,
  )
}
function reachPoint(shoulder, elbow, pivot, palm, upper, lower, weight, goal, pole, raised = false) {
  const upperRest = elbow.clone().sub(pivot),
    lowerRest = palm.clone().sub(elbow)
  const u = upperRest.length(),
    l = lowerRest.length()
  const aim = goal.sub(shoulder)
  const distance = clamp(aim.length(), 0.222, u + l - 0.003)
  aim.normalize()
  pole.addScaledVector(aim, -pole.dot(aim)).normalize()
  const along = (u * u - l * l + distance * distance) / (2 * distance)
  const bend = Math.sqrt(Math.max(0, u * u - along * along))
  const arm = aim.clone().multiplyScalar(along).addScaledVector(pole, bend)
  const forearm = aim.multiplyScalar(distance).sub(arm)
  const swing = new T.Quaternion().setFromUnitVectors(upperRest.normalize(), arm.normalize())
  const turn = new T.Quaternion().setFromUnitVectors(lowerRest.normalize(), forearm.normalize())
  if (raised) {
    // Halfway to the head the forearm is a half turn from where it hangs and
    // the shortest path flips over. Blend the bend of the elbow instead.
    const bent = upper.clone().invert().multiply(lower)
    turn.setFromUnitVectors(lowerRest.applyQuaternion(swing), forearm).multiply(swing)
    bent.slerp(swing.clone().invert().multiply(turn), weight)
    upper.slerp(swing, weight)
    lower.copy(upper).multiply(bent)
    return
  }
  upper.slerp(swing, weight)
  lower.slerp(turn, weight)
}
// How far back each hop goes.
const HOP = 0.13
export function animateActor(a, dt) {
  a.time += dt
  a.since += dt
  a.alert += dt
  const p = a.parts,
    age = a.since,
    k = a.id
  // On their feet the balance decides. `fall` is the short handover to the
  // solver of a body that is already going down.
  balanceStep(a, dt)
  const sway = a.sway,
    awake = sway?.lethal ? sway.left * sway.guard : 1
  const fall = sway ? null : a.collapse
  const patrol = a.patrol
  if (patrol && !fall && !patrol.posed) (patrol.brain || patrolStep)(a, dt)
  const walk = patrol && !fall && !patrol.recovering
  const duck = patrol?.duck || 0,
    // Only attackers: the head down behind low cover, and the run.
    tucked = patrol?.tuck || 0,
    rush = patrol?.rush || 0
  const response = a.reaction
  const lateral = response?.side || 0
  const drive = response?.forward ?? 1
  const kneeSide = fall?.knee || 0
  const sit = fall?.sit || 0
  // The hops come before the leg gives way.
  const share = fall?.share || 0,
    lapse = fall ? clamp(age / fall.duration, 0, 1) : 0
  const phase = clamp((lapse - share) / (1 - share), 0, 1)
  const hop = share ? Math.min(1, lapse / share) * fall.hops : 0
  const bounce = share && lapse < share ? Math.sin(PI * (hop % 1)) : 0
  const sink = kneeSide ? smooth((phase - 0.08) * 0.84) : 0
  const release = fall ? smooth(phase) : 0
  // Keep the recoil through handover. Recovering the torso too early
  // would reverse its angular momentum just as the joints go dynamic.
  const recoil = fall && !kneeSide
  // Leave some asymmetry, but don't let a random shoulder drop cancel
  // an already lateral recoil before the joints take over.
  const recoilSide = recoil ? lateral * release * (1 - 0.7 * Math.abs(a.dirX)) : 0
  // With no brace the knees give way and only momentum carries the arms.
  const effort = recoil && !fall.plan.brace ? 0.15 : 1
  const hit = sway ? 0 : (recoil ? smooth(phase / 0.92) : pulse(age, 0.083, 0.32)) * a.intensity,
    settle = smooth((age - 0.07) / 0.27)
  const pain = pulse(age, 0.32, 0.95) * a.intensity * (recoil ? 0.22 * effort : sway ? 0.45 * awake : 1)
  const alarm = pulse(a.alert - a.alertDelay, 0.19, 0.74 * a.startle) * a.startle
  const shield = patrol && a.weapon.loose && patrol.danger ? 0.5 * patrol.walk + 0.24 * duck : 0
  const cover = Math.max(shield, alarm * (patrol ? 0.58 : 1)) * (1 - 0.55 * Number(a.hp <= 29))
  if (a.hp <= 29 && !fall && !sway?.lethal) a.criticalAge += dt
  const critical = smooth((a.criticalAge - 0.06) / 0.59) * (1 - duck)
  const transition = 1 - smooth(age / (fall && !kneeSide ? 0.083 : 0.102))
  function blend(i, q) {
    if (transition && p[i].prevRotation) q.slerp(p[i].prevRotation, transition)
    p[i].poseRotation = q
    return q
  }
  function anchor(i, pos) {
    if (transition && p[i].prevAnchor) pos.lerp(p[i].prevAnchor, transition)
    p[i].anchor = pos
    return pos
  }
  const breeze = Math.sin(2.23 * a.time + a.phase)
  const slip = smooth(age / ((kneeSide ? 0.49 : 0.62) * (response?.step || 1)))
  const swayStep = sway ? 0 : pulse(age, 0.42, 1.3) * lateral * 0.038 * Math.abs(a.dirZ)
  const stagger = a.stride.lengthSq() > 0.0001
  // Two uneven strides, with a short weight-bearing phase on the
  // injured side. Feet only move when lifted and stop at the travel limit.
  const limp = 0.57 * smooth((age - 0.59) / 0.88) + 0.43 * smooth((age - 1.51) / 0.94)
  const limpBend = stagger ? pulse(age - 0.59, 0.36, 0.49) + 0.84 * pulse(age - 1.53, 0.38, 0.56) : 0
  if (sway) a.travel.set(sway.at.x, 0, sway.at.z)
  else a.travel.lerpVectors(a.begin, a.destination, slip).addScaledVector(a.stride, limp)
  const withdrawal = a.foot ? pulse(age, 0.145, kneeSide ? 0.255 : 0.39) : 0
  const injured = a.kind === 'leg' ? a.leg : 0
  const brace = injured * pulse(age, 0.18, 0.49) * (1 - release)
  const loss = 1 - a.hp / 100
  const shift =
    a.travel.x +
    (patrol?.weaving || 0) -
    a.leg * (0.058 + 0.052 * limpBend) * (1 - sink) -
    0.074 * brace +
    0.012 * breeze +
    hit * a.dirX * 0.072 +
    swayStep +
    lateral * sink * 0.113 -
    0.045 * a.leg * smooth(2 * hop) +
    recoilSide * 0.048
  const depth =
    a.travel.z -
    0.148 * duck -
    0.041 * pain +
    (a.foot ? 0.057 * withdrawal + 0.078 * sink * (1 - sit) : a.dirZ * hit * 0.045) +
    sink * (0.065 * drive + 0.018) * (1 - sit) -
    0.24 * sink * sit -
    HOP * hop
  const drop =
    0.006 +
    (patrol?.bob || 0) +
    0.384 * duck +
    (0.082 + 0.048 * a.legLoad) * limpBend +
    0.03 * loss +
    0.14 * Math.abs(brace) +
    0.06 * pain +
    (0.108 + 0.023 * k) * cover +
    (recoil ? (0.035 + response.fold * 0.22) * release * effort : 0) +
    0.236 * critical +
    0.004 * breeze +
    (hop ? 0.05 * smooth(3 * hop) - 0.05 * bounce : 0)
  // An actor hit in a crouch must not first stand up to buckle.
  // With a boot below the hip, the knee stop needs 34 cm of reach
  // in the sagittal plane. Blend out the extra walking bob in a squat
  // before it can drive a planted sole through the floor.
  const lowered = sway ? Math.max(drop, sway.low + 0.4 * drop) : drop
  const compression =
    walk && drop > 0.338 ? 0.338 + 0.039 * Math.tanh((drop - 0.338) / 0.039) : Math.min(0.468, lowered)
  const pelvis = anchor(
    3,
    v(shift, 0.921 - compression - Math.max(0, 0.423 - compression) * sink, depth),
  )
  const head = a.kind === 'head'
  const belly = a.kind === 'belly'
  const tuck = !fall ? settle * (1 - 0.43 * cover) * awake : 0
  const bend =
    (belly ? 0.245 : a.kind === 'leg' ? 0.13 : head ? 0.076 : 0) * tuck +
    0.039 +
    0.105 * limpBend +
    0.015 * breeze +
    0.12 * loss +
    0.24 * critical +
    0.23 * pain +
    0.195 * cover +
    0.605 * duck * (1 - 0.62 * sink) +
    (patrol?.walk || 0) * 0.09 +
    0.34 * tucked +
    0.24 * rush +
    (fall ? response.fold * (kneeSide ? sink : 0.6 * release) : 0) +
    (a.foot ? 0.16 * withdrawal + 0.087 * sink : 0) +
    (sway?.trunk.x || 0)
  const twist =
    hit * a.turn * 0.51 +
    (response ? response.turn * (fall ? release : 0.52 * pulse(age, 0.39, 0.92)) : 0) +
    pain * a.lean * 0.14 +
    (sway?.trunk.y || 0) +
    0.032 * breeze +
    (patrol ? -0.15 + patrol.weaving * 2.9 : 0) +
    [0, -0.135, 0.11][k] +
    cover * [0.27, -0.35, 0.33][k]
  // A central head hit bypasses the balance springs. Keep the upper
  // spine moving with the hit until the joints take over.
  const upperHit = head && recoil ? 0.31 : 0.14
  const flinch =
    hit * (a.foot ? 0 : a.kind === 'chest' ? (recoil ? 0.56 : 0.39) : belly ? -0.21 : upperHit) * a.dirZ
  const lean =
    -0.16 * a.lean * pain +
    (0.093 + 0.126 * limpBend) * a.leg -
    0.24 * hit * a.dirX -
    lateral * sink * 0.26 -
    recoilSide * 0.17 +
    (sway?.trunk.z || 0)
  const waist = blend(2, quat(bend * 0.36 + flinch * 0.19, twist * 0.25, lean * 0.34))
  const chest = blend(1, quat(bend + flinch, twist, lean))
  const origin = a.origin,
    home = a.home
  function put(i, center, q) {
    const m = p[i],
      g = m.g,
      prev = g.position.clone(),
      inverse = g.quaternion.clone().invert()
    m.center = center
    m.orientation = q
    g.position.copy(center).applyQuaternion(a.rot).add(origin)
    g.quaternion.copy(a.rot).multiply(q).multiply(a.bindInv).multiply(m.restQuaternion)
    m.body.position.copy(g.position)
    m.body.quaternion.copy(g.quaternion)
    m.body.aabbNeedsUpdate = true
    if (dt) {
      const delta = inverse.premultiply(g.quaternion)
      const angle = 2 * Math.acos(clamp(Math.abs(delta.w), 0, 1))
      m.spin
        .set(delta.x, delta.y, delta.z)
        .normalize()
        .multiplyScalar(Math.sign(delta.w) * Math.min(6.4, angle / dt))
      m.momentum
        .copy(g.position)
        .sub(prev)
        .multiplyScalar(1 / dt)
        .clampLength(0, 2.3)
    }
  }
  function join(i, pivot, point, q) {
    const center = home[i].clone().sub(pivot).applyQuaternion(q).add(point)
    put(i, center, q)
    return center
  }
  put(3, pelvis, quat())
  const base = v(0, 0.993, 0)
  const mid = join(2, base, pelvis.clone().add(v(0, 0.072, 0)), waist)
  const spine = v(0, 1.16, 0)
  const thorax = join(1, spine, spine.clone().sub(home[2]).applyQuaternion(waist).add(mid), chest)
  const neck = v(0, 1.55, 0.013)
  join(
    0,
    neck,
    neck.clone().sub(home[1]).applyQuaternion(chest).add(thorax),
    blend(
      0,
      quat(
        bend +
          0.09 * loss -
          duck * 0.32 +
          0.3 * tucked -
          0.2 * rush +
          0.24 * cover +
          flinch * 1.35 +
          (sway?.head.x || 0) +
          (head ? 0.43 * hit * a.dirZ + 0.151 * tuck : 0),
        twist * 0.56 +
          0.08 * Math.sin(a.time * 1.46 + k) +
          (patrol?.glance || 0) +
          (sway?.head.y || 0) +
          (head ? a.lean * (0.34 * hit - 0.13 * tuck) : 0),
        lean * 1.31 + (sway?.head.z || 0) + (head ? -0.22 * hit * a.dirX - 0.17 * a.lean * tuck : 0),
      ),
    ),
  )
  // A free arm can swing away from the ribs as the shoulder turns.
  const swing = sway?.upperKick ? Math.max(0, sway.arm.z * a.dirZ) * response.reach : 0
  // Both hand targets come from a single rigid prop in chest space.
  // Keep a wounded character's free hand available to protect the wound.
  const carrying = patrol && !a.weapon.loose
  // A pistol goes in one hand, away from a wounded arm. `drawn` takes it from
  // the hip: first the hand goes down there, then it comes up with it.
  const small = carrying && a.weapon.small,
    main = small ? gripSide(a) : -1,
    helper = small && !a.arm,
    drawn = small ? (patrol.draw ?? 1) : 1,
    out = smooth((drawn - 0.42) / 0.58)
  const freeHand = a.kind && a.kind !== 'arm' ? a.lean : 0
  const oneHand = freeHand ? smooth((age - 0.1) / 0.27) : 0
  const grip = v(-0.116, -0.132, 0.256)
  const gunPose = new T.Quaternion()
  if (carrying) {
    const sweep = patrol.weaving * 2 + 0.045 * breeze
    const dip = 0.32 + (a.id === 1 ? 0.14 : 0) + cover * 0.18 + oneHand * 0.61 - patrol.peek * 0.19
    gunPose
      .copy(chest)
      .multiply(
        new T.Quaternion().setFromEuler(new T.Euler(-dip, -1.98 + sweep - duck * 0.19, -0.08, 'YXZ')),
      )
    grip.x += oneHand * (freeHand === -1 ? 0.36 : -0.114)
    grip.y += 0.08 * duck - 0.107 * oneHand
    grip.applyQuaternion(chest).add(thorax)
    if (small) {
      gunPose
        .copy(chest)
        .multiply(new T.Quaternion().setFromEuler(new T.Euler(0.3 * patrol.peek - 0.82, PI, 0, 'YXZ')))
      grip
        .set(main * 0.075, 0.05 * duck - 0.2, helper ? 0.29 : 0.25)
        .applyQuaternion(chest)
        .add(thorax)
    }
    if (patrol.aim > 0) shoulderWeapon(a, patrol, gunPose, grip, chest, thorax, home)
    if (out < 1) {
      const hip = v(main * 0.2, 0.9, -0.03)
        .sub(home[3])
        .add(pelvis)
      grip.lerp(hip, 1 - out)
      gunPose.slerp(new T.Quaternion().setFromEuler(new T.Euler(-1.45, PI, 0, 'YXZ')), 1 - out)
    }
  }
  for (const s of [-1, 1]) {
    const n = s < 0 ? 4 : 10,
      footZ = s * 0.064 * (k === 2 ? -1 : 1)
    const hip = v(s * 0.105, 0.86, 0),
      knee = v(s * 0.17, 0.48, 0.066 + footZ * 0.54),
      ankle = v(s * 0.217, 0.121, footZ)
    const step = smooth((age - (s === a.stepFoot ? 0.025 : 0.26)) / 0.34)
    const bad = s === a.leg
    const firstStep = smooth((age - (bad ? 0.64 : 1.11)) / (bad ? 0.47 : 0.32))
    const secondStep = smooth((age - (bad ? 1.55 : 2.07)) / (bad ? 0.52 : 0.34))
    const follow = 0.57 * firstStep + 0.43 * secondStep
    const lift =
      Math.sin(PI * step) +
      (stagger ? (Math.sin(PI * firstStep) + Math.sin(PI * secondStep)) * (bad ? 0.4 : 1) : 0)
    const liftInjured = s === injured ? Math.abs(brace) : 0
    const sock = ankle
      .clone()
      .add(v().lerpVectors(a.begin, a.destination, step))
      .addScaledVector(a.stride, follow)
      .add(
        v(
          0.018 * s * lift,
          0.074 * lift + 0.065 * liftInjured,
          -0.089 * liftInjured - 0.21 * critical * (s === (a.leg || a.lean) ? 1 : -0.35),
        ),
      )
    // Leave the supporting foot forward, draw the other ankle back and
    // roll over the toe as the pelvis descends. IK keeps limb lengths fixed.
    const fold = kneeSide ? smooth((phase - 0.03) / 0.92) : 0
    let planted = p[n + 2].prevAnchor
    if (kneeSide && planted) {
      const trailing = s === kneeSide
      if (hop) {
        // The hurt foot stays up. The other one takes the hops.
        const up = trailing ? smooth(2.4 * hop) : 0
        planted = trailing
          ? planted.clone().lerp(v(a.travel.x + s * 0.15, 0.32, planted.z - 0.12 - HOP * hop), up)
          : planted.clone().add(v(-s * -0.02 * hop, 0.055 * bounce, -HOP * hop))
      }
      const stepPhase = trailing ? fold : smooth((phase - 0.29) / 0.66)
      sock
        .copy(planted)
        .lerp(
          v(
            a.destination.x + s * (0.2 + response.step * 0.025) + lateral * 0.061,
            trailing ? mix(0.213, 0.121, sit) : 0.121,
            a.destination.z +
              (trailing ? mix(-0.3, 0.2, sit) : 0.171 + 0.085 * drive - 0.05 * sit) -
              HOP * hop,
          ),
          stepPhase,
        )
      sock.y += (trailing ? 0.07 : 0.037) * Math.sin(PI * stepPhase)
    } else if (planted && step < 1) {
      const liftHeight = sock.y
      sock.lerp(planted, 1 - step)
      sock.y = Math.max(sock.y, liftHeight)
    }
    // The ankle moves first. Blend back into the regular step (or the
    // trailing leg in a fall) without moving the planted foot with it.
    if (s === a.foot && planted && withdrawal) {
      const amount = (0.115 + 0.071 * a.intensity) * response.step
      sock.z -= withdrawal * amount * (kneeSide ? 0.62 : 1)
      sock.y += withdrawal * (kneeSide ? 0.066 : 0.039)
      sock.x += withdrawal * (0.038 * a.dirX + s * 0.017)
    }
    if (sway) {
      const f = sway.feet[s]
      sock.set(f.x, ankle.y + f.y, f.z)
    }
    if (walk) {
      sock.copy(gaitAnkle(a, s))
      sock.z += duck * s * 0.111
    }
    anchor(n + 2, sock)
    const start = hip.clone().sub(home[3]).add(pelvis)
    const dir = sock.clone().sub(start),
      A = knee.clone().sub(hip),
      B = ankle.clone().sub(knee)
    // Abduction and the sagittal plane triangle determine femur and tibia rotations.
    const roll =
      Math.atan2(dir.x, -dir.y) - Math.asin(clamp((A.x + B.x) / Math.hypot(dir.x, dir.y), -0.96, 0.96))
    dir.applyAxisAngle(v(0, 0, 1), -roll)
    const l1 = Math.hypot(A.y, A.z),
      l2 = Math.hypot(B.y, B.z)
    const span = clamp(Math.hypot(dir.y, dir.z), 0.34, l1 + l2 - 0.00006)
    const cos = (l1 * l1 + l2 * l2 - span * span) / (2 * l1 * l2)
    const flexion = PI - Math.acos(clamp(cos, -1, 1))
    const phi =
      Math.atan2(dir.z, -dir.y) +
      Math.acos(clamp((span * span + l1 * l1 - l2 * l2) / (2 * l1 * span), -1, 1))
    const tq = quat(Math.atan2(A.z, -A.y) - phi, 0, roll),
      sq = quat(Math.atan2(B.z, -B.y) - phi + flexion, 0, roll)
    join(n, hip, start, tq)
    const joint = A.applyQuaternion(tq).add(start)
    join(n + 1, knee, joint, sq)
    join(
      n + 2,
      ankle,
      B.applyQuaternion(sq).add(joint),
      quat(
        0.16 * lift +
          (kneeSide === s ? 0.69 * fold * (1 - sit) : 0) +
          (a.foot === s ? 0.24 * withdrawal : 0),
      ),
    )
    // Raise the free arm to attempt balance, then bring it to the injured area.
    const pivot = v(s * 0.226, 1.436, 0),
      elbow = v(s * 0.294, 1.14, 0.026),
      wrist = v(s * 0.32, 0.89, 0.121)
    const protecting = small
      ? s === -main && a.kind !== 'arm'
      : s === (a.kind === 'arm' ? -a.lean : a.lean)
    const gesture = age / (response?.delay || 1)
    const reachTime =
      a.kind === 'leg'
        ? smooth((gesture - 0.42) / 0.43)
        : smooth((gesture - 0.078) / (head ? 0.27 : 0.35))
    const guard = protecting && !fall ? reachTime * (1 - 0.7 * cover) * awake : 0
    const hurt = a.arm === s ? 1 : 0
    // The arm farther from the impact follows a little later.
    const reach = fall
      ? smooth((phase - (s === fall.side ? 0.12 : 0.27)) / 0.83) *
        response.reach *
        (recoil && head ? (s === fall.side ? 0.48 : 0.28) * a.intensity : effort)
      : 0
    const spread =
      swing * (s === sway?.side ? 0.93 : 0.48) +
      limpBend * 0.24 +
      Math.abs(brace) * (s === injured ? 0.46 : 0.83) * (response?.reach ?? 1) +
      cover * 0.24 +
      (sway
        ? sway.flail * mix(0.95, 0.55, clamp(0.5 + 2.5 * s * sway.speed.x, 0, 1)) + 0.5 * s * sway.arm.x
        : 0) +
      reach * (s === (kneeSide || a.lean) ? (recoil ? 0.78 : 0.46) : 0.93) +
      pulse(gesture - 0.071, 0.16, 0.41) * 0.23 * (response?.reach ?? 1)
    const upper = chest
      .clone()
      .multiply(
        quat(
          0.08 +
            0.059 * breeze * s +
            (sway?.arm.z || 0) -
            (sway ? 0.4 * sway.flail : 0) +
            0.22 * hit * effort -
            0.93 * cover -
            0.21 * hurt -
            reach * (kneeSide === s ? 0.83 : recoil ? 0.89 : 0.46) +
            2.3 * swayStep * s,
          -s * 0.39 * cover,
          s *
            (0.014 +
              0.07 * loss +
              spread +
              0.58 * hit * effort * (a.kind === 'arm' && hurt ? 1.65 : 0.39)),
        ),
      )
    const lower = upper
      .clone()
      .multiply(
        quat(
          -0.19 -
            (k === 1 && s === 1 ? 0.49 : k === 2 && s === -1 ? 0.38 : 0) -
            0.14 * loss -
            0.33 * hurt -
            0.47 * critical * (1 - release) -
            (1.66 + (s === 1 ? 0.13 : 0)) * cover -
            0.35 * hit * effort,
        ),
      )
    const shoulder = pivot.clone().sub(home[1]).applyQuaternion(chest).add(thorax)
    if (small && (s === main || helper)) {
      const target = grip.clone()
      if (s !== main) target.add(v(main * 0.042, -0.026, -0.012).applyQuaternion(gunPose))
      reachPoint(
        shoulder,
        elbow,
        pivot,
        home[n + 5],
        upper,
        lower,
        s === main ? smooth(drawn / 0.36) : out * (freeHand ? 1 - oneHand : 1),
        target,
        v(s * 0.55, -1, -0.39).applyQuaternion(chest),
      )
    } else if (carrying && !small) {
      const target = grip.clone()
      if (s === 1)
        target.add(
          v(0, 0.048, -0.291)
            .applyQuaternion(gunPose)
            .multiplyScalar(1 - oneHand),
        )
      reachPoint(
        shoulder,
        elbow,
        pivot,
        home[n + 5],
        upper,
        lower,
        s === freeHand ? 1 - oneHand : 1,
        target,
        v(s * 0.55, -1, -0.39).applyQuaternion(chest),
      )
    }
    if (guard > 0) protectiveReach(a, s, shoulder, elbow, pivot, home[n + 5], upper, lower, guard)
    blend(n + 3, upper)
    blend(n + 4, lower)
    join(n + 3, pivot, shoulder, upper)
    const e = elbow.clone().sub(pivot).applyQuaternion(upper).add(shoulder)
    join(n + 4, elbow, e, lower)
    join(n + 5, wrist, wrist.clone().sub(elbow).applyQuaternion(lower).add(e), lower)
  }
  if (carrying) {
    const prop = a.weapon
    const support = freeHand === -1 ? oneHand : 0
    const palm = small
      ? p[main < 0 ? 9 : 15].g.position
      : p[9].g.position.clone().lerp(p[15].g.position, support)
    prop.g.visible = drawn > 0.36
    prop.g.quaternion.copy(a.rot).multiply(gunPose)
    prop.g.position.copy(prop.offset).applyQuaternion(prop.g.quaternion).add(palm)
    if (transition && prop.previous) {
      prop.g.position.lerp(prop.previous.position, transition)
      prop.g.quaternion.slerp(prop.previous.rotation, transition)
    }
  }
  if (sway?.done) a.sway = null
}
