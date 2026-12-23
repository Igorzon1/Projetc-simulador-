const restart = require('./seed.cjs')
// Use the real hangar, including the cardboard box behind the right NPC.
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const source = buildSync({
  stdin: {
    contents: `
  export * from './physics.js'
  export {makeHangar} from './hangar.js'
  export {v,T} from './engine.js'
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
  v,
  applyHit,
  updateActors,
  stepPhysics,
  weapons,
  actorState,
  sim,
} = mod.exports
makeHangar()
initPhysics()
restart()
function tick(n) {
  for (let j = 0; j < n; j++) {
    updateActors(1 / 120)
    stepPhysics(1 / 120)
  }
}
function hit(a, i, weapon = 0, x = 0, central = true) {
  const obj = a.parts[i],
    gun = weapons[weapon]
  const point = obj.g.position.clone().add(v(x, 0.015, 0.07).applyQuaternion(a.rot))
  return applyHit(
    { obj, point },
    point
      .clone()
      .sub(v(0, 1.64, 5))
      .normalize(),
    gun.force,
    gun.damage,
    gun,
    central,
  )
}
// The rest pose must not violate a twist stop. The old right shoulder
// references had a dot product of only ~0.22, below the minimum of 0.51.
for (const joint of sim.constraints) {
  if (!joint.twistEquation) continue
  joint.update()
  const { axisA, axisB, maxAngle } = joint.twistEquation
  assert(Math.abs(axisA.length() - 1) < 1e-6 && Math.abs(axisB.length() - 1) < 1e-6)
  assert(axisA.dot(axisB) > Math.cos(maxAngle))
}
for (const a of targets) {
  for (const side of [-1, 1]) {
    for (const i of [0, 1, 2, 3]) {
      resetPhysics(true)
      hit(a, i, 0, side * (i ? 0.05 : 0.095))
      for (let j = 0; j < 100; j++) updateActors(1 / 120)
      const hand = a.parts[side < 0 ? 9 : 15].g.position
      const at = a.parts[i].g.position
      assert(hand.distanceTo(at) < 0.212)
      if (i === 0) {
        assert(hand.y > a.parts[1].g.position.y + 0.13)
        assert(hand.distanceTo(a.parts[2].g.position) > 0.42)
      }
    }
    resetPhysics(true)
    hit(a, side < 0 ? 7 : 13)
    for (let j = 0; j < 96; j++) updateActors(1 / 120)
    // The character may have taken a step, so measure from the chest.
    assert((a.parts[side < 0 ? 15 : 9].center.x - a.parts[1].center.x) * side > 0.14)
  }
}
const a = targets[0]
resetPhysics(true)
hit(a, 2)
tick(90)
hit(a, 0, 0, -0.095)
tick(80)
assert(a.parts[9].g.position.distanceTo(a.parts[0].g.position) < 0.165)
console.log('OK — proteção de cabeça, tórax, abdômen, quadril e braços nos três NPCs e troca de região')
for (const side of [5, 11]) {
  resetPhysics(true)
  hit(a, side)
  tick(97)
  assert.equal(actorState(a), 'Mancando')
  assert.equal(a.hp, 71)
  assert(a.parts[side + 1].g.position.y > a.parts[17 - side].g.position.y + 0.01)
  const first = a.travel.length()
  tick(180)
  assert(!a.fallen && a.travel.length() > first + 0.25)
  assert.equal(a.leg, side === 5 ? -1 : 1)
  resetPhysics(true)
  hit(a, side, 1)
  tick(13)
  assert(!a.fallen)
  hit(a, side, 1)
  assert(a.fallen && a.hp === 62)
  resetPhysics(true)
  hit(a, side, 2, 0, false)
  assert(!a.fallen)
  hit(a, side, 2, 0, false)
  assert(a.fallen && a.hp === 80)
  resetPhysics(true)
  hit(a, side, 2)
  assert(a.fallen && a.hp === 90)
  tick(360)
  // By now they may already be turning over, sitting up or on one knee.
  assert(
    ['No chão', 'Virando', 'Se erguendo', 'Sentado', 'Ajoelhado', 'Se arrastando'].includes(
      actorState(a),
    ),
    actorState(a),
  )
  hit(a, 1)
  assert.equal(a.hp, 54)
  assert(a.fallen && !a.collapse)
  assert(a.parts[1].body.velocity.length() > 0)
}
console.log('OK — passos assimétricos, rajada, dispersão, queda com vida e impactos no chão')
const right = targets[2]
for (const i of [0, 1, 5, 11]) {
  resetPhysics(true)
  while (right.hp > 0) {
    hit(right, i)
    if (right.hp > 0) tick(38)
  }
  tick(600)
  const rest = right.parts.map((p) => p.g.position.clone())
  const orientations = right.parts.map((p) => p.g.quaternion.clone())
  let drift = 0,
    spin = 0
  for (let j = 0; j < 240; j++) {
    tick(1)
    right.parts.forEach((p, k) => {
      drift = Math.max(drift, p.g.position.distanceTo(rest[k]))
      spin = Math.max(spin, p.g.quaternion.angleTo(orientations[k]))
    })
  }
  assert(drift < 0.001 && spin < 0.01, 'movimento residual ' + i + ' ' + drift + ' ' + spin)
  console.log(
    'NPC direito',
    i,
    'deslocamento máximo do 5º ao 7º segundo em mm',
    (drift * 1000).toFixed(2),
  )
}

// Check the first 150 ms in actor space, including the reversed stance on
// the right of the hangar. A stationary supporting foot is the reference.
for (const subject of targets) {
  for (const foot of [6, 12]) {
    for (const human of [false, true]) {
      resetPhysics(human)
      const at = (i) =>
        subject.parts[i].g.position.clone().sub(subject.origin).applyQuaternion(subject.inv)
      const ankle = at(foot),
        support = at(18 - foot),
        chest = at(1)
      hit(subject, foot)
      tick(18)
      const back = ankle.z - at(foot).z
      assert(back > 0.074 && back < 0.34, 'recuo do pé ' + subject.id + ' ' + foot + ' ' + back)
      assert(Math.abs(at(18 - foot).z - support.z) < 0.035)
      assert(at(1).z > chest.z - 0.03)
      if (!human) {
        tick(120)
        assert(at(1).z > chest.z + 0.12, 'inclinação do manequim ' + subject.id + ' ' + foot)
        assert(!subject.ground)
      } else assert(!subject.fallen && subject.foot && subject.hp === 71)
    }
  }
}
console.log('OK — recuo dos dois pés antes da queda nos dois modos')

// Capture the motion on the ground for more than one full breathing
// and bracing cycle. The hip stays put until they turn over or sit up, and the
// live colliders track the pose.
for (const actor of targets) {
  for (const foot of [6, 12]) {
    resetPhysics(true)
    hit(actor, foot, 2)
    assert(actor.hp > 0 && actor.collapse)
    for (let n = 0; !actor.ground && n < 480; n++) tick(1)
    assert(actor.ground, 'postura no chão ' + actor.id + ' ' + foot)
    const ground = actor.ground
    const hand = ground.free + 2
    const measures = [0, 1, hand, foot]
    const maxima = measures.map(() => 0)
    const f = actor.parts
    for (let n = 0; n < 830; n++) {
      const before = f[0].g.position.clone()
      updateActors(1 / 120)
      assert(before.distanceTo(f[0].g.position) < 0.018)
      if (!ground.key) assert(f[3].g.position.distanceTo(ground.bones[3].pos) < 1e-6)
      if (n > 300) {
        measures.forEach(
          (i, k) => (maxima[k] = Math.max(maxima[k], f[i].g.position.distanceTo(ground.bones[i].pos))),
        )
      }
      for (const { body, g } of f) {
        assert(g.position.y > 0.01 && g.position.distanceTo(body.position) < 1e-6)
        assert(1 - Math.abs(g.quaternion.dot(g.quaternion.clone().copy(body.quaternion))) < 1e-6)
      }
    }
    assert(
      maxima[0] > 0.08 && maxima[1] > 0.03 && maxima[2] > 0.05 && maxima[3] > 0.015,
      'movimento ' + maxima,
    )
    assert.equal(actor.hp, 90)
    hit(actor, 1)
    assert(!actor.ground && actor.fallen && actor.hp === 54)
    for (let n = 0; n < 530 && !actor.ground; n++) tick(1)
    assert(actor.ground)
    tick(72)
    hit(actor, 0)
    assert(!actor.ground && !actor.hp && actor.fallen)
    tick(535)
    const poses = f.map((part) => part.g.position.clone())
    tick(100)
    assert(!actor.ground)
    assert(f.every((part, index) => part.g.position.distanceTo(poses[index]) < 0.003))
  }
}
resetPhysics(true)
assert(targets.every((actor) => !actor.ground && !actor.heel && !actor.foot))
console.log('OK — gesto no chão, colisores, novo impacto, repouso após perder a vida e reinício')

// Repeat identical shots across resets. Compare both torso paths and
// arm positions, not just the internal strategy identifier.
const { T, hitTest, alertActors } = mod.exports
// Start a new session once. Keep its history through all T resets.
delete a.bags
for (const [human, part] of [
  [false, 6],
  [true, 6],
  [true, 1],
]) {
  const seen = new Set()
  const poses = []
  for (let round = 0; round < 4; round++) {
    resetPhysics(human)
    if (part === 1) {
      hit(a, 1)
      tick(80)
      hit(a, 1)
      tick(80)
    }
    hit(a, part, human && part === 6 ? 2 : 0)
    assert(a.fallen)
    assert.equal(a.hp, !human ? 100 : part === 6 ? 90 : 0)
    assert(!seen.has(a.reaction.index))
    seen.add(a.reaction.index)
    tick(54)
    poses.push([0, 1, 9, 15].map((j) => a.parts[j].g.position.clone()))
    tick(part === 1 ? 340 : 224)
    // Down for good, or in control on one knee.
    assert(a.parts[1].g.position.y < 0.61 || (part === 6 && a.ground?.posture === 'kneel'))
    assert(a.parts.every((o) => Number.isFinite(o.g.position.x)))
  }
  const deviation = Math.max(
    ...poses.flatMap((p) => poses.map((q) => Math.max(...p.map((v, i) => v.distanceTo(q[i]))))),
  )
  assert(deviation > 0.2)
  console.log(
    'Quatro respostas distintas',
    human ? 'NPC' : 'Manequim',
    a.parts[part].name,
    'maior diferença em cm',
    Math.round(deviation * 100),
  )
}

resetPhysics(true)
const count = sim.bodies.length
resetPhysics(true, true)
assert.equal(sim.bodies.length, count + 3)
const begin = targets.map((t) => t.origin.clone())
const visited = targets.map(() => new Set())
const floor = v(0, 1.64, 5)
const sight = (point) => hitTest(new T.Raycaster(floor, point.clone().sub(floor).normalize()))
function walk(n) {
  for (let i = 0; i < n; i++) {
    updateActors(1 / 120)
    for (const actor of targets) {
      const { weapon, parts, id } = actor
      visited[id].add(actorState(actor))
      assert(parts.every((b) => Number.isFinite(b.g.position.z)))
      const hand = weapon.g.localToWorld(weapon.offset.clone().negate())
      const second = weapon.g.localToWorld(v(0, 0.048, -0.291).sub(weapon.offset))
      assert(hand.distanceTo(parts[9].g.position) < 0.001)
      assert(second.distanceTo(parts[15].g.position) < 0.035)
      assert(actor.hp === 100)
    }
  }
}
walk(180)
assert(targets.some((t) => t.origin.distanceTo(begin[t.id]) > 0.43))
alertActors(floor)
walk(269)
for (const actor of targets) {
  assert(visited[actor.id].has('Buscando abrigo'))
  assert(visited[actor.id].has('Em cobertura'))
  const barrier = sight(actor.parts[1].g.position)
  assert(barrier.obj?.fixed)
  assert(!applyHit(barrier, v(0, 0, -1), 1, 36))
  assert(actor.hp === 100)
}
walk(670)
for (const actor of targets) {
  assert(visited[actor.id].has('Espiando'))
  assert(visited[actor.id].has('Vigiando'))
  assert(!actor.patrol.danger)
}
console.log('OK — passos, mãos na arma, proteção física, vigilância e retomada da patrulha')
resetPhysics(true, true)
const gun = a.weapon
const barrel = gun.g.localToWorld(v(0, 0.086, -0.194).sub(gun.offset))
const direct = sight(barrel)
assert.equal(direct.obj?.carrier?.id, 0)
alertActors()
applyHit(direct, barrel.clone().sub(floor).normalize(), 1, 36)
assert.equal(a.hp, 100)
assert(gun.loose)
assert.equal(actorState(a), 'Desarmado')
tick(260)
assert(gun.g.position.y < 0.24)
resetPhysics(true, true)
hit(a, 8)
assert(a.weapon.loose && a.hp === 77)
resetPhysics(true, true)
walk(80)
alertActors()
hit(a, 12, 2)
assert(a.fallen && a.weapon.loose)
tick(495)
assert(a.ground && a.hp === 90)
resetPhysics(true)
assert.equal(sim.bodies.length, count)
assert(
  targets.every(
    (t) => !t.patrol && !t.weapon.loose && !t.weapon.g.parent && t.origin.distanceTo(t.spawn) < 0.001,
  ),
)
console.log('OK — desarmamento sem dano, perda de arma com ferimento, queda em movimento e reinício')

for (const foot of [6, 12]) {
  resetPhysics(true, true)
  walk(118)
  alertActors(floor)
  hit(a, foot)
  let limping = false,
    sheltered = false
  for (let frame = 0; frame < 960; frame++) {
    updateActors(1 / 120)
    if (actorState(a) === 'Mancando') limping = true
    if (actorState(a) === 'Em cobertura') sheltered = true
    if (a.patrol.duck > 0.6 && !a.patrol.recovering) {
      for (const i of [6, 12]) assert(a.parts[i].g.position.y >= 0.062)
    }
  }
  assert(limping && sheltered && a.hp === 71 && !a.fallen)
}
console.log('OK — dois pés, mancar e agachar sem atravessar o piso')
