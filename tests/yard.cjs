const restart = require('./seed.cjs')
// The cargo yard, running and crouching, without a browser.
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const source = buildSync({
  stdin: {
    contents: `
  export * from './shoulder.js'
  export {pose,createPlayer,boots,cadence,sink,barrelTip,selectWeapon} from './player.js'
  export {initPhysics,resetPhysics,resolvePlayerCollision,hitTest,moveTo,targets,sim} from './physics.js'
  export {makeHangar} from './hangar.js'
  export {makeYard,ways} from './yard.js'
  export {here} from './place.js'
  export {v,T,camera,hero} from './engine.js'
`,
    resolveDir: require('node:path').resolve('src'),
  },
  platform: 'node',
  bundle: true,
  format: 'cjs',
  write: false,
  define: require('./assets.cjs'),
})
const mod = {}
new Function('module', 'require', source.outputFiles[0].text)(mod, require)
const m = mod.exports
const { v, T, camera } = m
const hangar = m.makeHangar()
m.initPhysics()
m.createPlayer()
restart()

// 1. Going to the yard leaves the warehouse and its people behind.
m.resetPhysics(true, false)
const before = {
  bodies: m.sim.bodies.length,
  people: m.targets.length,
  joints: m.sim.constraints.length,
}
const yard = m.makeYard()
assert.equal(m.here, hangar, 'criar o pátio não pode trocar de lugar')
m.moveTo(yard, false)
m.resetPhysics(false, false)
assert.equal(m.here, yard)
assert(yard.root.visible && !hangar.root.visible)
assert.equal(m.targets.length, 0)
assert.equal(m.sim.constraints.length, 0, 'sobraram juntas do galpão')
console.log('OK — pátio separado do galpão, ainda sem personagens')

// 2. On foot: from the dock to the gate and to both side entrances.
const CELL = 0.2,
  { minX, maxX, minZ, maxZ } = yard.floor
const free = (x, z) => {
  const at = v(x, 1.64, z)
  m.resolvePlayerCollision(at)
  return Math.hypot(at.x - x, at.z - z) < 0.01
}
const wide = Math.round((maxX - minX) / CELL),
  deep = Math.round((maxZ - minZ) / CELL)
const open = new Uint8Array((wide + 1) * (deep + 1)),
  seen = new Uint8Array(open.length)
for (let j = 0; j <= deep; j++)
  for (let i = 0; i <= wide; i++) open[j * (wide + 1) + i] = +free(minX + i * CELL, minZ + j * CELL)
const cell = (x, z) => [Math.round((x - minX) / CELL), Math.round((z - minZ) / CELL)]
const queue = [cell(yard.start.x, yard.start.z)]
seen[queue[0][1] * (wide + 1) + queue[0][0]] = 1
for (let q; (q = queue.pop()); )
  for (const [a, b] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const i = q[0] + a,
      j = q[1] + b,
      k = j * (wide + 1) + i
    if (i < 0 || j < 0 || i > wide || j > deep || seen[k] || !open[k]) continue
    seen[k] = 1
    queue.push([i, j])
  }
const reached = (x, z, name) => {
  const [i, j] = cell(x, z)
  assert(seen[j * (wide + 1) + i], 'não dá para chegar: ' + name)
}
reached(0, -16.5, 'portão')
reached(-13.2, -6, 'entrada oeste')
reached(13.2, -2, 'entrada leste')
reached(8.9, 4.6, 'contêiner aberto')
const total = open.reduce((a, b) => a + b, 0),
  walked = seen.reduce((a, b) => a + b, 0)
assert(walked / total > 0.985, 'há cantos presos ' + walked + '/' + total)
assert(total * CELL * CELL > 450, 'pátio apertado')
console.log('OK — do galpão se chega ao portão, às laterais e por dentro do contêiner')

// 3. The camera never ends up inside something, standing or crouched.
const solid = (b) => b.d > 0.01
const boxes = [...yard.solids, ...yard.screens].filter(solid)
let checked = 0
for (let i = 0; i < 520; i++) {
  const at = v(minX + Math.random() * (maxX - minX), 1.64, minZ + Math.random() * (maxZ - minZ))
  if (!free(at.x, at.z)) continue
  for (let k = 0; k < 10; k++) {
    const yaw = (k * Math.PI) / 5,
      pitch = -1.2 + Math.random() * 2.25
    m.resetShoulder()
    m.orbit(camera, at, yaw, pitch, 2.6, 1.6, 1 / 60, k % 2 ? 0.32 : 0)
    const c = camera.position
    const info = [at.toArray(), k, c.toArray()].join(' | ')
    assert(c.x > -14.2 && c.x < 14.2 && c.z > -18.3 && c.z < 17.2 && c.y > 0.1, 'fora do pátio ' + info)
    for (const b of boxes)
      assert(
        Math.abs(c.x - b.x) > b.w / 2 || Math.abs(c.y - b.y) > b.h / 2 || Math.abs(c.z - b.z) > b.d / 2,
        'dentro de um obstáculo ' + info,
      )
    checked++
  }
}
assert(checked > 3000)
console.log('OK — câmera fora de muros e cargas em', checked, 'posições')

// 4. Shots: over the yard they go far, and the barriers stop them.
const shot = (from, to) =>
  m.hitTest(new T.Raycaster(from, to.clone().sub(from).normalize(), 0, yard.reach))
const barriers = yard.solids.filter((b) => Math.abs(b.h - 1.16) < 0.001)
assert(barriers.length >= 8)
for (const b of barriers) {
  const across = b.w > b.d ? v(0, 0, 1) : v(1, 0, 0),
    at = v(b.x, 0, b.z)
  const low = at.clone().addScaledVector(across, 0.9).setY(0.75)
  const hit = shot(low, at.clone().addScaledVector(across, -0.9).setY(0.75))
  assert(hit && hit.point.distanceTo(low) < 1, 'a barreira deixou passar')
}
console.log('OK — as', barriers.length, 'barreiras param os tiros')

// 5. Crouched, the whole body fits behind a barrier, still or moving, and
// raising the weapon brings the barrel back over the top.
const act = (o) =>
  m.pose({
    at: v(0, 0, 11),
    yaw: 0,
    look: { yaw: 0, pitch: 0 },
    target: v(0, 1.35, -20),
    aim: 0,
    pace: 0,
    step: 0,
    heading: 0,
    recoil: 0,
    loading: 0,
    t: 0,
    blast: 0,
    ...o,
  })
function top() {
  let y = 0
  const p = v()
  m.hero.traverse((o) => {
    if (!o.isMesh) return
    for (let a = o; a; a = a.parent) if (!a.visible) return
    const at = o.geometry.attributes.position
    for (let i = 0; i < at.count; i++)
      y = Math.max(y, p.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).y)
  })
  return y
}
act({})
const tall = top()
act({ duck: 1 })
const hidden = top()
let moving = 0
for (let i = 0; i < 12; i++) {
  act({ duck: 1, pace: 1.35, step: (i * Math.PI) / 6 })
  moving = Math.max(moving, top())
}
act({ duck: 1, aim: 1 })
const barrel = m.barrelTip.getWorldPosition(v()).y
// Reloading there used to lift the weapon to the chest of someone standing.
for (const id of [0, 1, 2]) {
  m.selectWeapon(id)
  for (const pace of [0, 1.35])
    for (let i = 1; i < 8; i++) {
      act({ duck: 1, pace, step: i, loading: Math.sin((i / 8) * Math.PI) })
      const y = m.barrelTip.getWorldPosition(v()).y
      assert(y < 1.12 && y > 0.55, 'arma ' + id + ' aparece ao recarregar: ' + y)
      assert(top() < (pace ? 1.2 : 1.16), 'arma ' + id + ' recarregando: ' + top())
    }
}
m.selectWeapon(0)
assert(tall > 1.7 && hidden < 1.16 && moving < 1.2, [tall, hidden, moving].join())
assert(barrel > 1.25 && barrel < 1.42, 'cano agachado ' + barrel)
console.log('OK — agachado some atrás da barreira e mira por cima dela')

// 6. Boots stay planted while running and while moving crouched.
for (const [name, pace, duck] of [
  ['correndo', 4.7, 0],
  ['agachado', 1.35, 1],
  ['andando', 2.7, 0],
]) {
  const at = v(0, 0, 11),
    dt = 1 / 240,
    planted = [],
    flying = []
  let step = 0,
    last = null
  for (let i = 0; i < 480; i++) {
    at.z -= pace * dt
    step += m.cadence(pace) * dt
    act({ at, pace, step, duck, target: at.clone().add(v(0, 1.35, -20)) })
    const now = m.boots()
    for (const p of now) assert(p.y > 0.09, name + ': bota no piso ' + p.y)
    if (last) {
      const slip = Math.min(...now.map((p, k) => Math.hypot(p.x - last[k].x, p.z - last[k].z))) / dt
      ;(slip < pace * 0.25 ? planted : flying).push(slip)
    }
    last = now
  }
  const share = planted.length / 479
  if (pace > 4) assert(share > 0.5 && share < 0.8, 'correr precisa de fase no ar ' + share)
  else assert(share > 0.95, name + ' escorrega ' + share)
}
console.log('OK — botas firmes ao correr e ao andar agachado')

// 7. And back: the warehouse is just as it was.
m.moveTo(hangar, true)
m.resetPhysics(true, false)
assert.deepEqual(
  { bodies: m.sim.bodies.length, people: m.targets.length, joints: m.sim.constraints.length },
  before,
)
assert(hangar.root.visible && !yard.root.visible)
for (const a of m.targets) assert(a.parts[0].g.position.y > 0.5)
m.moveTo(yard, false)
m.moveTo(hangar, true)
assert.equal(m.sim.bodies.length, before.bodies, 'ida e volta acumulou corpos')
console.log('OK — voltar ao galpão repõe tudo, sem acumular nada')
