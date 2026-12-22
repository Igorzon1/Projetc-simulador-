import { T, box, cyl, half, mat, sphere, batch } from './engine.js'
const leather = (c, p = 0.12) => mat(c, 'grain', 1.41, 2, p)
const metal = (c, p = 0.55) => mat(c, 'steel', 1.18, 2, p)
const web = mat(0x383c3b, 'cloth', 1.95, 2, 0.12),
  plastic = leather(0x14191a, 0.17),
  rubber = leather(0x151819, 0.05),
  dark = metal(0x22272a, 0.24),
  steel = metal(0x485156),
  silver = metal(0x848989),
  glove = leather(0x262729, 0.07),
  ochre = leather(0xe28635, 0.18)
export function longGun(pump, hands = false) {
  const g = new T.Group()
  const accent = pump ? mat(0xb86730, 'wood', 1.66, 2, 0.24) : metal(0x3d474c, 0.45)
  const len = pump ? 0.666 : 0.552
  if (hands) box(g, glove, 0.026, -0.004, 0.037, 0.076, 0.106, 0.107, 0.022).rotation.x = 0.44
  box(g, rubber, 0, 0.008, 0.012, 0.044, 0.156, 0.055, 0.008).rotation.x = -0.24
  if (hands)
    for (let i = 0; i < 4; i++)
      box(g, leather(0x24272a), 0.025, 0.027 - 0.019 * i, -0.012, 0.053, 0.018, 0.059, 0.008)
  box(g, dark, 0, 0.081, -0.044, 0.066, 0.09, 0.251, 0.009)
  box(g, steel, 0, 0.094, -0.041, 0.069, 0.036, 0.237, 0.005)
  box(g, plastic, 0, 0.077, 0.083, 0.06, 0.066, 0.013, 0.004)
  box(g, dark, 0, 0.086, 0.167, 0.041, 0.043, 0.162, 0.006)
  box(g, accent, 0, 0.057, 0.223, 0.05, 0.091, 0.163, 0.013)
  box(g, rubber, 0, 0.033, 0.304, 0.057, 0.155, 0.031, 0.008)
  for (let s of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      cyl(g, silver, s * 0.035, 0.069, 0.032 - j * 0.074, 0.004, 0.003).rotation.z = half
    box(g, plastic, s * 0.034, 0.094, -0.06, 0.004, 0.026, 0.068, 0.002)
  }
  cyl(g, steel, 0, 0.099, -len / 2 - 0.07, pump ? 0.018 : 0.013, len - 0.125).rotation.x = half
  cyl(g, dark, 0, 0.099, -len + 0.021, 0.021, 0.069).rotation.x = half
  box(g, accent, 0, 0.074, -0.26, 0.068, 0.077, 0.213, 0.013)
  for (let i = 0; i < 10; i++)
    box(g, pump ? rubber : steel, 0, 0.069, -0.186 - 0.017 * i, 0.072, 0.068, 0.007, 0.003)
  if (hands) {
    box(g, glove, -0.017, 0.032, -0.265, 0.088, 0.064, 0.108, 0.024)
    for (let j = 0; j < 4; j++)
      box(g, glove, 0.032, 0.053, -0.226 - j * 0.021, 0.025, 0.078, 0.021, 0.009)
    box(g, web, -0.044, 0.065, -0.262, 0.025, 0.061, 0.102, 0.01)
  }
  if (pump) {
    cyl(g, dark, 0, 0.054, -0.441, 0.017, 0.318).rotation.x = half
    box(g, steel, 0, 0.125, -0.036, 0.041, 0.01, 0.212)
    box(g, ochre, 0, 0.119, -0.61, 0.008, 0.016, 0.01)
    for (let i = 0; i < 4; i++) {
      cyl(g, leather(0x94381b), 0.044, 0.077, -0.091 + i * 0.031, 0.012, 0.054)
      cyl(g, ochre, 0.044, 0.105, -0.091 + i * 0.031, 0.012, 0.011)
    }
  } else {
    box(g, rubber, 0, -0.038, -0.121, 0.052, 0.174, 0.087, 0.006).rotation.x = 0.14
    for (let i = 0; i < 17; i++) box(g, dark, 0, 0.13, 0.061 - i * 0.021, 0.052, 0.011, 0.014)
    for (let s of [-1, 1]) box(g, steel, s * 0.023, 0.159, -0.009, 0.012, 0.052, 0.061, 0.004)
    box(g, steel, 0, 0.185, -0.009, 0.053, 0.009, 0.061, 0.004)
    box(g, rubber, 0, 0.143, -0.011, 0.064, 0.019, 0.075, 0.003)
    sphere(g, mat(0xff5b22, 'white', 1.52, 5), 0, 0.157, -0.01, 0.003)
    box(g, dark, 0, 0.132, -0.42, 0.012, 0.058, 0.018)
  }
  return batch(g)
}

// The sidearm of whoever loses the long one. Grip at the origin, like above.
export function handgun() {
  const g = new T.Group()
  box(g, rubber, 0, -0.004, -0.004, 0.036, 0.122, 0.054, 0.008).rotation.x = -0.23
  box(g, dark, 0, 0.05, -0.064, 0.034, 0.036, 0.18, 0.005)
  box(g, dark, 0, 0.021, -0.078, 0.026, 0.044, 0.012, 0.003)
  box(g, dark, 0, 0.002, -0.054, 0.024, 0.01, 0.05, 0.003)
  box(g, steel, 0, 0.08, -0.078, 0.038, 0.034, 0.212, 0.005)
  cyl(g, silver, 0, 0.082, -0.186, 0.009, 0.014).rotation.x = half
  box(g, plastic, 0, 0.1, 0.014, 0.026, 0.01, 0.012, 0.002)
  box(g, ochre, 0, 0.1, -0.17, 0.005, 0.01, 0.009, 0.001)
  return batch(g)
}
