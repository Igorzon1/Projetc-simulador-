// Puts the player's weapons together from the parts chosen in the arsenal. It
// only runs while the game opens and in the arsenal, with everything stopped.
import { T, v, half, group, mat, box, cyl, sphere, line, batch, cast } from './engine.js'
import * as L from './longGun.js'
import { weapons, slots, chosen } from './arsenal.js'

const { plastic, rubber, ochre, wood } = L.skins
// The same colours as everyone else's, but these are well kept.
const metal = (c, p = 0.55) => mat(c, 'gunmetal', 1.18, 2, p),
  dark = metal(0x22272a, 0.24),
  steel = metal(0x485156),
  silver = metal(0x848989),
  shell = metal(0x3d474c, 0.45),
  strap = mat(0x2a2d2b, 'cloth', 1.2, 2, 0.04),
  kept = new Map([
    [L.skins.dark, dark],
    [L.skins.steel, steel],
    [L.skins.silver, silver],
    [L.skins.shell, shell],
  ])
const olive = mat(0x5d6349, 'grain', 1.41, 2, 0.1),
  glass = mat(0x24485a, 'white', 1, 2, 0.75),
  red = mat(0xff3a1c, 'white', 1.6, 5)
const UP = v(0, 1, 0)
const along = (g, m, y, z, r, h, rb) => {
  const o = cyl(g, m, 0, y, z, r, h, rb)
  o.rotation.x = half
  return o
}
function rod(g, m, a, b, r) {
  const way = v(...b).sub(v(...a)),
    o = cyl(g, m, 0, 0, 0, r, way.length(), r, 10)
  o.position.set(...a).addScaledVector(way, 0.5)
  o.quaternion.setFromUnitVectors(UP, way.normalize())
}
function scope(g, y, z, length, r, bell) {
  const front = z - length / 2,
    rear = z + length / 2
  along(g, dark, y, z, r * 0.72, length)
  along(g, dark, y, front + length * 0.12, bell, length * 0.26)
  along(g, dark, y, rear - length * 0.09, r, length * 0.2)
  along(g, glass, y, front - 0.002, bell * 0.86, 0.004)
  along(g, glass, y, rear + 0.002, r * 0.82, 0.004)
  cyl(g, steel, 0, y + r, z, 0.009, 0.022)
  cyl(g, steel, r, y, z, 0.009, 0.022).rotation.z = half
  for (const s of [-1, 1]) {
    box(g, steel, 0, y, z + s * length * 0.17, r * 1.7, r * 1.7, 0.016, 0.004)
    box(g, dark, 0, (y + 0.125) / 2, z + s * length * 0.17, 0.03, y - 0.125, 0.018, 0.002)
  }
}
// Whatever goes at the end of a long barrel. Returns how much longer it gets.
const ends = {
  hush(g, z, r) {
    along(g, plastic, 0.099, z - 0.085, r, 0.23)
    along(g, dark, 0.099, z + 0.03, r * 1.06, 0.014)
    for (let i = 0; i < 3; i++) along(g, dark, 0.099, z - 0.06 - i * 0.045, r * 1.03, 0.008)
    along(g, steel, 0.099, z - 0.203, r * 0.6, 0.008)
    return 0.206
  },
  comp(g, z) {
    box(g, dark, 0, 0.099, z, 0.044, 0.042, 0.11, 0.006)
    for (let i = 0; i < 3; i++)
      box(g, silver, 0, 0.114, z - 0.034 + i * 0.026, 0.046, 0.016, 0.011, 0.002)
    return 0.056
  },
}
function bipod(g, z, reach) {
  box(g, dark, 0, 0.043, z, 0.052, 0.022, 0.042, 0.004)
  for (const s of [-1, 1]) {
    const foot = [s * (0.03 + reach * 0.34), 0.043 - reach * 0.62, z - reach * 0.7]
    rod(g, steel, [s * 0.024, 0.043, z], foot, 0.0062)
    sphere(g, rubber, ...foot, 0.011)
  }
}
const foregrip = (g, m) => {
  box(g, dark, 0, 0.034, -0.334, 0.05, 0.014, 0.056, 0.003)
  box(g, m, 0, -0.024, -0.338, 0.036, 0.112, 0.04, 0.012).rotation.x = 0.13
}

function rifle(g, p) {
  const len = { std: 0.552, short: 0.452, heavy: 0.632 }[p.barrel]
  L.receiver(g)
  L.handguard(g, shell, steel)
  L.pipe(g, len, p.barrel === 'heavy' ? 0.0185 : 0.013)
  if (p.barrel === 'heavy')
    for (let i = 0; i < 8; i++) along(g, dark, 0.099, -0.386 - i * 0.02, 0.0235, 0.008)

  if (p.stock === 'light') {
    box(g, dark, 0, 0.1, 0.185, 0.026, 0.02, 0.2, 0.006)
    box(g, dark, 0, 0.034, 0.205, 0.022, 0.016, 0.2, 0.006).rotation.x = 0.24
    box(g, rubber, 0, 0.05, 0.297, 0.042, 0.132, 0.02, 0.007)
  } else L.butt(g, shell)
  if (p.stock === 'heavy') {
    box(g, rubber, 0, 0.12, 0.203, 0.048, 0.042, 0.14, 0.014)
    box(g, rubber, 0, 0.03, 0.327, 0.064, 0.178, 0.028, 0.01)
    box(g, dark, 0, 0.002, 0.238, 0.046, 0.05, 0.118, 0.012)
  }

  L.rail(g)
  if (p.sight === 'std') L.reflex(g)
  if (p.sight === 'scope') scope(g, 0.177, -0.02, 0.19, 0.022, 0.0265)
  else L.post(g, len)
  if (p.sight === 'iron') {
    box(g, steel, 0, 0.141, 0.044, 0.04, 0.012, 0.022, 0.002)
    for (const s of [-1, 1]) box(g, steel, s * 0.013, 0.155, 0.044, 0.007, 0.022, 0.014, 0.002)
  }

  if (p.grip === 'fore') foregrip(g, rubber)
  if (p.grip === 'bipod') bipod(g, -0.385, 0.2)

  if (p.mag === 'fast') {
    box(g, rubber, 0, -0.008, -0.117, 0.052, 0.112, 0.087, 0.006).rotation.x = 0.14
    box(g, ochre, 0, -0.063, -0.125, 0.056, 0.012, 0.092, 0.003).rotation.x = 0.14
  } else L.clip(g)
  if (p.mag === 'big') {
    box(g, rubber, 0, -0.166, -0.148, 0.052, 0.118, 0.085, 0.006).rotation.x = 0.3
    box(g, dark, 0, -0.221, -0.166, 0.056, 0.014, 0.09, 0.003).rotation.x = 0.3
  }
  if (p.muzzle === 'std') L.collar(g, len)
  return -len - (ends[p.muzzle]?.(g, -len, 0.0265) ?? 0.008)
}

function shotgun(g, p) {
  const len = { std: 0.666, short: 0.47, long: 0.78 }[p.barrel]
  L.receiver(g)
  L.pipe(g, len, 0.018)
  L.shells(g)
  const end = Math.max({ std: -0.6, big: -0.705, fast: -0.45 }[p.mag], -len + 0.025)
  L.tube(g, end)
  along(g, steel, 0.054, end, 0.0195, 0.014)
  if (p.mag === 'big') L.shells(g, -1)

  if (p.grip === 'fast') {
    box(g, wood, 0, 0.074, -0.25, 0.066, 0.072, 0.142, 0.014)
    for (let i = 0; i < 6; i++) box(g, rubber, 0, 0.069, -0.206 - 0.018 * i, 0.07, 0.062, 0.007, 0.003)
  } else L.handguard(g, wood, rubber)
  if (p.grip === 'fore') foregrip(g, wood)

  if (p.stock === 'none') {
    box(g, dark, 0, 0.082, 0.097, 0.052, 0.06, 0.022, 0.006)
    along(g, steel, 0.086, 0.112, 0.014, 0.012)
  } else L.butt(g, wood)
  if (p.stock === 'soft') {
    box(g, ochre, 0, 0.034, 0.322, 0.056, 0.152, 0.008, 0.002)
    box(g, rubber, 0, 0.034, 0.344, 0.06, 0.164, 0.038, 0.014)
  }

  L.bead(g, len)
  if (p.sight === 'dot') L.reflex(g, -0.004)
  if (p.sight === 'laser') {
    box(g, dark, 0.036, 0.1, -0.4, 0.028, 0.032, 0.09, 0.005)
    cyl(g, red, 0.036, 0.1, -0.446, 0.008, 0.004).rotation.x = half
  }

  if (p.muzzle === 'hush') {
    box(g, plastic, 0, 0.09, -len - 0.08, 0.058, 0.076, 0.24, 0.012)
    for (let i = 0; i < 4; i++)
      box(g, dark, 0, 0.09, -len - 0.01 - i * 0.046, 0.061, 0.079, 0.007, 0.002)
    return -len - 0.202
  }
  L.collar(g, len)
  if (p.muzzle === 'choke') {
    along(g, silver, 0.099, -len - 0.03, 0.0245, 0.052)
    along(g, ochre, 0.099, -len - 0.006, 0.0252, 0.007)
    return -len - 0.058
  }
  return -len - 0.008
}

function sniper(g, p) {
  const len = { std: 0.8, short: 0.66, heavy: 0.87 }[p.barrel],
    r = p.barrel === 'heavy' ? 0.0205 : 0.0145
  box(g, rubber, 0, 0.008, 0.012, 0.044, 0.15, 0.054, 0.012).rotation.x = -0.26
  box(g, olive, 0, 0.068, -0.05, 0.058, 0.056, 0.29, 0.014)
  along(g, steel, 0.099, -0.055, 0.0245, 0.28)
  box(g, dark, 0, 0.124, -0.055, 0.03, 0.008, 0.25, 0.002)
  box(g, silver, 0.0185, 0.106, -0.035, 0.012, 0.022, 0.078, 0.003)
  along(g, silver, 0.099, 0.094, 0.0165, 0.04)
  rod(g, steel, [0.018, 0.099, 0.084], [0.062, 0.076, 0.092], 0.0058)
  sphere(g, dark, 0.067, 0.073, 0.093, 0.0125)
  box(g, dark, 0, 0.006, -0.066, 0.014, 0.006, 0.076, 0.002)
  box(g, dark, 0, 0.024, -0.103, 0.014, 0.036, 0.006, 0.002)
  box(g, steel, 0, 0.026, -0.052, 0.008, 0.028, 0.008, 0.002).rotation.x = 0.2
  // Forend
  box(g, olive, 0, 0.068, -0.31, 0.058, 0.056, 0.27, 0.016)
  for (let i = 0; i < 4; i++) box(g, rubber, 0, 0.072, -0.235 - i * 0.05, 0.061, 0.014, 0.034, 0.003)
  // Barrel
  along(g, steel, 0.099, -(len + 0.19) / 2, r, len - 0.19)
  if (p.barrel === 'heavy')
    for (let i = 0; i < 9; i++) along(g, dark, 0.099, -0.5 - i * 0.036, r * 1.09, 0.012)

  if (p.stock === 'light') {
    box(g, olive, 0, 0.09, 0.2, 0.034, 0.028, 0.23, 0.009)
    box(g, olive, 0, 0.012, 0.232, 0.03, 0.024, 0.15, 0.009).rotation.x = 0.1
    box(g, olive, 0, 0.05, 0.155, 0.03, 0.096, 0.026, 0.009).rotation.x = -0.4
  } else {
    box(g, olive, 0, 0.074, 0.136, 0.046, 0.06, 0.12, 0.016)
    box(g, olive, 0, 0.055, 0.236, 0.052, 0.108, 0.17, 0.018)
  }
  box(g, rubber, 0, 0.047, 0.326, 0.055, 0.15, 0.02, 0.008)
  if (p.stock === 'fit') {
    for (const z of [0.17, 0.24]) cyl(g, silver, 0, 0.116, z, 0.006, 0.034)
    box(g, rubber, 0, 0.138, 0.205, 0.05, 0.028, 0.144, 0.013)
    box(g, silver, 0, 0.047, 0.341, 0.03, 0.08, 0.014, 0.003)
    box(g, rubber, 0, 0.047, 0.356, 0.057, 0.158, 0.02, 0.009)
  }

  if (p.sight === 'far') scope(g, 0.178, -0.06, 0.36, 0.0235, 0.034)
  else if (p.sight === 'near') scope(g, 0.168, -0.045, 0.18, 0.021, 0.0225)
  else scope(g, 0.172, -0.055, 0.27, 0.0225, 0.0285)

  if (p.grip === 'bipod') bipod(g, -0.418, 0.24)
  if (p.grip === 'sling')
    line(
      g,
      strap,
      [
        [-0.03, 0.05, -0.43],
        [-0.05, -0.05, -0.26],
        [-0.055, -0.1, -0.02],
        [-0.045, -0.05, 0.19],
        [-0.026, 0.03, 0.29],
      ],
      0.0075,
      22,
    )

  const deep = { std: 0.062, big: 0.112, fast: 0.036 }[p.mag]
  box(g, dark, 0, 0.044 - deep / 2, -0.15, 0.044, deep, 0.096, 0.006)
  if (p.mag === 'fast') box(g, ochre, 0, 0.044 - deep, -0.15, 0.047, 0.01, 0.1, 0.003)

  if (p.muzzle === 'brake') {
    box(g, dark, 0, 0.099, -len - 0.02, 0.056, 0.042, 0.088, 0.008)
    for (let i = 0; i < 3; i++)
      box(g, silver, 0, 0.099, -len + 0.006 - i * 0.026, 0.059, 0.024, 0.012, 0.002)
    return -len - 0.066
  }
  if (p.muzzle === 'hush') return -len - ends.hush(g, -len, 0.0295)
  along(g, dark, 0.099, -len + 0.006, r * 1.25, 0.03)
  return -len - 0.01
}

// The materials of the pistol, the same ones it always had.
const own = (c, map, s, p) => mat(c, map, s, 4, p)
const P = {
  plastic: own(0x14191a, 'grain', 1.41, 0.17),
  rubber: own(0x151819, 'grain', 1.41, 0.05),
  ochre: own(0xe28635, 'grain', 1.41, 0.18),
  brown: own(0x7a4526, 'grain', 1.41, 0.2),
  dark: own(0x22272a, 'gunmetal', 1.18, 0.24),
  steel: own(0x485156, 'gunmetal', 1.18, 0.55),
  silver: own(0x848989, 'gunmetal', 1.18, 0.55),
  white: mat(0xffefa5, 'white', 1.5, 5),
}
function pistol(g, p) {
  const base = group(g),
    slide = group(g),
    clip = group(g),
    short = p.barrel === 'short' ? 0.034 : 0
  const thick = { std: 0.041, rubber: 0.045, slim: 0.034 }[p.grip],
    skin = p.grip === 'slim' ? P.brown : P.rubber
  box(base, skin, 0, -0.004, -0.004, thick, 0.131, 0.062, 0.008).rotation.x = -0.23
  if (p.grip === 'rubber')
    for (let i = 0; i < 6; i++) {
      const y = 0.034 - i * 0.017
      box(base, P.dark, 0, y, -0.005 - y * 0.234, 0.048, 0.006, 0.065, 0.002).rotation.x = -0.23
    }
  box(base, P.dark, 0, 0.048, -0.068 + short / 2, 0.038, 0.038, 0.195 - short, 0.005)
  box(base, P.steel, 0, 0.054, -0.042, 0.04, 0.018, 0.102, 0.003)
  box(base, P.dark, 0, 0.021, -0.08, 0.032, 0.047, 0.013, 0.004)
  box(base, P.dark, 0, 0.003, -0.055, 0.028, 0.01, 0.052, 0.004)
  const blade = { std: P.dark, light: P.ochre, firm: P.silver }[p.trigger]
  box(base, blade, 0, 0.022, -0.052, 0.009, 0.028, 0.009, 0.002).rotation.x = 0.22

  box(slide, P.steel, 0, 0.079, -0.083 + short / 2, 0.044, 0.046, 0.226 - short, 0.004)
  box(slide, P.dark, 0, 0.096, -0.081 + short / 2, 0.042, 0.014, 0.217 - short, 0.003)
  box(slide, P.plastic, 0, 0.078, 0.03, 0.036, 0.033, 0.007, 0.003)
  box(slide, P.steel, 0, 0.079, 0.034, 0.03, 0.026, 0.004, 0.003)
  for (let i = 0; i < 4; i++) box(slide, P.dark, 0, 0.071 + i * 0.004, 0.037, 0.028, 0.0015, 0.003)
  box(slide, P.dark, 0, 0.105, 0.008, 0.041, 0.007, 0.019)
  for (let s of [-1, 1]) {
    box(slide, P.plastic, s * 0.014, 0.111, 0.011, 0.012, 0.012, 0.016, 0.002)
    sphere(slide, P.white, s * 0.014, 0.112, 0.02, 0.0027)
    for (let i = 0; i < 9; i++)
      box(slide, P.dark, s * 0.022, 0.078, 0.021 - i * 0.005, 0.002, 0.034, 0.0024).rotation.x = -0.25
  }
  box(slide, P.dark, 0, 0.106, -0.182 + short, 0.006, 0.012, 0.011)
  box(slide, P.ochre, 0, 0.109, -0.176 + short, 0.004, 0.005, 0.001)
  box(slide, P.plastic, 0, 0.092, -0.067, 0.047, 0.019, 0.048, 0.002)
  along(slide, P.silver, 0.079, -0.197 + short, 0.012, 0.016)
  if (p.sight === 'dot') {
    box(slide, P.dark, 0, 0.108, -0.026, 0.036, 0.012, 0.05, 0.003)
    for (const s of [-1, 1]) box(slide, P.dark, s * 0.0165, 0.127, -0.034, 0.005, 0.032, 0.012, 0.002)
    box(slide, P.dark, 0, 0.143, -0.034, 0.038, 0.005, 0.012, 0.002)
    sphere(slide, red, 0, 0.125, -0.034, 0.003)
  }
  if (p.sight === 'laser') {
    box(base, P.dark, 0, 0.018, -0.124 + short / 2, 0.032, 0.028, 0.056, 0.005)
    along(base, red, 0.018, -0.153 + short / 2, 0.008, 0.004)
  }
  let end = -0.205 + short
  if (p.barrel === 'long') {
    along(base, P.silver, 0.079, -0.225, 0.0115, 0.06)
    end = -0.254
  }
  if (p.muzzle === 'comp') {
    box(base, P.dark, 0, 0.079, end - 0.02, 0.042, 0.044, 0.044, 0.004)
    for (const z of [0, 0.017])
      box(base, P.silver, 0, 0.096, end - 0.012 - z, 0.03, 0.013, 0.008, 0.002)
    end -= 0.043
  }
  if (p.muzzle === 'hush') {
    along(base, P.plastic, 0.079, end - 0.08, 0.0205, 0.17)
    along(base, P.dark, 0.079, end - 0.004, 0.0218, 0.012)
    for (let i = 0; i < 3; i++) along(base, P.dark, 0.079, end - 0.05 - i * 0.035, 0.0212, 0.006)
    end -= 0.166
  }
  const deep = p.mag === 'big' ? 0.056 : 0.018
  box(clip, P.dark, 0, 0.009 - deep / 2, 0.003 * (deep > 0.02), 0.045, deep, 0.067, 0.003)
  if (p.mag === 'fast') box(clip, P.ochre, 0, -0.013, 0, 0.047, 0.01, 0.07, 0.004)
  clip.position.set(0, -0.075, 0.014)
  for (const part of [base, slide, clip]) batch(part)
  return { slide, clip, end }
}

const make = [null, rifle, shotgun, sniper]
export const CLIP = -0.075
// The model of the weapon `i`, where its shots and its shells come out and
// where each of its parts is, for the camera of the arsenal.
export function assemble(i, picks) {
  const g = new T.Group(),
    p = Object.fromEntries(slots[i].map((s) => [s.id, chosen(s, picks).id]))
  let tip,
    moving = {}
  if (i) {
    const end = make[i](g, p)
    g.traverse((o) => o.isMesh && (o.material = kept.get(o.material) || o.material))
    batch(g)
    tip = v(0, 0.099, end)
  } else {
    moving = pistol(g, p)
    tip = v(0, 0.073, moving.end + 0.006)
  }
  const box = new T.Box3().setFromObject(g),
    long = +(i > 0)
  const spots = {
    sight: v(0, long ? 0.15 : 0.11, -0.02),
    muzzle: tip.clone(),
    barrel: v(0, tip.y, tip.z * 0.7),
    grip: long ? v(0, 0.04, -0.33) : v(0, -0.01, 0),
    trigger: v(0, 0.02, -0.05),
    stock: v(0, 0.06, 0.22),
    mag: [v(0, -0.07, 0.01), v(0, -0.06, -0.12), v(0, 0.054, -0.45), v(0, 0.01, -0.15)][i],
  }
  return { g: cast(g), tip, spots, box, title: weapons[i].title, ...moving }
}
export function scrap({ g }) {
  g.removeFromParent()
  g.traverse((o) => o.geometry?.dispose())
}
