// What a wounded person does on the floor: the leg gives way where it was hit,
// the hand finds the wound, and they turn over, prop up, sit or kneel.
// The sections are independent, so each one runs in a process of its own.
const part = process.argv[2]
if (!part) {
  const { spawn } = require('node:child_process')
  for (const name of ['give', 'postures', 'strength', 'again', 'room'])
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
    contents: `export {initPhysics,resetPhysics,targets,sim,updateActors,stepPhysics,applyHit} from './physics.js'
  export {makeHangar} from './hangar.js'
  export {here} from './place.js'
  export {v} from './engine.js'
  export {actorState} from './people.js'
  export {woundAt} from './downed.js'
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
const { targets, resetPhysics, v, weapons, sim } = m
m.makeHangar()
m.initPhysics()
restart()
const DT = 1 / 120,
  AHEAD = [0, 0, -1],
  BEHIND = [0, 0, 1]
function tick(n = 1, each) {
  for (let i = 0; i < n; i++) {
    m.updateActors(DT)
    m.stepPhysics(DT)
    each?.()
  }
}
// Bone on the +1 side, height on it and how the game should call that place.
const PLACES = {
  foot: [12, -0.02],
  ankle: [11, -0.17],
  shin: [11, -0.02],
  knee: [11, 0.17],
  thigh: [10, 0.02],
}
function hit(a, i, y = 0, way = AHEAD, damage = 24, central = true) {
  const o = a.parts[i],
    d = v(...way).applyQuaternion(a.rot)
  const point = v(0, y, 0).applyQuaternion(o.g.quaternion).add(o.g.position).addScaledVector(d, -0.07)
  return m.applyHit({ obj: o, point }, d, 1, damage, weapons[central ? 1 : 2], central)
}
function drop(id, place, side = 1, way = AHEAD, hp = 0) {
  resetPhysics(true)
  const a = targets[id]
  tick(12 + 7 * id)
  const [bone, y] = PLACES[place]
  for (let n = 0; n < 6 && !a.fallen; n++) {
    hit(a, side < 0 ? bone - 6 : bone, y, way)
    if (!n) assert.equal(a.sore.spot, place)
    if (!a.fallen) tick(40)
  }
  assert(a.fallen && a.hp > 0, place)
  if (hp) a.hp = hp
  return a
}
const turnOf = (a, i) =>
  a.parts[i].g.quaternion
    .clone()
    .multiply(a.parts[i].restQuaternion.clone().invert())
    .multiply(a.bindRot)
const most = (list, test, share, why) =>
  assert(list.filter(test).length >= list.length * share, why + ' ' + JSON.stringify(list))

const sections = {
  // The place of the shot decides which way they go.
  give() {
    const falls = (place, way) => {
      const all = []
      for (let round = 0; round < 12; round++) {
        const side = round % 2 ? -1 : 1
        const a = drop(round % 3, place, side, way)
        const from = a.parts[3].g.position.clone()
        for (let n = 0; n < 420 && !a.ground; n++) tick()
        const d = a.parts[1].g.position.clone().sub(from).applyQuaternion(a.inv)
        all.push({ side: +(d.x * side).toFixed(2), ahead: +d.z.toFixed(2) })
      }
      return all
    }
    most(falls('foot'), (r) => r.ahead < 0, 0.5, 'tiro no pé senta para trás ou ajoelha')
    most(falls('ankle'), (r) => r.side > 0, 0.66, 'tornozelo cede para o lado ferido')
    most(falls('shin'), (r) => r.ahead > -0.1, 0.6, 'canela leva para a frente')
    most(falls('thigh'), (r) => r.ahead < 0, 0.5, 'coxa senta para trás')
    for (const place of ['shin', 'knee', 'thigh'])
      most(falls(place, BEHIND), (r) => r.ahead > 0.15, 0.75, 'por trás dobra para a frente')
    console.log('OK — pé, tornozelo, canela, joelho e coxa derrubam cada um do seu jeito')
  },
  // Every wound leads to the postures it allows, more than one of them.
  postures() {
    const allowed = {
      foot: ['kneel', 'sit'],
      ankle: ['kneel', 'sit'],
      shin: ['sit', 'side'],
      knee: ['sit', 'side'],
      // On one knee only for a moment.
      thigh: ['side', 'sit', 'kneel'],
    }
    const seen = new Set(),
      short = []
    for (const place in PLACES) {
      const own = new Set()
      for (let round = 0; round < 12; round++) {
        const side = round % 2 ? -1 : 1
        const a = drop(round % 3, place, side)
        const hp = a.hp
        let far = 9
        const last = a.parts.map((p) => p.g.position.clone())
        tick(120 * 9, () => {
          const g = a.ground
          a.parts.forEach((p, i) => {
            const d = p.g.position.distanceTo(last[i])
            last[i].copy(p.g.position)
            if (!g?.key) return
            assert(d < (i ? 0.085 : 0.02), 'salto ' + place + ' ' + i + ' ' + d)
            assert(p.g.position.y > 0.005, 'abaixo do piso ' + place + ' ' + i)
            assert(p.g.position.distanceTo(p.body.position) < 1e-6)
          })
          if (!g?.key || g.moving) return
          // Those on one knee can
          // only reach the ones above it.
          if (g.posture === 'kneel' && (place === 'foot' || place === 'ankle')) far = 0
          const turn = a.parts.map((_, i) => turnOf(a, i)),
            pos = a.parts.map((p) => p.g.position)
          // On the near side of the limb, on the hand's own side of it, or
          // right where the bullet went in.
          const entry = a.sore.at.clone().applyQuaternion(a.parts[a.sore.i].g.quaternion)
          entry.add(pos[a.sore.i])
          for (const n of [9, 15])
            for (const spot of [entry, ...[n - 2, n].map((i) => m.woundAt(a, pos, turn, pos[i]))])
              far = Math.min(far, pos[n].distanceTo(spot))
        })
        assert.equal(a.hp, hp, 'no Treino ninguém perde vida sozinho')
        const g = a.ground
        assert(g, 'sem apoio no chão ' + place)
        if (!g.key) continue
        own.add(g.posture)
        seen.add(g.posture)
        const chosen = g.key.spot === place ? allowed[place] : null
        if (chosen) assert([...chosen, 'side'].includes(g.posture), place + ' ' + g.posture)
        // On one side a foot is a little too far away.
        const reach = allowed[place].includes(g.posture) ? 0.13 : 0.2
        // Rarely the arm stays under the body, where it may not pass through.
        assert(far < 0.3, 'a mão ficou longe do ferimento: ' + place + ' ' + g.posture + ' ' + far)
        if (far >= reach) short.push(place + ' ' + g.posture + ' ' + far.toFixed(2))
      }
      assert(own.size > 0, place)
    }
    assert(short.length < 2, 'a mão não chegou ao ferimento: ' + short.join())
    assert(seen.size >= 3, [...seen].join())
    console.log('OK — viram, sentam, ajoelham ou se apoiam, com a mão no lugar do ferimento')
  },
  // Weak people stay down. Without life, nobody moves.
  strength() {
    let low = 0
    for (let round = 0; round < 9; round++) {
      const a = drop(round % 3, 'shin', round % 2 ? 1 : -1, AHEAD, 14)
      a.temper.grit = 0.2
      tick(120 * 8)
      assert.equal(a.hp, 14)
      low += Number(a.parts[1].g.position.y < 0.45)
      hit(a, 1, 0, AHEAD, 90)
      assert(!a.hp && !a.ground)
      tick(600)
      const rest = a.parts.map((p) => p.g.position.clone())
      tick(120)
      a.parts.forEach((p, i) => assert(p.g.position.distanceTo(rest[i]) < 0.003, 'tremor sem vida'))
      assert(!a.ground)
    }
    assert(low >= 8, 'com pouca força ninguém se senta: ' + low)
    console.log('OK — quem está fraco fica deitado e, sem vida, repousa')
  },
  // Wounds anywhere, both sides, and another shot in the middle of a turn.
  again() {
    const limits = sim.constraints.map((c) => [c.angle, c.twistAngle])
    for (let i = 0; i < 16; i++)
      for (const side of [-1, 1]) {
        const a = drop((i + side + 1) % 3, 'shin', side)
        for (let n = 0; n < 480 && !a.ground?.moving; n++) tick()
        tick(30)
        // A single pellet in the head, or nobody would be left to check.
        a.hp = 90
        hit(a, i, 0, i % 2 ? AHEAD : BEHIND, 9, i > 0)
        assert(!a.ground && a.hp > 0 && a.sore.i === i)
        a.hp = 80
        const before = a.parts.map((p) => p.g.position.clone())
        tick(1)
        a.parts.forEach((p, k) => assert(p.g.position.distanceTo(before[k]) < 0.09, 'tranco no tiro'))
        tick(620)
        assert(a.parts.every((p) => Number.isFinite(p.g.position.x) && p.g.position.y > 0.005))
      }
    resetPhysics(true)
    sim.constraints.forEach((c, k) => {
      assert.equal(c.angle, limits[k][0])
      assert.equal(c.twistAngle, limits[k][1])
    })
    for (const a of targets) assert(!a.sore && !Object.keys(a.hurt).length && !a.ground)
    console.log('OK — novo tiro em qualquer parte interrompe, e o reinício devolve as juntas')
  },
  // Nobody sits inside a crate, and dummies just fall.
  room() {
    let checked = 0
    for (let round = 0; round < 18; round++) {
      resetPhysics(true, true)
      const a = targets[round % 3]
      tick(120 * (1 + (round % 6)))
      for (let n = 0; n < 6 && !a.fallen; n++) {
        hit(a, round % 2 ? 11 : 5, 0)
        if (!a.fallen) tick(30)
      }
      tick(120 * 8)
      if (!a.ground?.key || a.ground.moving) continue
      checked++
      const boxes = [...m.here.bodies, ...[...m.here.barricades, ...m.here.movables].map((o) => o.body)]
      for (const { aabb } of boxes)
        for (const { g } of a.parts.slice(0, 4)) {
          const p = g.position
          const inside = ['x', 'y', 'z'].every(
            (k) => p[k] > aabb.lowerBound[k] && p[k] < aabb.upperBound[k],
          )
          assert(!inside, 'corpo dentro de um objeto')
        }
    }
    assert(checked > 9, 'poucos casos: ' + checked)
    resetPhysics(false)
    hit(targets[0], 11)
    tick(600)
    assert(targets[0].fallen && !targets[0].ground && !targets[0].sore)
    console.log('OK — só escolhem posições com espaço em volta, e os manequins não mudam')
  },
}
sections[part]()
