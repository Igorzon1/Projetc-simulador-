// Loose and stacked cargo, shared by every place.
import { group, box, cyl, mat, shadow, batch, cast, world, rand } from './engine.js'
export function props({ solids, movables }, contents) {
  const iron = mat(0x65727a, 'steel', 0.88, 0, 0.39),
    dark = mat(0x343932, 'steel', 0.85, 0, 0.23),
    black = mat(0x1b2226),
    red = mat(0xb23719, 'steel', 1.2),
    wood = mat(0xddb282, 'wood', 1.56),
    timber = mat(0xffce8c, 'wood', 1.4)
  function fixed(x, y, z, w, h, d) {
    solids.push({ x, y, z, w, h, d })
  }
  function pallet(x, z, h = 0, angle = 0) {
    const p = group(contents, x, h, z)
    p.rotation.y = angle
    for (let i = -1; i < 2; i++) {
      box(p, wood, i * 0.58, 0.076, 0, 0.12, 0.13, 1.07)
      box(p, timber, 0, 0.019, i * 0.43, 1.42, 0.037, 0.18)
    }
    for (let i = -3; i <= 3; i++) box(p, timber, 0, 0.151, i * 0.161, 1.44, 0.044, 0.142)
    if (h === 0) shadow(x, z, 2.8, 1.9)
  }
  function crate(x, y, z, w = 1, turn = 0) {
    let p = group(contents, x, y, z)
    p.rotation.y = turn
    p.scale.setScalar(w)
    box(p, wood, 0, 0.5, 0, 0.97, 0.93, 0.97)
    for (let s of [-1, 1]) {
      for (let j of [-1, 1]) {
        box(p, timber, s * 0.436, 0.5, j * 0.498, 0.12, 0.9, 0.05)
        box(p, timber, s * 0.495, 0.5, j * 0.436, 0.05, 0.9, 0.12)
        box(p, wood, 0, 0.5 + j * 0.44, s * 0.506, 1.02, 0.114, 0.05)
        box(p, wood, s * 0.506, 0.5 + j * 0.44, 0, 0.05, 0.114, 1.02)
        box(p, iron, s * 0.292, 0.5, j * 0.532, 0.034, 1, 0.008)
      }
      box(p, wood, s * 0.502, 0.5, 0, 0.043, 1.06, 0.106).rotation.x = 0.75
      box(p, timber, 0, 0.5, s * 0.495, 0.101, 1.076, 0.04).rotation.z = 0.74
      box(p, iron, s * 0.292, 0.976, 0, 0.034, 0.018, 1.028)
    }
    box(p, mat(0xd6c7a7), 0.183, 0.681, 0.523, 0.152, 0.12, 0.007)
    for (let i = 0; i < 6; i++) box(p, black, 0.14 + i * 0.018, 0.683, 0.528, 0.009, 0.066, 0.004)
    fixed(x, y + w * 0.5, z, w, w, w)
    if (y < 0.25) shadow(x, z, w * 2.35, w * 1.84)
  }
  function barrel(x, z, col = red) {
    let g = group(world, x, 0.475, z)
    cyl(g, col, 0, 0, 0, 0.337, 0.946, 0.337, 32)
    for (let h of [-0.453, -0.171, 0.171, 0.45]) cyl(g, dark, 0, h, 0, 0.35, 0.034, 0.35, 32)
    cyl(g, iron, 0, 0.463, 0, 0.321, 0.026)
    cyl(g, dark, 0.19, 0.485, 0, 0.041, 0.025)
    cyl(g, mat(0xe1d4b0, 'steel', 1.2), 0, 0.274, 0, 0.338, 0.104, 0.338, 32)
    box(g, mat(0xe5d6af), 0, 0.008, 0.338, 0.124, 0.126, 0.004).rotation.z = 0.78
    box(g, black, 0, 0.008, 0.341, 0.036, 0.067, 0.004)
    movables.push({ g: cast(batch(g)), w: 0.66, h: 0.96, d: 0.66, mass: 10, cylinder: true })
  }
  function carton(x, z) {
    let g = group(world, x, 0.274, z)
    g.rotation.y = rand() - 0.5
    box(g, mat(0xd3a26b, 'concrete', 1.39), 0, 0, 0, 0.66, 0.542, 0.59)
    box(g, mat(0x937145), 0, 0.18, 0, 0.093, 0.189, 0.598)
    box(g, mat(0xebe1c7), 0.147, -0.063, 0.296, 0.2, 0.103, 0.003)
    movables.push({ g: cast(batch(g)), w: 0.66, h: 0.55, d: 0.59, mass: 2 })
  }
  return { fixed, pallet, crate, barrel, carton }
}
