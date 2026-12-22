const restart = require('./seed.cjs')
// The skin of the soldiers in the attack: whole, bent without tearing, and
// with the bullets finding the same body that is seen.
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const { outputFiles } = buildSync({
  stdin: {
    contents: `
  export * from './enemy.js'
  export {me} from './vitals.js'
  export {initPhysics,resetPhysics,moveTo,targets,squadOf,belongings,dismiss,updateActors,stepPhysics,applyHit,hitTest} from './physics.js'
  export {makeHangar} from './hangar.js'
  export {makeYard} from './yard.js'
  export {updateFX} from './effects.js'
  export {v,T,world} from './engine.js'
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
new Function('module', 'require', outputFiles[0].text)(mod, require)
const m = mod.exports
const { v, T, me } = m
const DT = 1 / 120
const hangar = m.makeHangar()
m.initPhysics()
m.resetPhysics(true, true)
const training = m.targets.slice()
const yard = m.makeYard()
m.moveTo(yard, false)
restart()
const squad = m.squadOf(6)

// 1. The three skins are whole and light, and every corner follows a bone.
for (const a of squad.slice(0, 3)) {
  const { index, attributes: at } = a.skin.geometry
  for (const k of ['position', 'normal', 'uv'])
    assert(at[k].array.every(Number.isFinite), k + ' inválido')
  assert(index.count / 3 < 13000 && at.position.count < 9000, 'soldado pesado demais')
  assert(Math.max(...index.array) < at.position.count)
  for (let i = 0; i < at.position.count; i++) {
    let sum = 0
    for (let k = 0; k < 4; k++) {
      const w = at.skinWeight.array[i * 4 + k]
      sum += w
      assert(!w || at.skinIndex.array[i * 4 + k] < 16, 'osso que não existe')
    }
    assert.equal(sum, 255, 'pesos que não somam um')
  }
  // Facing out: inside out it would be lit from the wrong side.
  let volume = 0
  const [p, q, r] = [v(), v(), v()]
  for (let i = 0; i < index.count; i += 3) {
    ;[p, q, r].forEach((x, k) => x.fromBufferAttribute(at.position, index.array[i + k]))
    volume += p.dot(q.cross(r)) / 6
  }
  assert(volume > 0.05 && volume < 0.15, 'volume do corpo: ' + volume)
}
assert.equal(new Set(squad.map((a) => a.skin.material)).size, 6, 'fardas repetidas')
assert.equal(new Set(squad.map((a) => a.skin.geometry)).size, 3, 'rostos repetidos')

// 2. The people of the training are the same as always.
for (const a of training) {
  assert(!a.skin, 'soldado no treino')
  assert(!squad.includes(a))
  assert(
    a.parts.every((o) => o.uniform.children.length),
    'roupa perdida',
  )
}
assert(squad.every((a) => !a.hat && a.skin && m.belongings(a).includes(a.skin)))
console.log('OK — três soldados inteiros, seis fardas e o treino sem mudanças')

// 3. While they run, hide, aim and fall: what is seen doesn't tear, and a
// bullet touches the skin where the eye sees it.
const ray = new T.Raycaster()
const seen = new T.Raycaster()
let shots = 0,
  lost = 0,
  wrong = 0,
  worst = 0
const near = [],
  deepest = [0]
function inspect(a, n) {
  m.world.updateMatrixWorld()
  a.skin.skeleton.update()
  const { index, attributes: at } = a.skin.geometry
  const p = [v(), v(), v()]
  // Long edges: a bone left behind stretches the skin across the scene.
  for (let i = 0; i < index.count; i += 3 * 7) {
    p.forEach((x, k) => a.skin.getVertexPosition(index.array[i + k], x))
    worst = Math.max(worst, p[0].distanceTo(p[1]), p[1].distanceTo(p[2]), p[2].distanceTo(p[0]))
  }
  for (let i = 0; i < n; i++) {
    const o = a.parts[Math.floor(Math.random() * 16)],
      aim = o.g.position.clone().add(v(...[0, 0, 0].map(() => (Math.random() - 0.5) * 0.16))),
      dir = v(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).normalize(),
      from = aim.clone().addScaledVector(dir, -2)
    seen.set(from, dir)
    seen.far = 4
    const into = seen.intersectObject(a.skin),
      eye = into[0]
    // The bullet meets this soldier only: nothing else may stand in the way.
    ray.set(from, dir)
    ray.far = 4
    const hit = ray.intersectObjects(
      a.parts.map((o) => o.g),
      true,
    )[0]
    if (!eye) continue
    shots++
    if (!hit) {
      // Brushing the outline is fine. Going through the flesh is not.
      seen.set(aim.clone().addScaledVector(dir, 2), dir.clone().negate())
      const out = seen.intersectObject(a.skin)
      const sum = (list) => list.reduce((all, h) => all + h.distance, 0)
      if (into.length === out.length) deepest.push(4 * into.length - sum(out) - sum(into))
      lost++
      continue
    }
    near.push(Math.abs(hit.distance - eye.distance))
    // Any bone that pulls on this triangle is right.
    const bones = ['a', 'b', 'c']
      .flatMap((c) => [0, 1, 2, 3].map((k) => eye.face[c] * 4 + k))
      .filter((k) => at.skinWeight.array[k] > 25)
    const owner = a.parts.findIndex((o) => o.g === hit.object.parent.parent)
    if (!bones.some((k) => at.skinIndex.array[k] === owner)) wrong++
  }
}
me.at.set(0, 1.64, 10)
me.hurt = () => {}
m.deploy(me, () => {})
const modes = new Set()
let falls = 0
for (let i = 0; i < 50 / DT; i++) {
  m.updateActors(DT)
  m.stepSquad(DT)
  m.updateFX(DT, 9.81)
  if (m.targets.some((a) => a.collapse || a.fallen || a.weapon.loose || a.dropped)) m.stepPhysics(DT)
  if (i % 60) continue
  for (const a of m.targets) {
    assert(a.skin?.parent, 'soldado sem corpo visível')
    if (a.patrol.brain && !a.fallen) modes.add(a.patrol.mode)
    inspect(a, 6)
  }
  const up = m.targets.filter((a) => !a.fallen && !a.collapse && a.patrol.inside)
  if (i % 720 === 0 && up.length > 1) {
    const k = [0, 1, 4, 5, 11][falls++ % 5],
      o = up[0].parts[k]
    m.applyHit(
      { obj: o, point: o.g.position.clone(), normal: v(0, 0, 1) },
      v(0.3, 0, -1).normalize(),
      1,
      90,
    )
  }
}
near.sort((a, b) => a - b)
const typical = near[Math.floor(near.length * 0.95)]
const deep = Math.max(...deepest)
console.log({
  deep,
  shots,
  lost,
  wrong,
  worst,
  typical,
  falls,
  modes: [...modes].join(),
})
assert(shots > 800 && falls > 4 && modes.size > 3, 'poucas situações conferidas')
assert(worst < 0.3, 'pele esticada: ' + worst)
assert(lost / shots < 0.005 && deep < 0.04, 'tiros atravessam o soldado: ' + [lost, deep])
assert(wrong / shots < 0.03, 'tiros na parte errada: ' + wrong)
assert(typical < 0.035, 'tiro longe da pele: ' + typical)

// 4. The helmet doesn't save anyone from a shot through the middle of the
// head, from any side. One that only brushes the helmet leaves them alive.
m.recall()
const outcome = (id, yaw, aside, rise) => {
  m.deploy(me, () => {})
  let a
  for (let i = 0; i < 60 / DT && !a; i++) {
    m.updateActors(DT)
    m.stepSquad(DT)
    const inside = m.targets.filter((a) => a.patrol.inside)
    a = inside.find((a) => a.id === id)
    // The others leave room for the one that is wanted.
    if (!a) inside.forEach(m.dismiss)
  }
  assert(a, 'soldado ' + id + ' não chegou')
  m.world.updateMatrixWorld()
  const head = a.parts[0],
    dir = v(Math.sin(yaw), 0, Math.cos(yaw)).applyQuaternion(head.g.quaternion).normalize(),
    side = v(Math.cos(yaw), 0, -Math.sin(yaw)).applyQuaternion(head.g.quaternion),
    up = v(0, 1, 0).applyQuaternion(head.g.quaternion)
  // From outside in, the first line that finds the helmet only brushes it.
  let touch = null
  for (; aside >= 0 && !touch; aside -= 0.004) {
    const from = head.g.position.clone().addScaledVector(dir, -1)
    ray.set(from.addScaledVector(side, aside).addScaledVector(up, rise), dir)
    ray.far = 2
    touch = ray.intersectObject(head.g, true)[0]
  }
  if (touch) m.applyHit({ obj: head, point: touch.point, normal: dir.clone().negate() }, dir, 1, 60)
  const { hp } = a
  m.recall()
  return touch ? hp : null
}
for (const id of [0, 1, 2]) {
  for (const yaw of [0, 1.57, 3.14, 4.71])
    assert.equal(outcome(id, yaw, 0, 0), 0, 'o capacete segurou o tiro: ' + [id, yaw])
  const grazed = outcome(id, 3.14, 0.2, 0.06)
  assert(grazed > 0, 'raspão no capacete matou: ' + grazed)
}
console.log('OK — um tiro no meio da cabeça derruba, o raspão no capacete não')

// 5. Nobody is left behind.
assert(squad.every((a) => !a.skin.parent && a.parts.every((o) => !o.g.parent)))
m.moveTo(hangar, true)
assert.deepEqual(m.targets, training)
console.log('OK — a pele dobra sem rasgar e o tiro encontra o que se vê')
