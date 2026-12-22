import { stations } from './patrol.js'
import {
  T,
  v,
  world,
  sceneFX,
  PI,
  half,
  box,
  mesh,
  cyl,
  line,
  group,
  mat,
  shadow,
  halo,
  paint,
  plane,
  batch,
  cast,
  rand,
} from './engine.js'
export const barricades = [],
  staticObjects = [],
  movables = [],
  solids = [],
  // Pillars and the walkway only matter to the camera.
  screens = []
let flecks
export function makeHangar() {
  const shell = group(world),
    contents = group(world)
  const iron = mat(0x65727a, 'steel', 0.88, 0, 0.39),
    dark = mat(0x343932, 'steel', 0.85, 0, 0.23),
    black = mat(0x1b2226),
    rust = mat(0x984928, 'steel', 1.1),
    gold = mat(0xf1a538, 'steel', 1.15),
    red = mat(0xb23719, 'steel', 1.2),
    wood = mat(0xddb282, 'wood', 1.56),
    timber = mat(0xffce8c, 'wood', 1.4),
    cable = mat(0x11151a)
  const amber = mat(0xffad5e, 'white', 1.45, 5),
    neon = mat(0xe6f9ff, 'white', 1.22, 5)
  const concrete = mat(0xaeada1, 'concrete', 1.1, 0, 0.09, 4, 2),
    teal = mat(0x376568, 'concrete', 1.05, 0, 0.1, 5, 0.45)
  const hazard = paint(512, 256, (c, w, h) => {
    c.fillStyle = '#1b1b19'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#ffb331'
    for (let i = -256; i < w; i += 128) {
      c.beginPath()
      c.moveTo(i, 0)
      c.lineTo(i + 64, 0)
      c.lineTo(i + 228, h)
      c.lineTo(i + 164, h)
      c.fill()
    }
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = 'rgba(12,14,15,' + rand() * 0.6 + ')'
      c.fillRect(rand() * w, rand() * h, rand() * 7, rand() * 7)
    }
  })
  hazard.wrapS = hazard.wrapT = T.RepeatWrapping
  const stripes = mat(0xffffff, hazard, 1, 0, 0.16, 1, 1)
  function label(g, txt, x, y, z, w, h, color = '#e6dfc5', bg = '', turn = 0, weather = true) {
    const t = paint(768, 384, (c, W, H) => {
      if (bg) {
        c.fillStyle = bg
        c.fillRect(0, 0, W, H)
      }
      c.fillStyle = color
      c.font = '900 355px Cond,sans-serif'
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.scale((W * 0.94) / c.measureText(txt).width, 1.32)
      c.fillText(txt, (W / 2 / (W * 0.94)) * c.measureText(txt).width, H / 2 / 1.32 - 3)
      if (weather) {
        c.globalCompositeOperation = 'destination-out'
        for (let i = 0; i < 3200; i++) c.fillRect(rand() * W, rand() * H, rand() * 8, rand() * 7)
      }
    })
    let p = plane(g, mat(0xffffff, t, 1, 0, 0.03), x, y, z, w, h)
    p.rotation.y = turn
    return p
  }
  function fixed(x, y, z, w, h, d) {
    solids.push({ x, y, z, w, h, d })
  }
  // These steel panels, their raycast surfaces and their collision boxes
  // are switched together when the armed group enters the hangar.
  stations.forEach(({ x, z, w, h, d }, i) => {
    const g = group(world, x, 0, z)
    box(g, dark, 0, h / 2, 0, w, h, d, 0.025)
    box(g, iron, 0, h - 0.034, 0, w + 0.026, 0.074, d + 0.028, 0.009)
    for (const side of [-1, 1]) {
      box(g, black, side * (w / 2 - 0.064), h / 2, 0, 0.1, h - 0.06, d + 0.04, 0.015)
      box(g, iron, side * (w / 2 - 0.064), 0.065, 0, 0.175, 0.13, 0.53, 0.013)
      const front = side * (d / 2 + 0.012)
      box(g, teal, 0, h * 0.51, front, w - 0.23, h - 0.29, 0.026, 0.008)
      box(g, gold, 0, h - 0.12, front, w - 0.23, 0.045, 0.036)
      box(g, stripes, 0, 0.2, front, w - 0.23, 0.12, 0.04)
      for (let k = 0; k < 3; k++) box(g, iron, 0, 0.38 + k * 0.081, front, w - 0.36, 0.031, 0.039)
      label(
        g,
        '0' + (i + 1),
        0,
        0.88,
        front + side * 0.016,
        0.34,
        0.245,
        '#e7dec2',
        '',
        side === 1 ? 0 : PI,
      )
    }
    barricades.push({ g: cast(batch(g)), sh: shadow(x, z, w * 1.82, 1.01), x, z, w, h, d })
    g.visible = false
  })
  const floor = plane(shell, mat(0xadbfc2, 'ground', 1.86, 1, 0.74, 3.4, 4.25), 0, 0, 0, 16, 20)
  floor.rotation.x = -half
  // Worn paint and expansion joints
  const marking = paint(1024, 128, (c, w, h) => {
    c.fillStyle = '#efaf55'
    c.fillRect(0, 0, w, h)
    c.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 9700; i++) {
      c.fillRect(rand() * w, rand() * h, rand() * 8, rand() * 7)
    }
    for (let i = 0; i < 45; i++) c.fillRect(rand() * w, rand() * h, rand() * 42, rand() * 23)
  })
  const mark = mat(0xffffff, marking, 0.97, 0, 0.18),
    joint = mat(0x25282a, 'ground', 1.8)
  function stripe(x, z, w, d, m = mark) {
    let a = plane(shell, m, x, 0.003 + rand() * 0.001, z, w, d)
    a.rotation.x = -half
    return a
  }
  for (let i = -2; i < 3; i++) stripe(i * 4 + 1.94, -0.4, 0.012, 18, joint)
  for (let i = -2; i < 3; i++) stripe(0, i * 4 - 1.3, 16, 0.012, joint)
  for (let side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      stripe(3.64 * side, 5 - i * 1.75, 0.075, 1.738)
      stripe(3.49 * side, 5 - i * 1.75, 0.024, 1.738)
      if (i % 2 == 0) stripe(3.12 * side, 5 - i * 1.75, 0.68, 0.069)
    }
    for (let i = 0; i < 14; i++) stripe(1.38 * side, 4 - i * 0.81, 0.045, 0.4)
    stripe(4.7 * side, 2.05, 2.12, 0.076)
    stripe(5.8 * side, -4, 4.35, 0.075)
  }
  for (let x = -3.25; x < 3.6; x += 0.72) stripe(x, 2.48, 0.69, 0.07)
  for (let j = 0; j < 58; j++) {
    const x = rand() * 14 - 7,
      z = 5 - rand() * 14
    if (Math.abs(x) < 2.7 && rand() < 0.8) continue
    let t = box(
      shell,
      j % 3 == 1 ? timber : dark,
      x,
      0.008,
      z,
      0.04 + rand() * 0.16,
      0.005,
      0.05 + rand() * 0.141,
    )
    t.rotation.y = rand() * PI
  }
  box(shell, concrete, 0, 4, -10.12, 16, 8, 0.24)
  box(shell, teal, 0, 0.85, -9.986, 16, 1.7, 0.04)
  box(shell, mat(0xd29546, 'steel', 1.14), 0, 1.72, -9.979, 16, 0.055, 0.05)
  box(shell, black, 0, 0.086, -9.919, 16, 0.17, 0.13)
  box(shell, iron, 0, 8, 0, 16, 0.12, 20)
  for (let s of [-1, 1]) {
    box(shell, concrete, s * 8.12, 4, 0, 0.24, 8, 20)
    box(shell, teal, 8 * s, 0.86, 0, 0.08, 1.72, 20)
    box(shell, gold, 8 * s, 1.75, 0, 0.09, 0.045, 20)
    box(shell, black, 7.93 * s, 0.086, 0, 0.11, 0.17, 20)
    for (let i = 0; i < 5; i++) {
      const z = -8 + i * 4
      box(shell, iron, s * 7.65, 4, z, 0.37, 7.98, 0.34)
      box(shell, dark, s * 7.43, 4, z, 0.095, 7.98, 0.48)
      box(shell, black, s * 7.55, 0.27, z, 0.65, 0.54, 0.63)
      screens.push({ x: s * 7.55, y: 4, z, w: 0.65, h: 8, d: 0.63 })
      box(shell, stripes, s * 7.55, 0.95, z, 0.64, 0.83, 0.59)
      if (s < 0 || i % 2 === 0) {
        const pane = mat(s < 0 ? 0xaddef1 : 0x78979e, 'concrete', 1.4, 5)
        box(shell, pane, s * 7.95, 5, z + 1.98, 0.16, 3.37, 3.56)
        for (let j = 0; j < 6; j++) box(shell, black, s * 7.83, 5, z + 0.22 + j * 0.7, 0.1, 3.5, 0.045)
        for (let j = 0; j < 5; j++)
          box(shell, iron, s * 7.81, 3.25 + 0.85 * j, z + 1.98, 0.16, 0.061, 3.6)
        if (s < 0) halo(-7.45, 4.76, z + 1.98, 6.6, 8, 0x88cfff, 0.19)
      }
      for (let h of [2.72, 2.86])
        cyl(shell, h == 2.72 ? red : black, s * 7.32, h, z, 0.049, 4).rotation.x = half
    }
  }
  for (let z = -9; z <= 7; z += 4) {
    box(shell, dark, 0, 6.7, z, 16, 0.21, 0.21)
    box(shell, iron, 0, 7.64, z, 16, 0.23, 0.23)
    for (let i = 0; i < 14; i++)
      box(shell, dark, -7.5 + i * 1.13, 7.2, z, 0.08, 1.48, 0.12).rotation.z = (i % 2 ? 1 : -1) * 0.87
    for (let x of [-6, -2, 2, 6]) box(shell, black, x, 7.08, z, 0.085, 0.86, 0.09)
  }
  for (let x of [-7.75, -2.95, 2.9, 7.66]) {
    box(shell, iron, x, 4, -9.68, 0.24, 8, 0.59)
    box(shell, dark, x, 4, -9.36, 0.5, 8, 0.11)
    for (let i = 0; i < 3; i++) box(shell, stripes, x, 0.46 + 0.44 * i, -9.245, 0.49, 0.375, 0.13)
    box(shell, dark, x, 0.2, -9.45, 0.63, 0.4, 0.84)
  }
  // Loading door, high windows, mezzanine and safety rail
  box(shell, black, -0.18, 1.91, -9.62, 4.8, 3.82, 0.68)
  box(shell, mat(0x61757a, 'door', 1.02, 0, 0.4, 1, 1.36), -0.18, 2, -9.25, 4.48, 3.68, 0.1)
  box(shell, dark, -0.18, 0.11, -9.17, 4.48, 0.13, 0.13)
  box(shell, iron, -0.18, 3.69, -9.17, 4.76, 0.46, 0.38)
  for (let x of [-2.44, 2.08]) {
    box(shell, iron, x, 1.71, -9.15, 0.115, 3.41, 0.2)
    cyl(shell, gold, x, 0.45, -8.47, 0.086, 0.9)
    cyl(shell, black, x, 0.693, -8.47, 0.088, 0.12)
    box(shell, dark, x, 0.046, -8.47, 0.32, 0.092, 0.32)
  }
  for (let i = 0; i < 3; i++) {
    let x = -5.26 + 5.22 * i
    box(shell, black, x, 6.1, -9.86, 4.54, 2.35, 0.15)
    for (let k = 0; k < 7; k++)
      for (let j = 0; j < 4; j++) {
        let tile = mat(
          [0x91b6be, 0x7897a1, 0x9bc1c8, 0x7195a0, 0xa4cdd5][Math.floor(rand() * 5)],
          'concrete',
          1.48,
          5,
        )
        box(shell, tile, x - 1.875 + 0.625 * k, 5.264 + 0.56 * j, -9.766, 0.59, 0.52, 0.06)
      }
    halo(x, 5.92, -9.25, 7, 5, 0xa9ddff, 0.17)
  }
  box(shell, iron, 0, 4.06, -9.1, 16, 0.2, 1.78)
  screens.push({ x: 0, y: 4.05, z: -9.1, w: 16, h: 0.4, d: 1.78 })
  box(shell, dark, 0, 3.93, -8.21, 16, 0.3, 0.2)
  for (let i = 0; i < 15; i++) {
    let x = -7.7 + i * 1.1
    box(shell, iron, x, 4.65, -8.17, 0.048, 1.06, 0.05)
    if (i % 2 == 0) box(shell, iron, x, 3.53, -8.95, 0.082, 1.95, 0.11).rotation.x = 0.84
  }
  for (let y of [4.55, 5.16]) box(shell, gold, 0, y, -8.17, 16, 0.045, 0.056)
  for (let i = 0; i < 3; i++)
    cyl(shell, i === 2 ? rust : iron, 0, 3.3 + i * 0.16, -9.23, 0.06, 16).rotation.z = half
  label(shell, '07', -5.1, 2.18, -9.941, 2.09, 1.71)
  label(shell, 'SETOR', -5.1, 3.16, -9.936, 1.43, 0.26, '#f1e9cc')
  label(shell, '←', 6.65, 1.85, -9.935, 0.91, 0.62, '#ebb45a')
  label(shell, 'ARMAZÉM', 4.83, 2.89, -9.94, 2.52, 0.36, '#ffdfa8')
  label(shell, 'MANTENHA LIVRE', 4.81, 2.44, -9.937, 2.38, 0.21, '#efd79f')
  label(shell, '▼   ▼   ▼', -0.18, 2.89, -9.184, 1.36, 0.23, '#e6ae56')
  // Fixtures and overhead utility lines
  function light(x, y, z, w, hot = true) {
    box(shell, black, x, y + 0.055, z, w + 0.18, 0.13, 0.28)
    box(shell, hot ? amber : neon, x, y - 0.018, z + 0.025, w, 0.06, 0.21)
    let color = hot ? 0xff8e35 : 0xabddff
    halo(x, y - 0.08, z + 0.15, w * 1.8, 0.65, color, 0.47)
    halo(x, y - 0.09, z + 0.23, w * 2.7, w * 1.65, color, 0.16)
  }
  light(4.95, 3.62, -9.02, 1.72)
  light(-0.21, 3.52, -8.94, 2.83, false)
  light(-5.41, 3.49, -8.89, 1.71)
  for (let [x, y, z] of [
    [-4.14, 3.85, -4.92],
    [4.57, 4.32, -4.67],
    [5.62, 3.55, -0.28],
    [-5.58, 3.81, 1.5],
    [0.1, 5.44, -2.38],
  ]) {
    let w = Math.abs(x) > 5 ? 1.3 : 1.86
    light(x, y, z, w, x > 1)
    for (let dx of [-0.34, 0.34]) cyl(shell, cable, x + dx * w, (y + 7) * 0.5, z, 0.012, 7 - y)
  }
  for (let i = 0; i < 13; i++) {
    let x = i % 2 === 0 ? 7.64 : -7.64,
      z = -8 + rand() * 6
    line(
      shell,
      cable,
      [
        [x, 5.62, z],
        [x * 0.63, 3.94 + rand() * 1.8, z - 0.64],
        [x * 0.25, 5.6 + rand(), z - 1.15],
        [0, 6.63, z - 1.36],
      ],
      0.012 + rand() * 0.018,
      24,
    )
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
  function rack(x, z) {
    let p = group(contents, x, 0, z)
    for (let s of [-1, 1])
      for (let t of [-1, 1]) {
        box(p, iron, s * 0.58, 1.76, t * 1.85, 0.1, 3.52, 0.085)
        box(p, black, s * 0.58, 0.09, t * 1.85, 0.17, 0.18, 0.15)
      }
    for (let i = 0; i < 4; i++) {
      let y = 0.18 + i * 1.035
      box(p, dark, 0, y, 0, 1.18, 0.064, 3.7)
      for (let s of [-1, 1]) {
        box(p, rust, s * 0.58, y, 0, 0.08, 0.135, 3.67)
        box(p, rust, 0, y, s * 1.85, 1.21, 0.097, 0.08)
      }
      for (let j = 0; j < 4; j++) {
        if (rand() < 0.2) continue
        const h = rand() * 0.41 + 0.34,
          t = rand() * 0.17 + 0.59,
          zz = (j - 1.5) * 0.9
        let c = [0xaa8054, 0xd1af7f, 0x526e67, 0x8b7954, 0x84613a][Math.floor(rand() * 5)]
        box(p, mat(c, 'concrete', 1.53), 0, y + h / 2 + 0.06, zz, t, h, t)
        box(p, mat(0x706047), 0, y + h / 2 + 0.06, zz, 0.096, h + 0.009, t + 0.009)
        box(p, mat(0xdacea4), 0, y + h / 2 + 0.06, zz + t / 2 + 0.011, 0.194, 0.105, 0.005)
      }
    }
    for (let s of [-1, 1]) box(p, iron, 0, 1.67, 1.884, 0.049, 3.29, 0.045).rotation.z = s * 0.34
    fixed(x, 1.75, z, 1.27, 3.5, 3.8)
    shadow(x, z, 3.18, 6)
  }
  rack(-6.64, -5.76)
  rack(6.65, -5.42)
  rack(-6.64, -1.38)
  rack(6.65, -1.08)
  for (let i = 0; i < 4; i++) pallet(-4.34, -5.47, i * 0.174, -0.05 + i * 0.04)
  crate(-4.36, 0.688, -5.42, 1.06, 0.13)
  crate(-3.72, 0, -4.18, 0.89, -0.145)
  crate(-4.89, 0, -1.24, 1.21, 0.19)
  crate(-4.97, 1.22, -1.32, 0.93, -0.04)
  crate(4.37, 0, -3.99, 1.3, -0.19)
  crate(4.45, 1.3, -3.98, 1.03, 0.02)
  crate(5.27, 0, -2.67, 0.92, 0.08)
  crate(4.93, 0, 0.84, 1.08, 0.03)
  pallet(3.84, 1.16)
  pallet(3.83, 1.12, 0.173, -0.056)
  crate(3.77, 0.35, 1.16, 0.96, -0.08)
  crate(-3.58, 0, 1.12, 1.26, -0.12)
  barrel(3.57, -0.26)
  barrel(4.34, -0.68, iron)
  barrel(-3.45, -0.76, iron)
  barrel(-4.02, -1.07)
  barrel(3.14, -5.45, red)
  barrel(-1.55, -6.96, red)
  barrel(-0.85, -7.05, iron)
  for (let i = 0; i < 3; i++) pallet(1.12, -6.66, i * 0.174, 0.065 * i)
  crate(1.16, 0.52, -6.65, 0.84, 0.24)
  crate(3.67, 0, -7.43, 1.07, 0.22)
  for (let [x, z] of [
    [2.91, -3.93],
    [-2.5, -5.34],
    [0.67, -7.38],
    [-3.62, -3.38],
  ]) {
    let g = group(world, x, 0.274, z)
    g.rotation.y = rand() - 0.5
    box(g, mat(0xd3a26b, 'concrete', 1.39), 0, 0, 0, 0.66, 0.542, 0.59)
    box(g, mat(0x937145), 0, 0.18, 0, 0.093, 0.189, 0.598)
    box(g, mat(0xebe1c7), 0.147, -0.063, 0.296, 0.2, 0.103, 0.003)
    movables.push({ g: cast(batch(g)), w: 0.66, h: 0.55, d: 0.59, mass: 2 })
  }
  // Soft shafts and dust, in world coordinates
  const shaft = paint(512, 256, (c, w, h) => {
    let a = c.createLinearGradient(0, 0, w, 0)
    for (let [q, b] of [
      [0, 0],
      [0.12, 0.38],
      [0.18, 0.27],
      [0.21, 0.54],
      [0.38, 0.67],
      [0.41, 0.34],
      [0.46, 0.48],
      [0.69, 0.59],
      [0.79, 0.4],
      [1, 0],
    ])
      a.addColorStop(q, 'rgba(255,255,255,' + b + ')')
    c.fillStyle = a
    c.fillRect(0, 0, w, h)
    c.globalCompositeOperation = 'destination-in'
    a = c.createLinearGradient(0, 0, 0, h)
    a.addColorStop(0, '#fff')
    a.addColorStop(0.48, '#ffffffab')
    a.addColorStop(1, '#ffffff00')
    c.fillStyle = a
    c.fillRect(0, 0, w, h)
  })
  for (let i = 0; i < 4; i++) {
    let m = new T.MeshBasicMaterial({
      map: shaft,
      color: 0xbbe7ff,
      transparent: true,
      opacity: i === 0 ? 0.3 : 0.145,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    })
    let p = plane(sceneFX, m, -2.3 - i * 0.84, 3.06, -6.55 + i * 2.58, 2.1 + i * 0.87, 14)
    p.rotation.z = 1.006
  }
  let geo = new T.BufferGeometry()
  let pts = []
  for (let i = 0; i < 850; i++) pts.push(rand() * 14 - 7, rand() * 6, rand() * 13 - 9)
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  flecks = new T.Points(
    geo,
    new T.PointsMaterial({
      color: 0xffe9c7,
      transparent: true,
      blending: T.AdditiveBlending,
      size: 0.015,
      opacity: 0.28,
      depthWrite: false,
    }),
  )
  sceneFX.add(flecks)
  // The rear bay is visible when orbiting behind an actor.
  box(shell, concrete, 0, 4, 10.12, 16, 8, 0.24)
  box(shell, teal, 0, 0.87, 9.97, 16, 1.74, 0.07)
  box(shell, gold, 0, 1.75, 9.94, 16, 0.045, 0.06)
  for (let x of [-5, 0, 5]) {
    box(shell, dark, x, 1.72, 9.82, 3.67, 3.44, 0.28)
    box(shell, mat(0x6a767d, 'door', 1, 0, 0.35), x, 1.66, 9.63, 3.35, 3.3, 0.14)
    box(shell, iron, x, 3.47, 9.71, 3.96, 0.32, 0.59)
    box(shell, neon, x, 3.36, 9.396, 1.87, 0.081, 0.055)
    halo(x, 3.36, 9.26, 3.49, 0.98, 0xaad5ff, 0.55)
    for (let j of [-1, 1]) {
      box(shell, iron, x + j * 2.18, 4, 9.68, 0.17, 8, 0.35)
      for (let k = 0; k < 3; k++)
        box(shell, stripes, x + j * 2.18, 0.34 + k * 0.47, 9.48, 0.31, 0.47, 0.14)
    }
    label(shell, '0' + (8 + x / 5), x, 1.98, 9.55, 1.6, 1.39, '#eceadb', '', PI)
    box(shell, black, x, 5.52, 9.79, 4.1, 2.31, 0.14)
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++)
        box(
          shell,
          mat(0x8bb0b4, 'concrete', 1.42, 5),
          x - 1.65 + i * 0.66,
          4.7 + 0.548 * j,
          9.69,
          0.619,
          0.51,
          0.06,
        )
  }
  staticObjects.push(...batch(shell).children, ...cast(batch(contents)).children)
}
export function dust(t) {
  flecks.position.set(0.16 * Math.sin(t * 0.46), 0.1 * Math.sin(t * 0.53), 0)
}
