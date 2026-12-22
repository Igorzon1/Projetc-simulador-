const restart = require('./seed.cjs')
// What makes the fight light must not change the game: the same falls and the
// same hits as the plain and slow way of doing it. Without a browser.
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const source = buildSync({
  stdin: {
    contents: `
  export * from './enemy.js'
  export {me,resetVitals} from './vitals.js'
  export {initPhysics,resetPhysics,moveTo,targets,sim,updateActors,stepPhysics,applyHit,hitTest,limber} from './physics.js'
  export {makeHangar} from './hangar.js'
  export {makeYard} from './yard.js'
  export {clearFX} from './effects.js'
  export {here} from './place.js'
  export {Solver} from './solver.js'
  export {v,T,world} from './engine.js'
  export {GSSolver} from 'cannon-es'
`,
    resolveDir: require('node:path').resolve('src'),
  },
  platform: 'node',
  bundle: true,
  format: 'cjs',
  write: false,
  define: require('./assets.cjs'),
})
const code = new Function('module', 'require', source.outputFiles[0].text)
// A whole new warehouse, always the same.
function build() {
  const mod = {}
  restart()
  code(mod, require)
  mod.exports.makeHangar()
  mod.exports.initPhysics()
  return mod.exports
}
const DT = 1 / 120

// 1. Falls, number by number, with the solver of the library and with ours.
// Each one in its own world: a second fall in the same one starts from what
// the first left behind.
const quick = build(),
  plain = build()
assert(quick.sim.solver instanceof quick.Solver)
const library = new plain.GSSolver()
library.iterations = quick.sim.solver.iterations
library.tolerance = quick.sim.solver.tolerance
plain.sim.solver = library
const SHOTS = [
  [0, [0, 0, -1], 120],
  [1, [0.5, 0, -1], 60],
  [4, [-1, 0.1, 0.2], 60],
  [10, [0, 0, 1], 60],
  [2, [0.3, 0, -1], 100],
  [1, [-0.6, 0, 1], 100],
]
function fall(m, k) {
  restart()
  for (let i = 0; i < k * 131; i++) Math.random()
  m.resetPhysics(true, k % 2 === 1)
  const a = m.targets[k % 3],
    [part, way, damage] = SHOTS[k],
    direction = m.v(...way).normalize(),
    o = a.parts[part]
  for (let i = 0; i < 60; i++) m.updateActors(DT)
  const hit = { obj: o, point: o.g.position.clone(), normal: direction.clone().negate() }
  m.applyHit(hit, direction, 1, damage)
  let time = 0
  for (let i = 0; i < 420; i++) {
    m.updateActors(DT)
    const start = performance.now()
    m.stepPhysics(DT)
    time += performance.now() - start
  }
  const at = m.targets.flatMap((q) =>
    q.parts.flatMap(({ g }) => [...g.position.toArray(), ...g.quaternion.toArray()]),
  )
  return { at, time, fallen: a.fallen }
}
let slow = 0,
  fast = 0,
  fallen = 0
for (let k = 0; k < SHOTS.length; k++) {
  const a = fall(plain, k),
    b = fall(quick, k)
  assert(
    b.at.every((x, i) => x === a.at[i]),
    'a queda ' + k + ' mudou',
  )
  slow += a.time
  fast += b.time
  fallen += a.fallen
}
assert(fallen >= 4, 'poucas quedas para comparar: ' + fallen)
console.log(
  `OK — ${fallen} quedas iguais, número a número, em ${((fast / slow) * 100).toFixed(0)}% do tempo`,
)

// 2. A bullet only looks at what is close, and still finds everything that a
// search in the whole place finds.
const m = quick,
  { v, T, me } = m
const ray = new T.Raycaster()
let rays = 0,
  hits = 0
function everything(people) {
  const { movables, statics, barricades } = m.here,
    list = movables.map((o) => o.g)
  if (people) list.push(...m.targets.flatMap((a) => a.parts.map((o) => o.g)))
  list.push(...statics, ...barricades.filter((w) => w.g.visible).map((w) => w.g))
  if (people) {
    for (const { patrol, weapon, dropped } of m.targets) {
      if (patrol && weapon.g.visible) list.push(weapon.g)
      if (dropped) list.push(dropped.g)
    }
    for (const { hat } of m.targets) if (hat?.loose) list.push(hat.g)
  }
  m.world.updateMatrixWorld()
  const whole = new T.Raycaster(ray.ray.origin.clone(), ray.ray.direction.clone(), 0, ray.far)
  return whole.intersectObjects(list, true)
}
const spread = (n) => (Math.random() - 0.5) * n
const named = (list) => list.map((h) => [h.distance, h.object.id, h.faceIndex].join()).join(' ')
function volley(n) {
  for (let i = 0; i < n; i++) {
    const a = m.targets[i % m.targets.length],
      to = v(spread(14), 1.2 + spread(2.4), spread(16))
    if (a && i % 5)
      to.copy(a.parts[i % a.parts.length].g.position).add(v(spread(0.4), spread(0.4), spread(0.4)))
    const from = v(spread(12), 1.3 + spread(1.8), spread(14)),
      direction = to.clone().sub(from).normalize(),
      short = i % 4 > 0
    // Most of them are one step of a bullet, the rest go all the way.
    if (short) from.copy(to).addScaledVector(direction, -1.2 * Math.random())
    ray.set(from, direction)
    ray.far = short ? 1.2 : Infinity
    let seen = []
    ray.intersectObjects = function (...list) {
      return (seen = T.Raycaster.prototype.intersectObjects.apply(this, list))
    }
    const people = i % 7 > 0,
      hit = m.hitTest(ray, people)
    assert.equal(named(seen), named(everything(people)), 'um acerto se perdeu')
    rays++
    if (hit) hits++
  }
}
for (const [people, armed] of [
  [true, true],
  [false, false],
]) {
  restart()
  m.resetPhysics(people, armed)
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 90; i++) {
      m.updateActors(DT)
      m.stepPhysics(DT)
    }
    volley(120)
    const o = m.targets[k]?.parts[k]
    if (o)
      m.applyHit(
        { obj: o, point: o.g.position.clone(), normal: v(0, 0, 1) },
        v(0.2, 0, -1).normalize(),
        1,
        60,
      )
  }
}
m.moveTo(m.makeYard(), false)
const boxes = () => m.sim.bodies.map((b) => [...b.position.toArray(), ...b.quaternion.toArray()])
const asleep = boxes()
m.limber()
assert.deepEqual(boxes(), asleep, 'preparar o primeiro tiro moveu alguma coisa')
restart()
m.resetVitals()
me.at.set(0, 1.64, 14)
m.deploy(me, () => {})
m.squad.next = 0.1
for (let k = 0; k < 6; k++) {
  for (let i = 0; i < 260; i++) {
    me.hp = 100
    m.stepSquad(DT)
    m.updateActors(DT)
    m.stepPhysics(DT)
  }
  volley(120)
  const a = m.targets[0]
  if (a && k % 2) {
    const o = a.parts[k * 2]
    m.applyHit(
      { obj: o, point: o.g.position.clone(), normal: v(0, 0, 1) },
      v(0.2, 0, -1).normalize(),
      1,
      40,
    )
  }
}
assert(hits > rays * 0.4)
console.log(`OK — ${rays} balas acham o mesmo que a busca completa, ${hits} acertos`)
