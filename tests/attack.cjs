const restart = require('./seed.cjs')
// The attack: where enemies walk and hide, when they shoot, the player's
// health and fall. Without a browser.
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const source = buildSync({
  stdin: {
    contents: `
  export * from './enemy.js'
  export * as nav from './nav.js'
  export {me,resetVitals,heal} from './vitals.js'
  export {pose,createPlayer,startFall,endFall,fold,heldWeapon,selectWeapon} from './player.js'
  export {initPhysics,resetPhysics,moveTo,targets,sim,updateActors,alertActors,stepPhysics,applyHit,hitTest,dropPlayer,dismissPlayer} from './physics.js'
  export {makeHangar} from './hangar.js'
  export {makeYard,entries} from './yard.js'
  export {updateFX,clearFX,setBlood,bleed} from './effects.js'
  export {v,T,hero} from './engine.js'
  export {gripSide} from './people.js'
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
const { v, T, me, nav, squad } = m
const DT = 1 / 120
const hangar = m.makeHangar()
m.initPhysics()
m.createPlayer()
m.resetPhysics(true, false)
const before = {
  bodies: m.sim.bodies.length,
  people: m.targets.length,
  joints: m.sim.constraints.length,
}
const yard = m.makeYard()
m.moveTo(yard, false)
m.setBlood(true)
restart()

const crew = () => m.targets.filter((a) => a.patrol?.kit)
const standing = () => crew().filter((a) => !a.fallen)
function step(physics = true) {
  m.heal(DT)
  m.updateActors(DT)
  m.stepSquad(DT)
  m.updateFX(DT, 9.81)
  if (physics && m.targets.some((a) => a.collapse || a.fallen || a.weapon.loose || a.dropped))
    m.stepPhysics(DT)
}

// 1. Every way in leads to the player, around whatever stands in between.
nav.survey()
const start = v(0, 1.64, 13.6)
for (const { name, path } of m.entries) {
  const [, , inside] = path
  assert(nav.free(inside.x, inside.z, 0.3), name + ': entrada bloqueada')
  const way = nav.route(inside, start)
  assert(way?.length, name + ': sem caminho até o jogador')
  let from = inside
  for (const to of way) {
    const n = Math.ceil(from.distanceTo(to) / 0.1)
    for (let i = 0; i <= n; i++) {
      const p = v().lerpVectors(from, to, i / n)
      // The player's own place may be tight. Everything before it isn't.
      if (p.distanceTo(start) > 1.2) assert(nav.free(p.x, p.z, 0.2), name + ': atravessa algo')
    }
    from = to
  }
}
console.log('OK — as seis entradas levam ao jogador sem atravessar nada')

// 2. A shelter hides who is behind it and has a place to shoot from.
let found = 0
for (const at of [start, v(-5, 1.64, 4), v(3, 1.64, 6)]) {
  let here = 0
  for (const s of nav.places()) {
    const c = nav.cover(s, at)
    if (!c || Math.hypot(c.x - at.x, c.z - at.z) < 4.6) continue
    here++
    assert(nav.free(c.x, c.z, 0.25), 'abrigo dentro de algo')
    assert(!nav.sight(v(at.x, 1.5, at.z), v(c.x, c.over ? 0.8 : 1.4, c.z)), 'abrigo à vista')
    assert(nav.sight(v(c.out.x, 1.45, c.out.z), v(at.x, 1.4, at.z)), 'abrigo sem linha de tiro')
  }
  assert(here > 7, 'poucos abrigos contra ' + at.toArray() + ': ' + here)
  found += here
}
console.log('OK — abrigos escondem e permitem atirar (' + found + ' conferidos)')

// 3. A minute of attack on someone who can't fall.
me.at.copy(start).setZ(10)
const hurt = me.hurt
let bullets = 0,
  first = null,
  most = 0
me.hurt = () => {
  bullets++
  first ??= squad.time
}
m.deploy(me, () => {})
for (let i = 0; i < 60 / DT; i++) {
  step()
  const up = standing()
  most = Math.max(most, up.length)
  if (i % 12) continue
  for (const a of up) {
    for (const { g } of a.parts) assert(Number.isFinite(g.position.x + g.quaternion.w))
    if (a.patrol.inside)
      assert(nav.free(a.origin.x, a.origin.z, 0.15), a.patrol.state + ' dentro de algo')
  }
}
assert(first > 5, 'atiraram cedo demais: ' + first)
// Each pellet of the shotgun counts.
assert(bullets > 15 && bullets < 280, 'acertos em um minuto: ' + bullets)
console.log(
  'OK — chegam, se abrigam e atiram;',
  bullets,
  'acertos em 1 min, o primeiro aos',
  first.toFixed(1),
  's',
)

// 4. Whoever falls is replaced, never more than four at a time.
const fallen = () => {
  const a = standing().find((a) => a.patrol.inside)
  if (!a) return
  const { g } = a.parts[0]
  const dir = g.position.clone().sub(me.at).normalize()
  m.applyHit({ obj: a.parts[0], point: g.position.clone(), normal: dir.clone().negate() }, dir, 1, 120)
  m.bleed(g.position.clone(), dir)
}
for (let i = 0; i < 100 / DT && squad.down < 9; i++) {
  if (i % 420 === 0) fallen()
  step()
  most = Math.max(most, standing().length)
}
assert(squad.down >= 9, 'só ' + squad.down + ' fora de combate')
for (let i = 0; i < 30 / DT; i++) {
  step()
  most = Math.max(most, standing().length)
}
assert.equal(most, m.rules.most, 'inimigos ao mesmo tempo')
assert(crew().length <= 6, 'corpos demais: ' + crew().length)
console.log('OK — novos inimigos chegam, no máximo', most, 'por vez')

// 5. A shot at the middle of the body wounds. It takes an arm, or a grave
// wound, to lose the weapon, and then there is a pistol to go on with.
const ARMS = [7, 8, 9, 13, 14, 15]
const ray = new T.Raycaster()
const wait = (seconds, done) => {
  for (let i = 0; i < seconds / DT; i++) {
    if (done()) return true
    step()
  }
  return false
}
const ready = (a) => a.patrol?.kit && a.patrol.inside && !a.fallen && !a.sway && !a.weapon.loose
// `off` moves the line of fire away from the middle of the bone.
const hitPart = (a, i, off = 0, damage = 12) => {
  const position = a.parts[i].g.position.clone()
  const dir = position.clone().sub(me.at).normalize()
  const along = v(0, 1, 0).applyQuaternion(a.parts[i].g.quaternion)
  position.addScaledVector(along.cross(dir).normalize(), off)
  m.applyHit({ obj: a.parts[i], point: position.clone(), normal: dir.clone().negate() }, dir, 1, damage)
}
let middle = 0,
  covered = 0
for (let t = 0; t < 60 && middle < 60; t += 0.25) {
  wait(0.25, () => false)
  for (const a of crew()) {
    if (!ready(a) || a.weapon.small) continue
    const [chest, belly] = [a.parts[1].g.position, a.parts[2].g.position]
    // From two metres in front of the chest, so nothing else is in between.
    const front = v(0, 0, 1).applyQuaternion(a.parts[1].g.quaternion).setY(0).normalize()
    const goal = chest.clone().lerp(belly, 0.4)
    ray.set(goal.clone().addScaledVector(front, 2), front.clone().negate())
    ray.far = 4
    const h = m.hitTest(ray)
    if (h?.obj?.target !== a) continue
    middle++
    ray.far = h.distance
    if (ray.intersectObjects([a.weapon.g, ...ARMS.map((i) => a.parts[i].g)], true).length) covered++
    assert(!ARMS.includes(h.obj.rigIndex), 'o tiro no meio parou no braço')
    if (middle > 6) continue
    const hp = (a.hp = 100)
    m.applyHit(h, ray.ray.direction.clone(), 1, 24)
    assert(a.hp < hp, 'o tiro no meio não tirou vida')
    assert(!a.weapon.loose, 'o tiro no meio derrubou a arma')
    a.hp = 100
  }
}
assert(middle >= 30 && covered >= 3, 'poucos tiros no meio: ' + middle + ', ' + covered)

assert(
  wait(30, () => crew().some((a) => ready(a) && !a.weapon.small)),
  'ninguém para desarmar',
)
const armed = crew().find((a) => ready(a) && !a.weapon.small)
const long = armed.weapon
armed.hp = 100
hitPart(armed, 8)
assert(long.loose && !armed.fallen, 'o tiro no braço não derrubou a arma')
assert(
  wait(9, () => armed.weapon.small),
  'não sacou a pistola',
)
// The right arm is the good one. The left hand draws and aims much slower.
let drawing = 0
wait(4, () => (drawing += Number(!armed.patrol.recovering)) && armed.patrol.draw === 1)
assert(drawing > 180, 'a mão ruim sacou rápido demais: ' + drawing)
assert(m.unsteady(armed) > 2, 'a mão ruim atira bem demais')
assert(armed.dropped === long && long.g.position.y < 0.4, 'a arma longa não ficou no chão')
assert(armed.weapon.g.visible)
// Held by the good arm, right in the palm.
const side = m.gripSide(armed)
assert.equal(side, 1, 'pistola na mão do braço ferido')
const palm = armed.parts[side < 0 ? 9 : 15].g.position
const grip = armed.weapon.g.localToWorld(armed.weapon.offset.clone().negate())
assert(grip.distanceTo(palm) < 0.03, 'pistola fora da mão: ' + grip.distanceTo(palm))
assert(
  wait(45, () => armed.patrol.mode === 'fire' && armed.patrol.kick > 0.5),
  'não atirou com a pistola',
)
wait(6, () => !armed.sway)
armed.hp = 100
hitPart(armed, 8)
assert(!armed.weapon.loose, 'soltou a pistola por um tiro no outro braço')
wait(6, () => !armed.sway)
armed.hp = 100
hitPart(armed, 14)
assert(armed.weapon.loose && !armed.fallen)
assert(
  wait(9, () => armed.patrol.mode === 'flee'),
  'sem nenhuma arma, deveria fugir',
)
// Out of the yard, the same person may come right back as someone new.
assert(
  wait(40, () => armed.weapon === long),
  'não foi embora',
)
assert(!long.loose && !armed.dropped && !armed.sidearm.loose && !armed.sidearm.g.parent)
// Hit again while the hand is still at the hip.
assert(wait(30, () => crew().some((a) => ready(a) && !a.weapon.small)))
const early = crew().find((a) => ready(a) && !a.weapon.small)
early.hp = 100
hitPart(early, 8)
assert(wait(9, () => early.weapon.small && early.patrol.draw > 0 && early.patrol.draw < 0.3))
assert(!early.weapon.g.visible, 'a pistola apareceu antes da hora')
early.hp = 100
hitPart(early, 14)
assert(early.weapon.loose && early.weapon.g.visible, 'pistola caída invisível')
// Through the left arm, the pistol stays in the good hand. Even a graze can
// cost someone their balance. Then it takes another one to check.
let lucky,
  tries = 0
do {
  assert(tries++ < 6)
  assert(wait(30, () => crew().some((a) => ready(a) && !a.weapon.small && a.hp === 100)))
  lucky = crew().find((a) => ready(a) && !a.weapon.small && a.hp === 100)
  // A graze hurts but doesn't open the hand.
  hitPart(lucky, 13, 0.064)
  assert(!lucky.weapon.loose && !lucky.weapon.small && lucky.hp < 100, 'raspão no braço desarmou')
  assert(m.unsteady(lucky) > 1.3 && m.unsteady(lucky) < 2)
  wait(6, () => !lucky.sway)
  if (lucky.fallen) continue
  lucky.hp = 100
  hitPart(lucky, 14)
  assert(lucky.weapon.loose, 'o tiro firme no braço esquerdo não desarmou')
  wait(9, () => lucky.weapon.small || lucky.fallen)
} while (lucky.fallen)
let quick = 0
wait(4, () => (quick += Number(!lucky.patrol.recovering)) && lucky.patrol.draw === 1)
assert(m.gripSide(lucky) === -1 && quick < 125, 'saque com a mão boa: ' + quick)
assert(m.unsteady(lucky) < 1.3)
console.log('OK — tiro no meio fere sem desarmar; no braço, a pistola entra em ação')
console.log('OK — com o braço bom ferido, saca devagar e erra mais; com o outro, quase nada muda')

// 6. Nobody keeps swaying for good against a crate. In this one the hips
// could not get back over the boots, and the recovery never ended.
const leaning = () => crew().find((a) => ready(a))
assert(wait(30, leaning))
const pinned = leaning()
const crate = yard.solids.find((q) => q.h > 1 && q.w < 4 && q.d < 4 && q.y - q.h / 2 < 0.5)
let longest = 0
for (const [sx, sz] of [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]) {
  // prettier-ignore
  const p = pinned.patrol
  pinned.hp = 100
  pinned.sway = null
  pinned.arm = pinned.leg = pinned.legLoad = 0
  p.path = []
  p.step = null
  p.yaw = 0
  pinned.rot.identity()
  pinned.inv.identity()
  pinned.origin.set(crate.x + sx * (crate.w / 2 + 0.2), 0, crate.z + sz * (crate.d / 2 + 0.2))
  for (const k of ['travel', 'begin', 'destination', 'stride']) pinned[k].set(0, 0, 0)
  for (const s of [-1, 1]) p.feet[s].set(pinned.origin.x + s * 0.2, 0, pinned.origin.z)
  m.updateActors(DT)
  hitPart(pinned, 8)
  const { sway } = pinned
  assert(sway && !pinned.fallen)
  // Calm, hips against the crate, and the boots a little under it.
  const turn = pinned.id === 2 ? -1 : 1
  sway.t = sway.hold * 0.7
  sway.step = sway.home = null
  Object.assign(sway.at, { x: 0, z: 0 })
  Object.assign(sway.speed, { x: 0, z: 0 })
  for (const s of [-1, 1])
    Object.assign(sway.feet[s], { x: s * 0.217 - sx * 0.1, y: 0, z: s * 0.064 * turn - sz * 0.1 })
  let time = 0
  while (pinned.sway === sway && !sway.done && !pinned.fallen && time < 8) {
    m.updateActors(DT)
    time += DT
  }
  longest = Math.max(longest, time)
}
assert(longest > 0.3 && longest < 4, 'recuperação sem fim: ' + longest)
console.log('OK — encostados em uma caixa também se recuperam, em até', longest.toFixed(1), 's')
me.hurt = hurt

// 7. What counts as a hit. Crouching lets the bullets pass over.
me.at.set(0, 1.64, 0)
const shot = (y, x = 0) => me.struck(v(x, y, -5), v(x, y, 5))?.part
me.top = 1.8
assert.deepEqual([shot(1.66), shot(1.2), shot(0.4)], ['head', 'body', 'leg'])
assert.equal(shot(1.2, 0.4), undefined)
me.top = 1.8 - 1.22 * 0.53
assert.equal(shot(1.3), undefined, 'agachado, o tiro passa por cima')
assert.equal(shot(1.05), 'head')
me.top = 1.8

// 8. Health comes back after a while without being hit.
let falls = 0
me.onFall = () => falls++
const bullet = { from: v(0, 1.4, -9), dir: v(0, 0, 1) }
m.resetVitals()
me.hurt(40, { point: v(0, 1.2, 0), part: 'body' }, bullet)
assert.equal(me.hp, 60)
for (let t = 0; t < 4; t += DT) m.heal(DT)
assert.equal(me.hp, 60, 'a vida voltou cedo demais')
for (let t = 0; t < 3; t += DT) m.heal(DT)
assert.equal(me.hp, 100)
me.hurt(200, { point: v(0, 1.2, 0), part: 'body' }, bullet)
me.hurt(200, { point: v(0, 1.2, 0), part: 'body' }, bullet)
assert.equal(falls, 1, 'só cai uma vez')
for (let t = 0; t < 9; t += DT) m.heal(DT)
assert.equal(me.hp, 0, 'quem caiu não se recupera')
console.log('OK — acertos por parte do corpo, vida que volta e uma queda só')

// 9. With the player down they stop shooting.
let after = 0
me.struck = () => {
  after++
  return null
}
for (let i = 0; i < 1 / DT; i++) step()
after = 0
for (let i = 0; i < 8 / DT; i++) step()
assert.equal(after, 0, 'continuaram atirando')
m.recall()
assert.equal(crew().length, 0)
assert.equal(squad.active, false)
console.log('OK — param de atirar quando o jogador cai')

// 10. The player's own fall, then back on foot in one piece.
const feet = { aim: 0, pace: 0, step: 0, heading: 0, recoil: 0, loading: 0, t: 0, blast: 0 }
const stand = () => {
  m.pose({ at: me.at, yaw: 0, look: { yaw: 0, pitch: 0 }, target: v(0, 1.35, -20), ...feet })
  m.hero.updateMatrixWorld()
}
// Only what is seen, vertex by vertex: loose boxes grow when they turn.
const extent = () => {
  const box = new T.Box3(),
    p = v()
  m.hero.traverseVisible((o) => {
    const at = o.geometry?.attributes.position
    if (at)
      for (let i = 0; i < at.count; i += 3)
        box.expandByPoint(p.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld))
  })
  assert(Number.isFinite(box.min.x + box.max.y), 'corpo sem posição')
  return box
}
me.at.set(0, 1.64, 11)
const whole = [0, 1, 2].map((id) => {
  m.selectWeapon(id)
  stand()
  return extent().getSize(v())
})
const ends = []
for (const [id, part, y, from] of [
  [0, 'head', 1.68, 0],
  [1, 'body', 1.25, 0],
  [2, 'leg', 0.5, 0],
  [1, 'head', 1.68, Math.PI],
  [2, 'body', 1.25, Math.PI / 2],
]) {
  m.selectWeapon(id)
  stand()
  const held = m.heldWeapon()
  const direction = v(Math.sin(from), 0, Math.cos(from))
  m.startFall()
  const body = m.dropPlayer({
    at: me.at,
    yaw: 0,
    duck: 0,
    pace: v(),
    held,
    hit: { part, point: v(me.at.x, y, me.at.z).addScaledVector(direction, -0.15) },
    direction,
  })
  for (let i = 0; i < 5 / DT; i++) {
    m.updateActors(DT)
    m.stepPhysics(DT)
    if (i % 12) continue
    m.fold(body, (i * DT) / 0.2)
    const size = extent().getSize(v())
    // Nobody is longer lying down than with the arms stretched overhead.
    assert(size.length() < 3.1, part + ': corpo separado ' + size.toArray())
  }
  const high = extent().max.y
  assert(high < 0.95, part + ' ' + id + ': ainda de pé, ' + high)
  ends.push(body.parts[1].g.position.clone().sub(v(me.at.x, 0, me.at.z)))
  m.dismissPlayer()
  m.endFall()
  stand()
  const now = extent().getSize(v())
  // The trunk used to stay where the last fall had left it.
  assert(now.distanceTo(whole[id]) < 0.02, part + ': corpo desmontado ' + now.toArray())
}
const apart = Math.max(...ends.map((a) => Math.max(...ends.map((b) => a.distanceTo(b)))))
assert(apart > 0.5, 'quedas iguais demais')
m.selectWeapon(0)
console.log('OK — a queda do jogador muda com o tiro e ele volta inteiro')

// 11. The armed people of the training warehouse still never shoot.
m.clearFX()
m.setBlood(false)
m.moveTo(hangar, true)
m.resetPhysics(true, true)
let aimed = 0
me.struck = () => {
  aimed++
  return null
}
me.at.set(0, 1.64, 5)
me.alive = true
for (let i = 0; i < 30 / DT; i++) {
  if (i % 600 === 0) m.alertActors(me.at)
  m.updateActors(DT)
  m.stepSquad(DT)
}
assert.equal(aimed, 0, 'os armados do treino atiraram')
assert(m.targets.every((a) => !a.patrol?.brain && !a.patrol?.kick))
m.resetPhysics(true, false)
assert.deepEqual(
  { bodies: m.sim.bodies.length, people: m.targets.length, joints: m.sim.constraints.length },
  before,
)
console.log('OK — no treino ninguém atira, e o galpão volta igual')
