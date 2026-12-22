// Cargo yard behind the warehouse, late in the afternoon. The player comes
// out of the docks to the south. The gate is to the north and there is one
// way in on each side, for whoever arrives later.
import {
  T,
  v,
  PI,
  half,
  box,
  cyl,
  mesh,
  line,
  group,
  mat,
  halo,
  shadow,
  paint,
  plane,
  batch,
  cast,
  rand,
  dome,
  world,
  sceneFX,
} from './engine.js'
import { makePlace } from './place.js'
import { props } from './props.js'

const EAST = 14.3,
  NORTH = -18.4,
  SOUTH = 17.4
// Openings in the walls: the main gate, and one on each side.
export const ways = [
  { x: 0, z: NORTH, w: 8 },
  { x: -EAST, z: -6, w: 4 },
  { x: EAST, z: -2, w: 4 },
]
// Ways in for whoever attacks. Each one starts behind the wall, out of
// sight, crosses the opening and ends inside.
const GAP = 0.75
export const entries = [
  ...[-1, 1].map((s) => ({
    name: 'portão',
    path: [v(s * 8.2, 0, -20.4), v(s * 2.6, 0, -19.5), v(s * 1.9, 0, -16.8)],
  })),
  ...ways.slice(1).flatMap(({ x, z }) => {
    const out = Math.sign(x)
    return [-1, 1].map((s) => ({
      name: x < 0 ? 'lateral oeste' : 'lateral leste',
      path: [
        v(x + out * 2, 0, z + GAP + s * 5),
        v(x + out * 1.1, 0, z + GAP),
        v(x - out * 1.3, 0, z + GAP),
      ],
    }))
  }),
]
let motes
export const makeYard = () =>
  makePlace(
    {
      name: 'Pátio de cargas',
      open: true,
      floor: { minX: -13.6, maxX: 13.6, minZ: -17.2, maxZ: 16.2 },
      room: [v(-14, 0.2, -18.1), v(14, 8.5, 16.9)],
      start: v(0, 1.64, 13.6),
      focus: v(0.4, 1.3, 0),
      reach: 60,
      flight: 0.42,
      limits: [
        { x: 0, y: 3, z: NORTH, w: 32, h: 6, d: 0.6 },
        { x: 0, y: 3, z: SOUTH, w: 32, h: 6, d: 0.6 },
        { x: -EAST - 0.1, y: 3, z: 0, w: 0.6, h: 6, d: 38 },
        { x: EAST + 0.1, y: 3, z: 0, w: 0.6, h: 6, d: 38 },
      ],
      light: {
        from: v(-28, 22.5, -24),
        at: v(0, 4, 0),
        size: [24.6, 14.6],
        near: 12,
        far: 72,
        soft: 0.001,
        bias: 0.0008,
        view: 150,
        lamps: [v(0, 3.9, 14.6), v(-7, 3.9, 14.6), v(7, 3.9, 14.6), v(5.1, 4.4, -16.8)],
      },
      drift,
      title: [v(-1.7, 1.5, 15.7), v(0.55, 1.35, 8.6)],
    },
    build,
  )
function drift(t) {
  motes.position.set(0.5 * Math.sin(t * 0.21), 0.2 * Math.sin(t * 0.34), 0.4 * Math.sin(t * 0.17))
}

// Everything written in the yard shares one picture, so it costs one draw.
const SHEET = [2048, 1024]
const signs = {}
function writeSigns() {
  const list = [
    ['07', 0, 0, 560, 420],
    ['GALPÃO', 580, 0, 900, 200],
    ['IMPACTO', 580, 210, 900, 200],
    ['CARGA E DESCARGA', 0, 430, 900, 110],
    ['DEVAGAR', 910, 430, 570, 170],
    ['DOCA 1', 1500, 0, 270, 100],
    ['DOCA 2', 1500, 110, 270, 100],
    ['DOCA 3', 1500, 220, 270, 100],
    ['IMPU 304217 4', 0, 560, 560, 80],
    ['IMPU 118062 9', 0, 650, 560, 80],
    ['CARGAS PESADAS', 580, 610, 700, 110],
    ['SAÍDA', 1500, 330, 270, 100],
    ['PARE', 1300, 610, 300, 150],
    ['→', 1790, 0, 240, 180],
  ]
  const t = paint(...SHEET, (c, W, H) => {
    c.fillStyle = '#fff'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    for (const [text, x, y, w, h] of list) {
      c.save()
      c.translate(x + w / 2, y + h / 2)
      c.font = '900 200px Cond,sans-serif'
      c.scale((w * 0.94) / c.measureText(text).width, (h * (/[ÃÍ]/.test(text) ? 0.76 : 0.94)) / 150)
      c.fillText(text, 0, /[ÃÍ]/.test(text) ? 26 : 8)
      c.restore()
    }
    // Hazard stripes and a worn band for the ground markings.
    c.fillStyle = '#ffb331'
    c.fillRect(0, 800, W, 64)
    c.fillStyle = '#1b1b19'
    for (let i = -1; i < 34; i++) {
      c.beginPath()
      c.moveTo(i * 64, 800)
      c.lineTo(i * 64 + 32, 800)
      c.lineTo(i * 64 + 70, 864)
      c.lineTo(i * 64 + 38, 864)
      c.fill()
    }
    c.fillStyle = '#fff'
    c.fillRect(0, 900, W, 100)
    c.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 9000; i++) c.fillRect(rand() * W, rand() * H, rand() * 4, rand() * 4)
    for (let i = 0; i < 1500; i++) c.fillRect(rand() * W, 790 + rand() * 80, rand() * 14, rand() * 9)
    for (let i = 0; i < 900; i++) c.fillRect(rand() * W, 890 + rand() * 120, rand() * 40, rand() * 16)
  })
  for (const [text, x, y, w, h] of list) signs[text] = [x, y, w, h]
  signs.stripes = [0, 802, 1024, 60]
  signs.band = [0, 902, 2048, 96]
  return t
}
function region(geo, [x, y, w, h]) {
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (x + uv.getX(i) * w) / SHEET[0], 1 - (y + (1 - uv.getY(i)) * h) / SHEET[1])
}
// A box whose texture keeps its scale, whatever the size of the box.
function slab(g, m, x, y, z, w, h, d, size = 2) {
  const o = box(g, m, x, y, z, w, h, d),
    uv = o.geometry.attributes.uv
  const faces = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ]
  for (let i = 0; i < uv.count; i++) {
    const [a, b] = faces[i >> 2]
    uv.setXY(i, (uv.getX(i) * a) / size, (uv.getY(i) * b) / size)
  }
  return o
}

function build(place) {
  const { screens, statics } = place
  const shell = group(world),
    contents = group(world)
  const { fixed, pallet, crate, barrel, carton } = props(place, contents)
  const iron = mat(0x65727a, 'steel', 0.88, 0, 0.39),
    dark = mat(0x343932, 'steel', 0.85, 0, 0.23),
    black = mat(0x1b2226),
    gold = mat(0xf1a538, 'steel', 1.15),
    rubber = mat(0x1b1d1f, 'grain', 1.2, 0, 0.12),
    concrete = mat(0xb9b2a4, 'concrete', 1.25, 0, 0.09),
    pale = mat(0xd6cfbd, 'grain', 1.3, 0, 0.2),
    sheet = mat(0x7d929c, 'door', 1.15, 0, 0.3),
    glass = mat(0x26343d, 'white', 1, 0, 0.95),
    lit = mat(0xffc27a, 'white', 1.2, 5),
    signal = mat(0xe2552b, 'white', 1.15, 5)
  const picture = writeSigns(),
    signWhite = mat(0xf0e9d6, picture, 1, 0, 0.05),
    signDark = mat(0x23282b, picture, 1, 0, 0.05),
    signGold = mat(0xf0b04d, picture, 1, 0, 0.05)
  const sign = (g, m, id, x, y, z, w, h, turn = 0) => {
    const o = plane(g, m, x, y, z, w, h)
    region(o.geometry, signs[id])
    o.rotation.y = turn
    return o
  }
  const onFloor = (m, id, x, z, w, d, turn = 0) => {
    const o = sign(shell, m, id, x, 0.004 + rand() * 0.002, z, w, d)
    o.rotation.set(-half, 0, turn)
    return o
  }

  // Ground, with bays, lanes and joints
  const floor = plane(shell, mat(0xb0a89c, 'ground', 2.15, 1, 0.62, 26, 26), 0, 0, 0, 180, 180)
  floor.rotation.x = -half
  const joint = mat(0x25282a, 'ground', 1.5)
  for (let i = -2; i <= 2; i++) {
    const o = plane(shell, joint, i * 5.6 + 0.4, 0.002, 0, 0.03, 36)
    o.rotation.x = -half
  }
  for (let i = -3; i <= 3; i++) {
    const o = plane(shell, joint, 0, 0.002, i * 5.4 - 0.7, 29, 0.03)
    o.rotation.x = -half
  }
  for (const x of [-9, -5.1, -1.9, 1.9, 5.1, 9]) onFloor(signGold, 'band', x, 12.9, 6.6, 0.12, half)
  onFloor(signGold, 'band', 0, 9.6, 18.1, 0.12)
  for (const s of [-1, 1]) onFloor(signWhite, 'band', s * 3.1, -8.2, 17, 0.11, half)
  onFloor(signWhite, 'band', 0, -15.9, 6.2, 0.34)
  onFloor(signWhite, 'PARE', 0, -14.6, 2.6, 1.6)
  onFloor(signWhite, 'DEVAGAR', 0, -3.4, 3.6, 1.7)
  for (const x of [-7, 0, 7]) onFloor(signGold, '→', x, 11.3, 1.3, 1, half)
  for (let j = 0; j < 90; j++) {
    const x = rand() * 27 - 13.5,
      z = rand() * 33 - 17
    if (Math.abs(x) < 2.6 && rand() < 0.75) continue
    const o = box(
      shell,
      j % 3 ? dark : pale,
      x,
      0.007,
      z,
      0.04 + rand() * 0.17,
      0.006,
      0.05 + rand() * 0.15,
    )
    o.rotation.y = rand() * PI
  }

  // Warehouse: docks below, sheet metal and lit windows above
  slab(shell, concrete, 0, 2.3, SOUTH + 0.2, 31, 4.6, 0.4, 3)
  slab(shell, sheet, 0, 6.8, SOUTH + 0.22, 31, 4.4, 0.4, 2.4)
  box(shell, dark, 0, 9.05, SOUTH + 0.1, 31.4, 0.3, 0.9)
  box(shell, black, 0, 0.1, SOUTH - 0.04, 31, 0.2, 0.12)
  for (let i = -5; i <= 5; i++) {
    const x = i * 2.8
    box(shell, iron, x, 6.8, SOUTH - 0.02, 0.18, 4.3, 0.16)
    if (Math.abs(i) % 2 && i !== -3) {
      box(shell, black, x, 7.35, SOUTH - 0.02, 2.1, 1.1, 0.1)
      for (let k = 0; k < 4; k++)
        box(shell, k % 3 ? lit : glass, x - 0.75 + k * 0.5, 7.35, SOUTH - 0.08, 0.44, 0.95, 0.05)
    }
  }
  ;[-7, 0, 7].forEach((x, i) => {
    // Frame, rubber bumpers and the rolling door. The middle one is open.
    const open = x === 0
    for (const s of [-1, 1]) {
      box(shell, iron, x + s * 1.95, 1.9, SOUTH - 0.1, 0.26, 3.8, 0.36)
      sign(shell, signGold, 'stripes', x + s * 1.95, 0.62, SOUTH - 0.285, 1.24, 0.24).rotation.set(
        0,
        PI,
        half,
      )
      box(shell, rubber, x + s * 1.62, 0.42, SOUTH - 0.14, 0.26, 0.6, 0.3, 0.04)
      cyl(shell, gold, x + s * 2.5, 0.5, SOUTH - 1.15, 0.09, 1)
      cyl(shell, black, x + s * 2.5, 0.78, SOUTH - 1.15, 0.092, 0.14)
      fixed(x + s * 2.5, 0.5, SOUTH - 1.15, 0.2, 1, 0.2)
    }
    box(shell, iron, x, 3.86, SOUTH - 0.14, 4.16, 0.34, 0.46)
    if (open) {
      box(shell, mat(0x2a2420), x, 1.85, SOUTH - 0.04, 3.7, 3.7, 0.12)
      box(shell, mat(0x9a6a3c, 'concrete', 0.9, 5), x, 1.35, SOUTH - 0.11, 3.5, 2.5, 0.02)
      for (const k of [-1.1, 0, 1.1])
        box(shell, black, x + k, 1.0, SOUTH - 0.13, 0.75, 1.2 + k * 0.4, 0.02)
      slab(shell, sheet, x, 3.15, SOUTH - 0.12, 3.6, 1.1, 0.1, 1.3)
      box(shell, dark, x, 2.58, SOUTH - 0.13, 3.6, 0.09, 0.14)
      halo(x, 1.5, SOUTH - 0.4, 4.6, 3.6, 0xff9a45, 0.34)
    } else {
      slab(shell, sheet, x, 1.86, SOUTH - 0.1, 3.66, 3.6, 0.1, 1.3)
      box(shell, dark, x, 0.1, SOUTH - 0.13, 3.6, 0.12, 0.14)
    }
    sign(shell, signDark, 'DOCA ' + (i + 1), x, 2.9, SOUTH - 0.19, 1.25, 0.46, PI)
    // Awning
    box(shell, iron, x, 4.42, SOUTH - 1.1, 4.7, 0.12, 2.1).rotation.x = -0.05
    sign(shell, signGold, 'stripes', x, 4.38, SOUTH - 2.17, 4.7, 0.22, PI)
    screens.push({ x, y: 4.42, z: SOUTH - 1.1, w: 4.7, h: 0.3, d: 2.1 })
    for (const s of [-1, 1]) {
      line(
        shell,
        dark,
        [
          [x + s * 2.1, 5.5, SOUTH - 0.05],
          [x + s * 2.1, 4.5, SOUTH - 2.05],
        ],
        0.025,
        2,
      )
      box(shell, lit, x + s * 1, 4.31, SOUTH - 1.35, 0.95, 0.05, 0.16)
    }
    halo(x, 4.2, SOUTH - 1.4, 4.4, 1.2, 0xff9d4a, 0.42)
  })
  sign(shell, signWhite, '07', -11.4, 6.9, SOUTH - 0.12, 3.4, 2.7, PI)
  sign(shell, signWhite, 'GALPÃO', 5.6, 5.55, SOUTH - 0.12, 3.6, 0.8, PI)
  sign(shell, signDark, 'CARGA E DESCARGA', -3.6, 5.5, SOUTH - 0.12, 3.8, 0.46, PI)

  // Perimeter wall in panels, with the openings left out
  const HIGH = 3.1
  function wall(x, z, length, along) {
    const n = Math.max(1, Math.round(length / 3.1)),
      w = length / n
    for (let i = 0; i < n; i++) {
      const p = -length / 2 + (i + 0.5) * w,
        [px, pz] = along === 'x' ? [x + p, z] : [x, z + p]
      const [a, b] = along === 'x' ? [w - 0.02, 0.24] : [0.24, w - 0.02]
      slab(shell, concrete, px, HIGH / 2, pz, a, HIGH, b, 3)
      const [qx, qz] = along === 'x' ? [px - w / 2, pz] : [px, pz - w / 2]
      slab(shell, concrete, qx, HIGH / 2 + 0.06, qz, 0.4, HIGH + 0.12, 0.4, 3)
    }
    const [a, b] = along === 'x' ? [length, 0.4] : [0.4, length]
    box(shell, concrete, x, HIGH + 0.05, z, a, 0.14, b)
    for (let k = 0; k < 3; k++) {
      const at = HIGH + 0.3 + k * 0.17
      const o = cyl(shell, dark, x, at, z, 0.012, length, 0.012, 5)
      if (along === 'x') o.rotation.z = half
      else o.rotation.x = half
    }
  }
  const [gate, west, east] = ways
  for (const s of [-1, 1]) wall(s * (gate.w / 2 + 5.25), NORTH, 10.5, 'x')
  for (const { x, z, w } of [west, east]) {
    const a = z - w / 2 - NORTH,
      b = SOUTH - z - w / 2
    wall(x, NORTH + a / 2, a, 'z')
    wall(x, SOUTH - b / 2, b, 'z')
    // Posts and a low barrier across the opening
    for (const s of [-1, 1]) {
      box(shell, iron, x, 1.75, z + s * (w / 2), 0.46, 3.5, 0.34)
      sign(
        shell,
        signGold,
        'stripes',
        x - Math.sign(x) * 0.235,
        0.7,
        z + s * (w / 2),
        1.2,
        0.3,
      ).rotation.set(0, -Math.sign(x) * half, half)
      box(shell, dark, x, 0.5, z - 1.2 + s * 0.5, 0.5, 0.06, 0.08)
      box(shell, dark, x, 0.45, z - 1.2 + s * 0.5, 0.07, 0.9, 0.07)
    }
    // Pushed aside, so there is room to get in.
    for (const y of [0.52, 0.86]) {
      box(shell, pale, x, y, z - 1.2, 0.05, 0.2, 1.4)
      sign(
        shell,
        signGold,
        'stripes',
        x - Math.sign(x) * 0.03,
        y,
        z - 1.2,
        1.4,
        0.18,
        -Math.sign(x) * half,
      )
    }
    // Lane behind it
    const out = Math.sign(x)
    slab(shell, concrete, x + out * 6.4, 1.6, z, 0.3, 3.2, 13, 3)
    halo(x + out * 0.4, 3.5, z, 1.5, 1.5, 0xffa04d, 0.55)
    box(shell, lit, x - out * 0.1, 3.55, z, 0.3, 0.1, 0.5)
    box(shell, iron, x, 3.62, z, 0.4, 0.16, w + 0.3)
  }

  // Main gate: sliding panel pushed aside, boom, booth
  for (const s of [-1, 1]) {
    slab(shell, concrete, s * 4.15, 1.9, NORTH, 0.6, 3.8, 0.6, 3)
    box(shell, iron, s * 4.15, 3.87, NORTH, 0.72, 0.14, 0.72)
    box(shell, lit, s * 4.15, 4.02, NORTH, 0.3, 0.18, 0.3)
    halo(s * 4.15, 4.02, NORTH, 1.7, 1.7, 0xffab58, 0.6)
  }
  for (let i = 0; i < 15; i++) box(shell, iron, 4.6 + i * 0.42, 1.55, NORTH + 0.42, 0.06, 2.8, 0.06)
  for (const y of [0.24, 1.55, 2.9]) box(shell, iron, 7.5, y, NORTH + 0.42, 6.1, 0.1, 0.09)
  box(shell, gold, 4.1, 0.6, -17.5, 0.36, 1.2, 0.36, 0.03)
  // The boom is up: anyone can walk in.
  const boom = group(shell, 4.1, 1.02, -17.5)
  boom.rotation.z = -1.32
  box(boom, pale, -4, 0, 0, 7.9, 0.12, 0.07)
  sign(boom, signGold, 'stripes', -4, 0, 0.04, 7.9, 0.12)
  sign(boom, signGold, 'stripes', -4, 0, -0.04, 7.9, 0.12, PI)
  cyl(shell, iron, -3.85, 0.5, -17.5, 0.05, 1)
  const booth = group(contents, 6.4, 0, -16.6)
  box(booth, concrete, 0, 0.55, 0, 2.2, 1.1, 1.9)
  box(booth, pale, 0, 2.42, 0, 2.2, 0.32, 1.9)
  box(booth, dark, 0, 2.65, 0, 2.7, 0.14, 2.4)
  for (const s of [-1, 1])
    for (const t of [-1, 1]) box(booth, iron, s * 1.05, 1.7, t * 0.9, 0.12, 1.2, 0.12)
  box(booth, glass, 0, 1.68, 0, 2.05, 1.14, 1.75)
  box(booth, lit, 0, 2.2, 0.885, 1.3, 0.06, 0.02)
  sign(booth, signWhite, 'SAÍDA', 0, 2.42, 0.96, 1.05, 0.26)
  fixed(6.4, 1.35, -16.6, 2.2, 2.7, 1.9)
  shadow(6.4, -16.6, 3.8, 3.4)

  // Steel containers, 6.06 by 2.44 by 2.59
  const L = 6.06,
    W = 2.44,
    H = 2.59
  const tones = {
    blue: 0x3f7597,
    rust: 0xb0492c,
    green: 0x4d8069,
    mustard: 0xd09a3a,
    grey: 0x8f9896,
    teal: 0x3e7f86,
  }
  function container(x, y, z, tone, turn = 0, { code = 'IMPU 304217 4', through = false, brand } = {}) {
    const g = group(contents, x, y, z)
    g.rotation.y = turn
    const skin = mat(tones[tone], 'grain', 1.42, 0, 0.42),
      frame = mat(tones[tone], 'steel', 0.92, 0, 0.34)
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        box(g, frame, s * (W / 2 - 0.08), H / 2, t * (L / 2 - 0.08), 0.16, H, 0.16)
        for (const k of [0.08, H - 0.08])
          box(g, iron, s * (W / 2 - 0.085), k, t * (L / 2 - 0.09), 0.19, 0.17, 0.2)
      }
      box(g, frame, s * (W / 2 - 0.06), H - 0.06, 0, 0.12, 0.12, L)
      box(g, frame, s * (W / 2 - 0.06), 0.09, 0, 0.12, 0.18, L)
      slab(g, skin, s * (W / 2 - 0.09), H / 2, 0, 0.04, H - 0.2, L - 0.2, 2)
      // Pressed ribs. The low sun picks them out.
      for (let i = 0; i < 19; i++)
        box(g, skin, s * (W / 2 - 0.052), H / 2, -L / 2 + 0.34 + i * 0.299, 0.05, H - 0.3, 0.15)
      sign(
        g,
        signWhite,
        code,
        s * (W / 2 - 0.02),
        H - 0.42,
        -s * (through ? 0.7 : 1.95),
        1.5,
        0.24,
        s * half,
      )
      if (brand) sign(g, signWhite, brand, s * (W / 2 - 0.02), H * 0.52, s * 0.2, 3.1, 0.68, s * half)
    }
    slab(g, skin, 0, H - 0.06, 0, W - 0.2, 0.05, L - 0.2, 2)
    slab(g, through ? mat(0xa98d68, 'wood', 1.2) : frame, 0, 0.1, 0, W - 0.2, 0.05, L - 0.2, 2)
    const end = (t) => {
      box(g, frame, 0, H - 0.09, t * (L / 2 - 0.08), W, 0.18, 0.16)
      box(g, frame, 0, 0.09, t * (L / 2 - 0.08), W, 0.18, 0.16)
    }
    end(1)
    end(-1)
    if (through) {
      // Both ends open, doors folded back along the sides
      for (const t of [-1, 1])
        for (const s of [-1, 1]) {
          const door = group(g, s * (W / 2 + 0.05), H / 2, t * (L / 2 - 0.6))
          box(door, skin, 0, 0, 0, 0.05, H - 0.22, 1.16)
          for (const k of [-0.3, 0.3]) cyl(door, iron, s * 0.045, 0, k, 0.022, H - 0.24, 0.022, 8)
        }
    } else {
      slab(g, skin, 0, H / 2, -L / 2 + 0.1, W - 0.3, H - 0.3, 0.04, 2)
      for (let i = 0; i < 7; i++)
        box(g, skin, -0.93 + i * 0.31, H / 2, -L / 2 + 0.07, 0.15, H - 0.34, 0.05)
      for (const s of [-1, 1]) {
        box(g, skin, s * 0.55, H / 2, L / 2 - 0.06, 1.06, H - 0.36, 0.06)
        for (const k of [0.28, 0.82]) {
          cyl(g, iron, s * k, H / 2, L / 2, 0.022, H - 0.3, 0.022, 8)
          for (const q of [0.42, 1.25, 2.1]) box(g, iron, s * k, q, L / 2 - 0.01, 0.1, 0.07, 0.05)
        }
        box(g, iron, s * 0.42, 1.1, L / 2 + 0.03, 0.34, 0.04, 0.03)
        for (const q of [0.4, 1.3, 2.2]) box(g, dark, s * 1.08, q, L / 2 - 0.02, 0.09, 0.16, 0.07)
      }
      sign(g, signWhite, code, 0.55, 1.72, L / 2 - 0.02, 0.44, 0.1)
    }
    const along = Math.abs(Math.cos(turn)) > 0.5,
      size = along ? [W, L] : [L, W]
    if (through) {
      for (const s of [-1, 1]) fixed(x + s * (W / 2 - 0.02), y + H / 2, z, 0.2, H, L)
      fixed(x, y + H - 0.08, z, W, 0.16, L)
    } else fixed(x, y + H / 2, z, size[0], H, size[1])
    if (y < 0.1) shadow(x, z, size[0] * 1.45, size[1] * 1.32)
  }
  container(-9.7, 0, 7.4, 'blue', 0, { brand: 'IMPACTO' })
  container(-9.55, H, 6.9, 'green', PI, { code: 'IMPU 118062 9' })
  container(-6.4, 0, -10.2, 'rust', half, { brand: 'IMPACTO' })
  container(8.9, 0, 4.6, 'mustard', 0, { through: true, code: 'IMPU 118062 9' })
  container(11.6, 0, -12.2, 'grey', PI)
  container(11.5, H, -12.5, 'rust', 0, { code: 'IMPU 118062 9' })
  container(-12.3, 0, -13.7, 'teal', PI)

  // Box truck, nose to the gate
  const truck = group(contents, 5.4, 0, -6.2)
  const paintwork = mat(0xd9d5c8, 'grain', 1.4, 0, 0.5),
    trim = mat(0xe0672c, 'grain', 1.35, 0, 0.45)
  box(truck, dark, 0, 0.78, 0.2, 1.1, 0.22, 8.3)
  box(truck, paintwork, 0, 2.25, 1.35, 2.5, 2.6, 6, 0.03)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) box(truck, paintwork, s * 1.262, 2.25, -1.2 + i * 0.64, 0.03, 2.5, 0.07)
    box(truck, trim, s * 1.27, 1.2, 1.35, 0.03, 0.26, 5.96)
    sign(truck, signDark, 'CARGAS PESADAS', s * 1.29, 2.55, 1.35, 3.8, 0.66, s * half)
    box(truck, dark, s * 1.14, 0.7, 1.05, 0.05, 0.42, 1.9)
    for (const z of [2.6, 3.62, -2.85]) {
      const o = cyl(truck, rubber, s * 1.02, 0.5, z, 0.5, 0.34, 0.5, 24)
      o.rotation.z = half
      const hub = cyl(truck, iron, s * 1.17, 0.5, z, 0.25, 0.06, 0.25, 16)
      hub.rotation.z = half
    }
    box(truck, signal, s * 0.95, 0.98, 4.37, 0.34, 0.14, 0.03)
    // Mirrors
    box(truck, black, s * 1.42, 2.12, -3.55, 0.12, 0.46, 0.08, 0.02)
    box(truck, black, s * 1.3, 2.3, -3.5, 0.2, 0.04, 0.04)
  }
  box(truck, dark, 0, 2.2, 4.36, 0.03, 2.4, 0.03)
  for (const s of [-1, 1]) cyl(truck, iron, s * 0.2, 2.2, 4.38, 0.02, 2.4, 0.02, 8)
  box(truck, paintwork, 0, 1.62, -2.95, 2.36, 1.75, 1.75, 0.12)
  box(truck, paintwork, 0, 2.52, -2.85, 2.24, 0.5, 1.5, 0.16)
  box(truck, glass, 0, 2.08, -3.8, 2.02, 0.72, 0.09, 0.03)
  for (const s of [-1, 1]) {
    box(truck, glass, s * 1.17, 2.08, -3.0, 0.05, 0.62, 1.0, 0.02)
    box(truck, dark, s * 1.185, 1.5, -2.62, 0.02, 0.05, 0.2)
    box(truck, mat(0xfff0cf, 'white', 1.1, 5), s * 0.86, 1.02, -3.86, 0.36, 0.18, 0.05)
  }
  box(truck, trim, 0, 1.42, -3.845, 2.3, 0.16, 0.05)
  box(truck, black, 0, 1.16, -3.85, 1.2, 0.3, 0.05)
  box(truck, dark, 0, 0.62, -3.84, 2.38, 0.36, 0.2, 0.04)
  fixed(5.4, 1.75, -4.85, 2.56, 3.6, 6.1)
  fixed(5.4, 1.4, -9.2, 2.4, 2.8, 1.95)
  shadow(5.4, -6.4, 4.4, 10.4)

  // Forklift with a load on the forks
  const lift = group(contents, -4.7, 0, 4.7)
  lift.rotation.y = -half
  box(lift, gold, 0, 0.62, 0.45, 1.08, 0.62, 1.25, 0.08)
  box(lift, dark, 0, 0.62, 1.12, 1.02, 0.74, 0.34, 0.08)
  box(lift, black, 0, 1.02, 0.42, 0.52, 0.14, 0.5, 0.04)
  box(lift, black, 0, 1.3, 0.7, 0.5, 0.52, 0.12, 0.04)
  for (const s of [-1, 1]) {
    for (const [z, r] of [
      [-0.32, 0.32],
      [0.98, 0.26],
    ]) {
      const o = cyl(lift, rubber, s * 0.5, r, z, r, 0.2, r, 20)
      o.rotation.z = half
    }
    box(lift, dark, s * 0.46, 1.5, -0.18, 0.06, 1.3, 0.06)
    box(lift, dark, s * 0.46, 1.5, 0.95, 0.06, 1.3, 0.06)
    box(lift, iron, s * 0.34, 1.22, -0.62, 0.1, 2.3, 0.12)
    box(lift, iron, s * 0.26, 0.09, -1.2, 0.12, 0.05, 1.15)
  }
  box(lift, dark, 0, 2.16, 0.38, 1, 0.07, 1.3)
  for (const y of [0.4, 1.2, 2.3]) box(lift, iron, 0, y, -0.62, 0.74, 0.09, 0.09)
  line(
    lift,
    black,
    [
      [0, 0.98, 0.0],
      [0, 1.22, -0.14],
    ],
    0.02,
    4,
  )
  cyl(lift, black, 0, 1.24, -0.12, 0.17, 0.03).rotation.x = 0.7
  fixed(-4.8, 1.1, 4.7, 1.9, 2.2, 1.1)
  shadow(-4.6, 4.7, 3.8, 2.2)
  pallet(-3.15, 4.7, 0, half)
  crate(-3.15, 0.18, 4.7, 0.92, 0.03)

  // Concrete barriers, low enough to shoot over
  const profile = new T.Shape()
  ;[
    [-0.3, 0],
    [-0.3, 0.12],
    [-0.13, 0.36],
    [-0.09, 1.16],
    [0.09, 1.16],
    [0.13, 0.36],
    [0.3, 0.12],
    [0.3, 0],
  ].forEach(([x, y], i) => profile[i ? 'lineTo' : 'moveTo'](x, y))
  function barrier(x, z, along = 'x', w = 2.9) {
    const g = group(contents, x, 0, z)
    g.rotation.y = along === 'x' ? half : 0
    const geo = new T.ExtrudeGeometry(profile, { depth: w, bevelEnabled: false })
    geo.translate(0, 0, -w / 2)
    mesh(g, geo, concrete)
    for (const s of [-1, 1]) {
      sign(g, signGold, 'stripes', s * 0.118, 0.84, 0, w * 0.9, 0.22, s * half).rotation.z = 0
      box(g, black, 0, 0.05, s * w * 0.3, 0.62, 0.1, 0.3)
    }
    if (along === 'x') fixed(x, 0.58, z, w, 1.16, 0.5)
    else fixed(x, 0.58, z, 0.5, 1.16, w)
    shadow(x, z, ...(along === 'x' ? [w * 1.25, 1.5] : [1.5, w * 1.25]))
  }
  barrier(-2.4, 7.6)
  barrier(3.4, 8.6)
  barrier(1.3, 1.2)
  barrier(-1.7, -5.6)
  barrier(-9.2, 0.6)
  barrier(1.4, -11.4)
  barrier(11.9, -3.2, 'z', 2.4)
  barrier(-11.7, -5.8, 'z', 2.4)

  // Cable reel, pipes, tyres, bins, loose cargo
  const reel = group(contents, -6.7, 0, 0.1)
  const board = mat(0xc49a66, 'wood', 1.5)
  for (const y of [0.05, 1.07]) cyl(reel, board, 0, y, 0, 0.82, 0.1, 0.82, 28)
  cyl(reel, black, 0, 0.56, 0, 0.55, 0.94, 0.55, 28)
  for (let i = 0; i < 7; i++) cyl(reel, rubber, 0, 0.16 + i * 0.135, 0, 0.575, 0.07, 0.575, 28)
  cyl(reel, iron, 0, 1.14, 0, 0.13, 0.05)
  fixed(-6.7, 0.57, 0.1, 1.5, 1.14, 1.5)
  shadow(-6.7, 0.1, 2.6, 2.6)
  const pipes = group(contents, 1.9, 0, -8.3)
  for (const [x, y] of [
    [-0.52, 0.5],
    [0.52, 0.5],
  ]) {
    const geo = new T.CylinderGeometry(0.5, 0.5, 2.6, 24, 1, true),
      inner = new T.CylinderGeometry(0.4, 0.4, 2.6, 24, 1, true)
    inner.scale(-1, 1, 1)
    for (const q of [geo, inner]) mesh(pipes, q, concrete, y - 0.5, y, x).rotation.z = half
    for (const s of [-1, 1]) {
      const ring = mesh(pipes, new T.RingGeometry(0.4, 0.5, 24), concrete, s * 1.3, y, x)
      ring.rotation.y = s * half
    }
  }
  for (const s of [-1, 1]) box(pipes, board, s * 0.8, 0.06, 0, 0.12, 0.12, 2.3)
  fixed(1.9, 0.5, -8.3, 2.6, 1, 2.05)
  shadow(1.9, -8.3, 3.7, 3.1)
  function tyres(x, z, n) {
    for (let i = 0; i < n; i++) {
      const o = mesh(contents, new T.TorusGeometry(0.33, 0.15, 10, 22), rubber)
      o.position.set(x + rand() * 0.06, 0.15 + i * 0.26, z + rand() * 0.06)
      o.rotation.x = half
    }
    fixed(x, n * 0.13, z, 0.92, n * 0.26 + 0.05, 0.92)
    shadow(x, z, 1.8, 1.8)
  }
  tyres(12.7, 9.9, 4)
  tyres(12.9, 8.9, 3)
  tyres(-1.6, -13.4, 4)
  const bin = group(contents, -12.2, 0, 14.4)
  const olive = mat(0x55614a, 'steel', 0.95, 0, 0.25)
  box(bin, olive, 0, 0.72, 0, 1.6, 1.12, 2.6)
  for (let i = -3; i <= 3; i++) box(bin, olive, 0.82, 0.72, i * 0.38, 0.05, 1.04, 0.07)
  box(bin, dark, 0, 1.32, 0, 1.7, 0.09, 2.7)
  fixed(-12.2, 0.7, 14.4, 1.7, 1.4, 2.7)
  shadow(-12.2, 14.4, 3, 4)
  pallet(5.1, 1.1)
  crate(5.1, 0.18, 1.1, 0.98, 0.05)
  crate(6.2, 0, 0.7, 0.9, -0.1)
  crate(-3.6, 0, -1.6, 1.12, 0.12)
  crate(-4.75, 0, -1.4, 0.96, -0.08)
  crate(-4.2, 1.12, -1.55, 0.8, 0.3)
  crate(9.4, 0, -7.4, 1.15, 0.06)
  crate(9.5, 1.15, -7.4, 0.86, -0.16)
  crate(-8.9, 0, -5.9, 1.05, 0.1)
  crate(-12.6, 0, 2.6, 1.2, -0.05)
  crate(4.6, 0, 11.4, 1, 0.12)
  pallet(-12.5, 11.2)
  pallet(-12.52, 11.22, 0.174, 0.06)
  pallet(-12.48, 11.18, 0.348, -0.04)
  fixed(-12.5, 0.26, 11.2, 1.5, 0.52, 1.1)
  crate(10.9, 0, 12.6, 1.1, 0.2)
  pallet(-5.3, 11.6, 0, 0.05)
  crate(-5.3, 0.18, 11.6, 0.95, 0.1)

  // Light poles
  for (const [x, z, s] of [
    [-13.2, -9.6, 1],
    [13.2, 1.9, -1],
    [-13.2, 5.2, 1],
    [13.2, -16.2, -1],
  ]) {
    cyl(contents, iron, x, 3.2, z, 0.06, 6.4, 0.1, 10)
    box(contents, concrete, x, 0.3, z, 0.5, 0.6, 0.5)
    box(contents, iron, x + s * 0.55, 6.35, z, 1.2, 0.07, 0.07)
    box(contents, black, x + s * 1.1, 6.32, z, 0.5, 0.1, 0.24)
    box(contents, lit, x + s * 1.1, 6.26, z, 0.42, 0.04, 0.18)
    halo(x + s * 1.1, 6.2, z, 1.6, 1.1, 0xffb265, 0.6)
    fixed(x, 3.2, z, 0.5, 6.4, 0.5)
  }

  for (const [x, z, tone] of [
    [2.5, 4.6],
    [3.15, 4.2, iron],
    [-8.2, -3.1],
    [12.4, -6.2],
    [12.9, -6.9, iron],
    [-10.7, -11.4],
    [-2.6, -11.2, iron],
    [6.9, 9.7],
  ])
    barrel(x, z, tone)
  for (const [x, z] of [
    [6.6, 2.1],
    [-2.4, 1.9],
    [3.3, -12.9],
    [-7.9, 11.9],
    [-6.2, -7.6],
  ])
    carton(x, z)

  // What shows over the walls: stacks, sheds and cranes, fading in the haze
  const far = [mat(0x6d7780, 'door', 1.1), mat(0x8f5a45, 'door', 1.1), mat(0x4d7480, 'door', 1.1)]
  const stack = (x, z, rows, cols, turn) => {
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows - Math.floor(rand() * 2); j++)
        box(
          shell,
          far[Math.floor(rand() * 3)],
          x + (turn ? 0 : i * 2.7),
          1.3 + j * 2.62,
          z + (turn ? i * 2.7 : 0),
          turn ? L : W,
          H,
          turn ? W : L,
        )
  }
  stack(-24, -15, 3, 7, true)
  stack(24, -14, 3, 9, true)
  stack(-19, -38, 4, 6, false)
  stack(7, -40, 3, 7, false)
  box(shell, far[0], -34, 5, -52, 26, 10, 14)
  box(shell, far[2], 30, 6.5, -58, 34, 13, 16)
  box(shell, far[0], 44, 5, -8, 14, 10, 40)
  box(shell, far[1], -46, 6, 4, 14, 12, 34)
  for (const [x, h] of [
    [-27, 24],
    [-24, 20],
  ])
    cyl(shell, far[1], x, h / 2, -62, 1, h, 1.4, 14)
  const crane = (x, z, s) => {
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        box(shell, far[1], x + a * 4 * s, 9 * s, z + b * 3 * s, 0.7 * s, 18 * s, 0.7 * s)
    box(shell, far[1], x, 11 * s, z, 8.4 * s, 0.8 * s, 6.6 * s)
    box(shell, far[1], x - 6 * s, 18 * s, z, 34 * s, 1 * s, 1.4 * s)
    box(shell, far[1], x, 23 * s, z, 0.8 * s, 10 * s, 0.8 * s)
    for (const [to, w] of [
      [-20, 21.6],
      [9, 11],
    ])
      line(
        shell,
        far[1],
        [
          [x, 27.6 * s, z],
          [x + to * s, 18.4 * s, z],
        ],
        0.13 * s,
        1,
        false,
        5,
      )
    box(shell, far[2], x + 4 * s, 19.2 * s, z, 3 * s, 2 * s, 2 * s)
  }
  crane(15, -66, 1)
  crane(-8, -78, 1)
  crane(48, -44, 0.9)
  dome(shell)

  // Dust in the low light
  const pts = []
  for (let i = 0; i < 520; i++) pts.push(rand() * 27 - 13.5, rand() * 4.5, rand() * 32 - 16)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  motes = new T.Points(
    geo,
    new T.PointsMaterial({
      color: 0xffd9a0,
      transparent: true,
      blending: T.AdditiveBlending,
      size: 0.018,
      opacity: 0.3,
      depthWrite: false,
    }),
  )
  sceneFX.add(motes)
  const sky = shell.children.at(-1)
  sky.removeFromParent()
  statics.push(...batch(shell).children.slice(), ...batch(contents).children.slice())
  cast(shell)
  cast(contents)
  shell.add(sky)
}
