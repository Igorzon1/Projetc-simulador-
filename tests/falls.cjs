// The spot that was hit decides the fall. Check tendencies over several
// rounds instead of one fixed pose, since no two rounds should look alike.
// The sections are independent, so each one runs in a process of its own.
const part = process.argv[2]
if (!part) {
  const { spawn } = require('node:child_process')
  for (const name of ['head', 'side', 'graze', 'lateral', 'chest', 'left', 'right', 'burst'])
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
    contents: `
  export * from './physics.js'
  export {makeHangar} from './hangar.js'
  export {T, v} from './engine.js'
  export {read} from './stagger.js'
  export {weapons} from './arsenal.js'
  export {actorState} from './people.js'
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
const {
  targets,
  initPhysics,
  resetPhysics,
  makeHangar,
  T,
  v,
  read,
  hitTest,
  alertActors,
  applyHit,
  updateActors,
  stepPhysics,
  weapons,
  actorState,
} = mod.exports
makeHangar()
initPhysics()
restart()
const DT = 1 / 120,
  ROUNDS = 9,
  FRONT = [0, 0, -1],
  BACK = [0, 0, 1]
function tick(n = 1) {
  for (let i = 0; i < n; i++) {
    updateActors(DT)
    stepPhysics(DT)
  }
}
// x and y are measured on the segment, across the line of fire. Directions
// are given as the character sees them.
function shoot(a, i, x, y, way = FRONT, weapon = 0) {
  const o = a.parts[i],
    gun = weapons[weapon],
    direction = v(...way).normalize()
  const across = v(0, 1, 0).cross(direction).normalize().negate()
  const point = across
    .multiplyScalar(x)
    .add(v(0, y, 0))
    .addScaledVector(direction, -0.09)
    .applyQuaternion(a.rot)
    .add(o.g.position)
  return applyHit({ obj: o, point }, direction.applyQuaternion(a.rot), gun.force, gun.damage, gun, true)
}
function play(i, x, y, way = FRONT, weapon = 0, hp = 100, rounds = ROUNDS) {
  const all = []
  for (let round = 0; round < rounds; round++) {
    resetPhysics(true)
    const a = targets[round % 3]
    tick(12 + round * 9)
    a.hp = hp
    const start = a.parts[3].g.position.clone()
    shoot(a, i, x, y, way, weapon)
    const run = { hp: a.hp, state: actorState(a), steps: 0, up: 0, ground: 0, jump: 0, slide: 0 }
    let before = a.parts.map((p) => p.g.position.clone())
    const initial = before
    const axis = v(...way)
      .normalize()
      .applyQuaternion(a.rot)
    for (let n = 1; n < 480; n++) {
      const planted =
        a.sway && [6, 12].filter((k) => a.sway.feet[k < 9 ? -1 : 1].y === 0 && !a.sway.step)
      tick()
      const now = a.parts.map((p) => p.g.position.clone())
      now.forEach((p, k) => (run.jump = Math.max(run.jump, p.distanceTo(before[k]))))
      // Boots don't skate. Only a lifted one may travel.
      if (planted && a.sway && !a.sway.step && n > 14)
        for (const k of planted) run.slide = Math.max(run.slide, now[k].distanceTo(before[k]))
      before = now
      if (a.sway) run.steps = a.sway.taken + Number(!!a.sway.step)
      if (n === 12) {
        // At 100 ms measure recoil apart from a step or a vertical drop.
        const along = (k) => now[k].clone().sub(initial[k]).dot(axis)
        run.recoil = along(1) - along(3)
        run.head = along(0)
        run.opening = now[9].distanceTo(now[15]) - initial[9].distanceTo(initial[15])
      }
      if (n === 26) {
        const facing = v(0, 0, 1).applyQuaternion(a.parts[1].orientation || a.parts[1].g.quaternion)
        run.turn = Math.atan2(facing.x, facing.z)
      }
      if (!run.up && a.fallen && !a.collapse) run.up = n * DT
      if (now[1].y < 0.45) {
        run.ground = n * DT
        tick(50)
        break
      }
    }
    const chest = a.parts[1]
    run.standing = !a.fallen
    run.at = chest.g.position.clone().sub(start).applyQuaternion(a.bindInv)
    run.face = v(0, 0, 1)
      .applyQuaternion(a.bindRot)
      .applyQuaternion(chest.restQuaternion.clone().invert())
      .applyQuaternion(chest.g.quaternion).y
    assert(run.jump < 0.13, 'salto ' + run.jump)
    assert(run.slide < 0.004, 'bota apoiada deslizou ' + run.slide)
    assert(a.parts.every((p) => Number.isFinite(p.g.position.y) && p.g.position.y > -0.02))
    all.push(run)
  }
  return all
}
const count = (runs, test) => runs.filter(test).length
const middle = (runs, key) => runs.map((r) => r[key]).sort((p, q) => p - q)[runs.length >> 1]
const most = Math.ceil(ROUNDS * 0.66),
  spread = (runs, key) => Math.max(...runs.map((r) => r[key])) - Math.min(...runs.map((r) => r[key]))

function flank(side) {
  const shoulder = play(1, side * 0.13, 0.06, FRONT, 0, 30)
  assert(count(shoulder, (r) => r.turn * side > 0) >= most, 'giro do ombro')
  const hip = play(3, side * 0.08, 0, FRONT, 0, 30)
  assert(count(hip, (r) => r.at.x * side > 0) >= most, 'quadril deve ceder para o lado')
  const thigh = play(side < 0 ? 4 : 10, 0, 0, FRONT, 2)
  assert(thigh.every((r) => r.hp === 90))
  assert(count(thigh, (r) => r.at.x * side > 0) >= most, 'coxa deve ceder para o lado')
  console.log('OK — ombro gira, quadril e coxa cedem para o lado', side < 0 ? 'esquerdo' : 'direito')
}
const forehead = () => play(0, 0, 0.07)
const sections = {
  head() {
    const front = forehead()
    assert(middle(front, 'head') > 0.1, 'a cabeça deve acompanhar o acerto antes da queda')
    assert(front.every((r) => r.hp === 0 && r.steps === 0 && r.up < 0.2))
    assert(count(front, (r) => r.at.z < -0.25 && r.face > 0) >= most, 'testa deve cair para trás')
    const nape = play(0, 0, 0, BACK)
    assert(nape.every((r) => r.hp === 0 && r.steps === 0 && r.up < 0.2))
    assert(count(nape, (r) => r.at.z > 0.25 && r.face < 0) >= most, 'nuca deve cair para a frente')
    console.log('OK — testa cai para trás e nuca para a frente, na hora')
  },
  side() {
    for (const side of [-1, 1]) {
      const edge = play(0, side * 0.065, 0)
      assert(edge.every((r) => r.hp === 0))
      assert(count(edge, (r) => r.steps > 0) >= most, 'lado da cabeça deve cambalear')
      assert(count(edge, (r) => r.at.x * side > 0) >= most, 'cambaleio para o lado atingido')
      assert(spread(edge, 'up') > 0.35, 'tempo em pé deve variar')
    }
    console.log('OK — lado da cabeça cambaleia para o lado atingido, com tempo variável')
  },
  graze() {
    for (const side of [-1, 1]) {
      const temple = play(0, 0, 0.02, [side, 0, 0])
      assert(temple.every((r) => !r.hp && !r.steps && r.up > 0 && r.up < 0.25))
      assert(middle(temple, 'ground') > 0 && middle(temple, 'ground') < 1.2)
      assert(count(temple, (r) => r.at.x * side > 0) >= most, 'têmpora deve ir com o tiro')
    }
    const graze = play(0, 0.095, 0.02)
    assert(graze.every((r) => r.hp === 41 && r.state === 'Atordoado'))
    assert(count(graze, (r) => r.standing) >= ROUNDS / 2, 'raspão deve deixar a maioria em pé')
    assert(new Set(graze.map((r) => r.steps)).size > 2, 'raspão com passos sempre iguais')
    console.log('OK — têmpora acompanha o tiro e raspão só atordoa')
  },
  lateral() {
    const gun = weapons[0]
    for (const a of targets)
      for (const side of [-1, 1]) {
        // Two broad paths 5 mm apart used to give opposite results. The
        // other paths only clip the nose or the back of the head.
        for (const [y, z, hp] of [
          [-0.08, 0.05, 0],
          [-0.08, 0.055, 0],
          [0, 0.1, 41],
          [0, -0.105, 41],
        ]) {
          resetPhysics(true)
          tick(12)
          const head = a.parts[0]
          const dir = v(side, 0, 0).applyQuaternion(head.g.quaternion)
          const from = v(-side, y, z).applyQuaternion(head.g.quaternion).add(head.g.position)
          const hit = hitTest(new T.Raycaster(from, dir, 0, 1.4))
          assert(hit?.obj === head, 'trajetória deve realmente tocar a malha da cabeça')
          applyHit(hit, dir, gun.force, gun.damage, gun, true)
          assert.equal(a.hp, hp, 'contato lateral em ' + z)
        }
        resetPhysics(true)
        tick(12)
        const head = a.parts[0]
        for (const axis of [v(0, side, 0), v(0, 0, side), v(side, 0, 0)]) {
          const dir = axis.applyQuaternion(head.g.quaternion)
          assert(read(head, { point: head.g.position }, dir).span > 0.13, 'fenda no volume da cabeça')
        }
        a.hp = 30
        shoot(a, 1, 0.105, 0, [side, 0, 0])
        assert(a.sway.drift.x * side > 0, 'o primeiro impulso no tórax deve acompanhar o disparo')

        resetPhysics(true, true)
        tick(47)
        const pos = a.parts[0].g.position.clone()
        const dir = v(side, 0, 0).applyQuaternion(a.rot)
        const origin = pos.clone().sub(dir)
        alertActors(origin)
        tick()
        assert(pos.distanceTo(a.parts[0].g.position) < 0.025, 'salto antes da reação ao alerta')
        const first = hitTest(new T.Raycaster(origin, dir, 0, 1.4))
        assert(first?.obj === a.parts[0], 'primeiro disparo no armado perdeu o alvo')
      }
    console.log('OK — contato lateral, raspões finos, direção do tórax e primeiro alerta dos armados')
  },
  chest() {
    const chest = play(1, 0.01, 0.02, FRONT, 0, 30, 18)
    assert(middle(chest, 'recoil') > 0.032, 'o tórax deve recuar antes do quadril')
    assert(middle(chest, 'opening') > 0.12, 'os braços devem se afastar durante o recuo')
    assert(middle(chest, 'up') > middle(forehead(), 'up') + 0.4, 'peito deve perder a força aos poucos')
    assert(
      chest.some((r) => r.at.z > 0.1) && chest.some((r) => r.at.z < -0.1),
      'peito só cai para um lado',
    )
    const belly = play(2, 0.01, 0, FRONT, 0, 30)
    assert(count(belly, (r) => r.at.z > 0.25) >= most, 'barriga deve dobrar para a frente')
    console.log('OK — peito perde a força aos poucos e barriga dobra para a frente')
  },
  left: () => flank(-1),
  right: () => flank(1),
  burst() {
    // More rounds shake a staggering character without starting over. One through
    // the head ends it.
    for (let round = 0; round < 6; round++) {
      resetPhysics(true)
      const a = targets[round % 3]
      a.hp = 30
      a.temper.grit = 0.8
      shoot(a, 1, 0.01, 0.02)
      assert(a.sway?.lethal && a.fallen && actorState(a) === 'Cambaleando')
      tick(24)
      const { sway } = a,
        speed = sway.speed.z,
        spent = sway.spent
      shoot(a, 1, 0.12, 0.05)
      assert(a.sway === sway && a.collapse && sway.speed.z < speed && sway.spent > spent)
      tick(8)
      assert(a.sway === sway, 'segundo tiro cortou a reação')
      shoot(a, 0, 0, 0)
      tick(2)
      assert(!a.sway && !a.collapse, 'tiro central na cabeça deve encerrar o cambaleio')
      tick(560)
      assert(!a.tension && a.muscles.every((m) => m.motors.every((motor) => !motor.enabled)))
      assert(a.parts[1].g.position.y < 0.5)
    }
    resetPhysics(true)
    assert(targets.every((a) => !a.sway && !a.tension && !a.collapse && a.hp === 100))
    console.log('OK — tiros seguidos somam, músculos soltam por completo e o reinício limpa tudo')
  },
}
sections[part]()
