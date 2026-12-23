// How arms and legs get from the fall to a posture: nothing passes through the
// rest of the body, no joint turns further than it can, no foot is left in the
// air and nothing jumps. The shapes and angles here are measured from the drawn
// parts alone, without the code that keeps them apart.
// The sections are independent, so each one runs in a process of its own.
const part = process.argv[2]
if (!part) {
  const { spawn } = require('node:child_process')
  for (const name of ['people', 'armed', 'crossed'])
    spawn(process.execPath, [__filename, name], { stdio: 'inherit' }).on('close', (code) => {
      if (code !== 0) process.exitCode = 1
    })
  return
}
const restart = require('./seed.cjs')
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const source = buildSync({
  stdin: {
    contents: `export {initPhysics,resetPhysics,targets,updateActors,stepPhysics,applyHit} from './physics.js'
  export {makeHangar} from './hangar.js'
  export {trainees} from './lastStand.js'
  export {v} from './engine.js'
  export {weapons} from './arsenal.js'`,
    resolveDir: require('node:path').resolve('src'),
  },
  platform: 'node',
  bundle: true,
  format: 'cjs',
  write: false,
  define: require('./assets.cjs'),
})
const mod = { exports: {} }
new Function('module', 'exports', 'require', source.outputFiles[0].text)(mod, mod.exports, require)
const m = mod.exports
const { targets, resetPhysics, v, weapons } = m
m.makeHangar()
m.initPhysics()
restart()
const DT = 1 / 120
const PARENT = [1, 2, 3, -1, 3, 4, 5, 1, 7, 8, 3, 10, 11, 1, 13, 14]
const NAMES = [
  'cabeça',
  'tórax',
  'abdome',
  'quadril',
  'coxa',
  'canela',
  'pé',
  'braço',
  'antebraço',
  'mão',
]
const name = (i) => (i < 4 ? NAMES[i] : NAMES[4 + ((i - 4) % 6)] + (i < 10 ? ' E' : ' D'))
const PLACES = {
  foot: [12, -0.02],
  ankle: [11, -0.17],
  shin: [11, -0.02],
  knee: [11, 0.17],
  thigh: [10, 0.02],
  hip: [3, 0.05],
  shoulder: [13, 0.1],
}

// ---- Shapes ----
function capsule(a, i) {
  const { g, d, h } = a.parts[i],
    k = (i - 4) % 6,
    foot = k === 2
  const r = [0.062, 0.05, 0.045, 0.05, 0.041, 0.036][k]
  const half = foot ? d / 2 - r : Math.max(0.01, h / 2 - (k === 5 ? 0.03 : 0.02))
  const end = (s) =>
    (foot ? v(0, -0.01, s * half) : v(0, s * half, 0)).applyQuaternion(g.quaternion).add(g.position)
  return { from: end(1), to: end(-1), r }
}
function between(m, n) {
  const a = m.to.clone().sub(m.from),
    b = n.to.clone().sub(n.from),
    c = m.from.clone().sub(n.from)
  const aa = a.dot(a),
    bb = b.dot(b),
    ab = a.dot(b),
    den = aa * bb - ab * ab
  const unit = (x) => Math.min(1, Math.max(0, x))
  let s = den > 1e-9 ? unit((ab * b.dot(c) - a.dot(c) * bb) / den) : 0,
    t = (ab * s + b.dot(c)) / bb
  if (t < 0 || t > 1) {
    t = unit(t)
    s = unit((t * ab - a.dot(c)) / aa)
  }
  return m.from.clone().addScaledVector(a, s).distanceTo(n.from.clone().addScaledVector(b, t))
}
// Half sizes and rounding, a little inside the clothes.
const TRUNK = [
  [0.075, 0.11, 0.09, 0.07],
  [0.165, 0.18, 0.1, 0.09],
  [0.125, 0.09, 0.088, 0.08],
  [0.15, 0.08, 0.095, 0.085],
]
function toTrunk(a, i, p) {
  const [w, h, d, r] = TRUNK[i],
    { g } = a.parts[i]
  const l = p.clone().sub(g.position).applyQuaternion(g.quaternion.clone().invert())
  const x = Math.abs(l.x) - w + r,
    y = Math.abs(l.y) - h + Math.min(r, h),
    z = Math.abs(l.z) - d + r
  return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r
}
// The deepest place where two parts that aren't joined share the same room.
function deepest(a) {
  const shapes = []
  for (let i = 4; i < 16; i++) shapes[i] = capsule(a, i)
  let worst = { deep: 0, who: '' }
  const see = (deep, i, j) => {
    if (deep > worst.deep) worst = { deep, who: name(i) + ' em ' + name(j) }
  }
  for (let i = 4; i < 16; i++) {
    for (let j = i + 1; j < 16; j++) {
      const same = Math.floor((i - 4) / 3) === Math.floor((j - 4) / 3)
      // Both hands hold the pistol together.
      if (same || (i === 4 && j === 10) || (a.hold && i === 9 && j === 15)) continue
      see(shapes[i].r + shapes[j].r - between(shapes[i], shapes[j]), i, j)
    }
    const k = (i - 4) % 6
    for (let j = 0; j < 4; j++) {
      // A thigh begins in the hips and an upper arm in the chest.
      if ((k === 0 && j > 1) || (k === 3 && j === 1)) continue
      let near = 9
      for (let s = 0; s <= 6; s++)
        near = Math.min(near, toTrunk(a, j, shapes[i].from.clone().lerp(shapes[i].to, s / 6)))
      see(shapes[i].r - near, i, j)
    }
  }
  return worst
}

// ---- Joints ----
const turnOf = (a, i) =>
  a.parts[i].g.quaternion
    .clone()
    .multiply(a.parts[i].restQuaternion.clone().invert())
    .multiply(a.bindRot)
const DEG = 180 / Math.PI
// Degrees past what a hip, a shoulder or an ankle does.
function strained(a) {
  const turns = a.parts.map((_, i) => turnOf(a, i))
  const own = (i) => turns[PARENT[i]].clone().invert().multiply(turns[i])
  let worst = 0
  const see = (by) => (worst = Math.max(worst, by))
  const twist = (q) => {
    const t = 2 * Math.atan2(q.y, q.w)
    return Math.abs(t > Math.PI ? t - 2 * Math.PI : t < -Math.PI ? t + 2 * Math.PI : t) * DEG
  }
  for (const i of [4, 10]) {
    const q = own(i),
      d = v(0, -1, 0).applyQuaternion(q)
    const flex = Math.atan2(d.z, -d.y) * DEG,
      open = Math.asin(Math.min(1, Math.max(-1, d.x * (i < 10 ? -1 : 1)))) * DEG
    if (open < 60) see(Math.max(-32 - flex, flex - 135)) // bent
    see(Math.max(open - 62, -38 - open)) // open
    see(twist(q) - 62) // turned
    see(2 * Math.acos(Math.min(1, Math.abs(own(i + 2).w))) * DEG - 62) // foot
  }
  for (const i of [7, 13]) {
    const q = own(i),
      d = v(0, -1, 0).applyQuaternion(q),
      out = d.x * (i < 10 ? -1 : 1)
    see((-d.z - 0.86) * 90) // back
    see((-out - 0.78) * 90) // across
    if (d.z < -0.3) see((-out - 0.25) * 90) // behind the back
    // Straight overhead there is no telling a turn from a swing.
    if (d.y < 0.6) see(twist(q) - 120) // turned
  }
  return worst
}

// ---- Falls ----
function fall(id, place, side, way, armed, eye) {
  resetPhysics(true, armed)
  const a = targets[id]
  const tick = () => {
    if (armed) m.trainees(DT, eye)
    m.updateActors(DT)
    m.stepPhysics(DT)
  }
  for (let n = 0; n < 12 + 5 * id; n++) tick()
  const [bone, y] = PLACES[place]
  for (let n = 0; n < 9 && !a.fallen; n++) {
    const o = a.parts[bone > 9 && side < 0 ? bone - 6 : bone],
      d = v(0, 0, way).applyQuaternion(a.rot)
    const point = v(0, y, 0).applyQuaternion(o.g.quaternion).add(o.g.position).addScaledVector(d, -0.07)
    m.applyHit({ obj: o, point }, d, 1, 14, weapons[1], true)
    for (let k = 0; k < 45 && !a.fallen; k++) tick()
  }
  return { a, tick }
}
// Counts moments, not falls: what is seen for an instant is seen all the same.
function watch(rounds, armed) {
  const sum = { turning: 0, still: 0, crossed: 0, resting: 0, bent: 0, stiff: 0, floating: 0 }
  const postures = new Set()
  let jump = 0,
    seen = 0
  const places = Object.keys(PLACES)
  for (let round = 0; round < rounds; round++) {
    const place = places[round % places.length],
      eye = v(5 * Math.sin(round * 2.4), 1.64, 5 * Math.cos(round * 2.4))
    const { a, tick } = fall(
      round % 3,
      place,
      (round >> 1) % 2 ? 1 : -1,
      round % 5 === 4 ? 1 : -1,
      armed,
      eye,
    )
    if (!a.fallen || a.hp <= 0) continue
    let last = null,
      first = null,
      since = 0
    for (let n = 0; n < 120 * 7; n++) {
      tick()
      const g = a.ground
      if (!g?.key) continue
      const now = a.parts.map((p) => p.g.position.clone())
      first ??= now
      if (last)
        now.forEach((p, i) => {
          const by = p.distanceTo(last[i])
          if (by > jump) jump = by
          assert(by < 0.06, 'salto de ' + name(i) + ' ' + place + ' ' + g.posture + ' ' + by.toFixed(3))
          // A hand may already lie a little too low when the fall ends.
          const least = since > 60 ? 0.005 : Math.min(0.005, first[i].y - 0.01)
          assert(
            p.y > least,
            name(i) + ' abaixo do piso ' + place + ' ' + g.posture + ' ' + p.y.toFixed(3),
          )
        })
      last = now
      since++
      if (n % 5) continue
      const { deep, who } = deepest(a),
        by = strained(a)
      if (g.moving) {
        sum.turning++
        // An arm the body fell on takes a moment to get out.
        if (since > 60)
          assert(deep < 0.09, who + ' ao virar: ' + place + ' ' + g.posture + ' ' + deep.toFixed(3))
        if (deep > 0.03) sum.crossed++
        if (by > 8) sum.bent++
        if (Math.max(now[6].y, now[12].y) > 0.45 && now[1].y < 0.75) sum.floating++
      } else if (g.age > g.time0 + 0.5) {
        sum.still++
        postures.add(g.posture)
        assert(deep < 0.09, who + ' parado: ' + place + ' ' + g.posture + ' ' + deep.toFixed(3))
        if (deep > 0.03) sum.resting++
        if (by > 8) sum.stiff++
      }
    }
    seen++
  }
  return { ...sum, postures, jump, seen }
}
function judge(r, title) {
  const share = (x, of) => x / Math.max(1, of)
  assert(r.seen > 12 && r.turning > 300 && r.still > 300, 'poucos casos ' + JSON.stringify(r))
  assert(r.postures.size > 2, [...r.postures].join())
  // Before, 6 in 10 moments of a turn and 8 in 10 at rest had crossed parts.
  assert(
    share(r.crossed, r.turning) < 0.1,
    'partes atravessadas ao virar ' + share(r.crossed, r.turning),
  )
  assert(share(r.resting, r.still) < 0.05, 'partes atravessadas na pose ' + share(r.resting, r.still))
  assert(share(r.bent, r.turning) < 0.2, 'juntas torcidas ao virar ' + share(r.bent, r.turning))
  assert(share(r.stiff, r.still) < 0.1, 'juntas torcidas na pose ' + share(r.stiff, r.still))
  assert(share(r.floating, r.turning) < 0.08, 'pés no ar ao virar ' + share(r.floating, r.turning))
  const p = (x) => (100 * x).toFixed(0) + '%'
  console.log(
    `OK — ${title}: ao virar, ${p(share(r.crossed, r.turning))} dos momentos com partes juntas demais e`,
    `${p(share(r.floating, r.turning))} com o pé no ar; parado, ${p(share(r.resting, r.still))};`,
    `maior passo ${(100 * r.jump).toFixed(1)} cm`,
  )
}

const sections = {
  people: () => judge(watch(35, false), 'NPCs'),
  armed: () => judge(watch(35, true), 'Armados'),
  // Legs that land crossed get free over each other, not through.
  crossed() {
    let free = 0,
      all = 0
    for (let round = 0; round < 24; round++) {
      const { a, tick } = fall(
        round % 3,
        ['ankle', 'shin', 'foot'][round % 3],
        round % 2 ? 1 : -1,
        -1,
        false,
      )
      if (!a.fallen || a.hp <= 0) continue
      for (let n = 0; n < 120 * 9; n++) tick()
      const g = a.ground
      if (!g?.key || g.moving || !['sit', 'kneel'].includes(g.posture)) continue
      all++
      // The left foot ends up on the left.
      const right = v(1, 0, 0).applyAxisAngle(v(0, 1, 0), g.key.yaw)
      const gap = a.parts[12].g.position.clone().sub(a.parts[6].g.position).dot(right)
      if (gap > 0) free++
    }
    assert(all > 8, 'poucos casos ' + all)
    assert(free >= all - 1, 'pernas cruzadas ' + free + ' de ' + all)
    console.log(`OK — quem cai com as pernas cruzadas passa uma por cima da outra: ${free} de ${all}`)
  },
}
sections[part]()
