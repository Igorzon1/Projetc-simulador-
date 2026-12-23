const restart = require('./seed.cjs')
// The third-person camera and the player's stride, without a browser.
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const source = buildSync({
  stdin: {
    contents: `
  export * from './shoulder.js'
  export {pose,createPlayer,boots,cadence,wrap} from './player.js'
  export {initPhysics,resetPhysics,resolvePlayerCollision,targets} from './physics.js'
  export {makeHangar,solids,screens,barricades,movables} from './hangar.js'
  export {here} from './place.js'
  export {v,T,camera} from './engine.js'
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
m.makeHangar()
m.initPhysics()
m.createPlayer()
restart()
const still = { aspect: 1.6, delta: 1 / 60 }
function place(player, yaw, pitch, distance = 2.6) {
  m.resetShoulder()
  const pivot = m.orbit(camera, player, yaw, pitch, distance, still.aspect, still.delta)
  camera.rotation.set(pitch, yaw, 0, 'YXZ')
  camera.updateMatrixWorld()
  return pivot
}

// 1. From anywhere the player can stand, at any angle, the camera stays in
// the building and out of the crates, shelves, pillars and barriers.
let checked = 0,
  shortened = 0
for (const armed of [false, true]) {
  m.resetPhysics(true, armed)
  const boxes = [...m.solids, ...m.screens]
  if (armed) for (const b of m.barricades) boxes.push({ ...b, y: b.h / 2 })
  const { minX, maxX, minZ, maxZ } = m.here.floor
  for (let i = 0; i < 260; i++) {
    const at = v(minX + Math.random() * (maxX - minX), 1.64, minZ + Math.random() * (maxZ - minZ))
    for (let k = 0; k < 4; k++) m.resolvePlayerCollision(at)
    if (boxes.some((b) => Math.abs(at.x - b.x) < b.w / 2 + 0.3 && Math.abs(at.z - b.z) < b.d / 2 + 0.3))
      continue
    for (let k = 0; k < 12; k++) {
      place(at, (k * Math.PI) / 6, -1.2 + Math.random() * 2.25)
      const c = camera.position
      const info = [at.toArray(), k, c.toArray()].join(' | ')
      assert(Math.abs(c.x) < 7.9 && c.z > -9.1 && c.z < 9.9 && c.y > 0.1 && c.y < 7, info)
      for (const b of boxes)
        assert(
          Math.abs(c.x - b.x) > b.w / 2 ||
            Math.abs(c.y - b.y) > b.h / 2 ||
            Math.abs(c.z - b.z) > b.d / 2,
          'dentro de um obstáculo ' + info,
        )
      checked++
      if (Math.hypot(c.x - at.x, c.y - 1.56, c.z - at.z) < 2.3) shortened++
    }
  }
}
assert(checked > 3000 && shortened > 200)
console.log(
  'OK — câmera fora de paredes e obstáculos em',
  checked,
  'posições,',
  shortened,
  'com aproximação',
)

// 2. The opening view and the zoom keep the same point under the crosshair.
m.resetPhysics(true, false)
const player = v(0, 1.64, 5),
  chest = v(0, 1.343, 0)
for (const aspect of [0.46, 1, 1.6, 2.2]) {
  still.aspect = aspect
  const { yaw, pitch } = m.facing(player, chest, aspect)
  for (const distance of [2.6, 1.3]) {
    place(player, yaw, pitch, distance)
    const line = new T.Ray(camera.position.clone(), camera.getWorldDirection(v()))
    assert(line.distanceToPoint(chest) < 0.002)
  }
}
still.aspect = 1.6
console.log('OK — enquadramento inicial e mira estável ao aproximar')

// 3. A planted boot must not slide while the player walks.
let worst = 0
for (const pace of [0.9, 1.75, 2.7])
  for (const heading of [0, Math.PI / 2, Math.PI]) {
    const at = v(0, 0, 5),
      dt = 1 / 120
    let step = 0,
      last = null
    const slips = []
    for (let i = 0; i < 240; i++) {
      at.x -= Math.sin(heading) * pace * dt
      at.z -= Math.cos(heading) * pace * dt
      step += m.cadence(pace) * dt
      m.pose({
        at,
        yaw: 0,
        look: { yaw: 0, pitch: 0 },
        target: at.clone().add(v(0, 1.5, -9)),
        aim: 1,
        pace,
        step,
        heading,
        recoil: 0,
        loading: 0,
        t: i * dt,
        blast: 0,
      })
      const now = m.boots()
      if (last)
        slips.push(Math.min(...now.map((p, k) => Math.hypot(p.x - last[k].x, p.z - last[k].z))) / dt)
      for (const p of now) assert(p.y > 0.1, 'bota atravessou o piso')
      last = now
    }
    slips.sort((a, b) => a - b)
    worst = Math.max(worst, slips[Math.floor(slips.length * 0.8)] / pace)
  }
console.log('Deslize da bota apoiada em relação ao passo', worst.toFixed(3))
assert(worst < 0.2)
console.log('OK — passos firmes para a frente, de lado e de costas')

// 4. The player walks around someone standing and over someone fallen.
const npc = m.targets[0].parts[3].g.position
const near = v(npc.x + 0.1, 1.64, npc.z + 0.1)
m.resolvePlayerCollision(near)
assert(Math.hypot(near.x - npc.x, near.z - npc.z) > 0.55)
console.log('OK — o jogador contorna os personagens')
