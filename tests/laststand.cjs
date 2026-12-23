// The pistol of those who are down: drawn little by little, only pointed in
// the training, fired from the floor in the attack until they give up, die or
// run out of strength.
// The sections are independent, so each one runs in a process of its own.
const part = process.argv[2]
if (!part) {
  const { spawn } = require('node:child_process')
  for (const name of ['training', 'wounds', 'hand', 'fight', 'end'])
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
    contents: `export {initPhysics,resetPhysics,moveTo,targets,updateActors,stepPhysics,applyHit} from './physics.js'
  export {makeHangar} from './hangar.js'
  export {makeYard} from './yard.js'
  export {survey,sight} from './nav.js'
  export {deploy,recall,stepSquad,squad,rules,enlist,unsteady,will} from './enemy.js'
  export {trainees,canDraw} from './lastStand.js'
  export {v} from './engine.js'
  export {actorState,offHand} from './people.js'
  export {me} from './vitals.js'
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
const { targets, resetPhysics, v, weapons, me, squad } = m
m.makeHangar()
m.initPhysics()
restart()
const DT = 1 / 120
const player = v(0, 1.64, 5)
function tick(n = 1, each) {
  for (let i = 0; i < n; i++) {
    m.trainees(DT, player)
    m.updateActors(DT)
    m.stepPhysics(DT)
    each?.(i)
  }
}
const PLACES = {
  foot: [12, -0.02],
  shin: [11, -0.02],
  knee: [11, 0.17],
  thigh: [10, 0.02],
  arm: [14, 0],
  belly: [2, 0],
  chest: [1, 0],
}
function hit(a, i, y = 0, way = [0, 0, -1], damage = 14, gun = weapons[1]) {
  const o = a.parts[i],
    d = v(...way).applyQuaternion(a.rot)
  const point = v(0, y, 0).applyQuaternion(o.g.quaternion).add(o.g.position).addScaledVector(d, -0.07)
  return m.applyHit({ obj: o, point }, d, 1, damage, gun, true)
}
function drop(id, place, side = 1, armed = true) {
  resetPhysics(true, armed)
  const a = targets[id]
  tick(14 + 9 * id)
  const [bone, y] = PLACES[place]
  for (let n = 0; n < 9 && !a.fallen; n++) {
    hit(a, side < 0 && bone > 9 ? bone - 6 : bone, y, undefined, bone < 4 ? 26 : 14)
    if (!a.fallen) tick(45)
  }
  return a.fallen && a.hp > 0 ? a : null
}
const palm = (a) => a.parts[a.hold.side < 0 ? 9 : 15].g.position
const handle = (a) => a.weapon.g.localToWorld(a.weapon.offset.clone().negate())
// In the hand all the time, above the floor and without jumps.
function follow(a, last, why) {
  const { g } = a.weapon
  if (!a.hold || !g.visible) return null
  assert(handle(a).distanceTo(palm(a)) < 0.075, 'pistola fora da mão ' + why)
  assert(g.position.y > 0.03, 'pistola no piso ' + why)
  if (last) {
    assert(g.position.distanceTo(last.at) < 0.09, 'pistola saltou ' + why)
    assert(g.quaternion.angleTo(last.turn) < 0.32, 'pistola girou de repente ' + why)
  }
  return { at: g.position.clone(), turn: g.quaternion.clone() }
}
const aimError = (a) => {
  const barrel = v(0, 0, -1).applyQuaternion(a.weapon.g.quaternion)
  return barrel.angleTo(player.clone().setY(1.2).sub(a.weapon.g.position))
}

const sections = {
  // The training: they draw and point, from the posture the wound allows.
  training() {
    const postures = new Set()
    let all = 0,
      pointed = 0,
      both = [0, 0]
    for (const place in PLACES)
      for (let round = 0; round < 6; round++) {
        const angle = round * 1.9 + all
        player.set(6 * Math.sin(angle), 1.64, 6 * Math.cos(angle))
        const side = round % 2 ? -1 : 1
        const a = drop(round % 3, place, side)
        if (!a) continue
        all++
        const { hp } = a,
          long = a.weapon
        let drawn = 0,
          last = null,
          aimed = 0
        tick(120 * 14, (i) => {
          if (aimed > 60) return
          last = follow(a, last, place)
          if (a.hold && !drawn) drawn = i * DT
          assert.notEqual(m.actorState(a), 'Atirando')
          if (a.hold?.aim === 1) {
            assert(a.hold.draw === 1)
            aimed++
            if (aimed > 30) assert(aimError(a) < 0.12, 'mira torta ' + place + ' ' + aimError(a))
          }
        })
        assert.equal(a.hp, hp, 'perdeu vida sozinho')
        if (!drawn) continue
        assert(drawn > 1, 'sacou na hora: ' + drawn)
        assert(long.loose && a.dropped === long, 'a arma longa deveria ficar no chão')
        if (!aimed) continue
        pointed++
        both[side < 0 ? 0 : 1]++
        postures.add(a.ground.posture)
        if (place === 'arm') assert.equal(a.hold.side, -side, 'usou o braço ferido')
      }
    assert(all >= 20 && pointed >= all * 0.7, 'poucos apontam: ' + pointed + ' de ' + all)
    assert(Math.min(...both) > pointed * 0.25, 'um lado só: ' + both)
    for (const p of ['kneel', 'sit', 'side']) assert(postures.has(p), 'ninguém aponta em ' + p)
    console.log(
      'OK — no Treino,',
      pointed,
      'de',
      all,
      'caídos sacam aos poucos e só apontam:',
      [...postures].join(', '),
    )
  },
  // Who can't, doesn't.
  wounds() {
    player.set(0, 1.64, 5)
    const never = (why, id, place, change, armed = true) => {
      let a
      for (let n = 0; n < 5 && !a; n++) a = drop(id, place, 1, armed)
      assert(a, why)
      change(a)
      tick(120 * 9, () => assert(!a.hold, why))
    }
    never('sacou com os dois braços feridos', 0, 'thigh', (a) => (a.hurt.armL = a.hurt.armR = true))
    never('sacou sem força', 1, 'thigh', (a) => {
      a.hp = 9
      a.temper.grit = 0.2
    })
    never('sacou com a coluna ferida', 2, 'thigh', (a) => (a.hurt.back = true))
    never('sacou sem estar armado', 0, 'shin', () => {}, false)
    resetPhysics(false)
    for (const a of targets) hit(a, 10)
    tick(120 * 5, () => assert(targets.every((a) => !a.hold && !a.weapon.g.parent)))
    console.log('OK — sem braço, sem força ou sem arma ninguém saca; manequins não mudam')
  },
  // Hit again, dead or back on their feet.
  hand() {
    player.set(0, 1.64, 5)
    const holding = (id, place) => {
      for (let n = 0; n < 9; n++) {
        const a = drop(id, place, n % 2 ? -1 : 1)
        if (!a) continue
        for (let i = 0; i < 120 * 12 && a.hold?.aim !== 1; i++) tick()
        if (a.hold?.aim === 1) return a
      }
      assert.fail('ninguém apontou ' + place)
    }
    // The arm with the pistol lets go, and there is no other one.
    let a = holding(0, 'shin')
    hit(a, a.hold.side < 0 ? 8 : 14, 0, undefined, 6)
    assert(!a.hold && a.weapon.loose && a.weapon.small, 'não soltou a pistola')
    tick(120 * 7, () => assert(!a.hold, 'sacou outra pistola'))
    assert(a.weapon.g.position.y < 0.2 && a.weapon.body.velocity.length() < 0.2, 'pistola no ar')
    // Somewhere else, a strong one rolls over with it in the hand.
    a = holding(1, 'shin')
    a.hp = 100
    a.temper.grit = 0.9
    let last = follow(a, null, '')
    hit(a, 5, 0, undefined, 4)
    assert(a.hold && !a.weapon.loose, 'largou a pistola por um tiro na perna')
    tick(120 * 5, () => (last = follow(a, last, 'rolando')))
    assert(a.hold.draw === 1)
    // Without life the hand opens, and everything comes to rest.
    a.hp = 1
    hit(a, 1, 0, undefined, 40)
    assert(!a.hold && a.weapon.loose && a.hp === 0)
    tick(120 * 6)
    const still = a.parts.map((p) => p.g.position.clone())
    tick(60)
    a.parts.forEach((p, i) =>
      assert(p.g.position.distanceTo(still[i]) < 0.02, 'corpo sem repouso ' + i),
    )
    // On their feet again, with the long weapon.
    const long = a.dropped
    resetPhysics(true, true)
    assert(a.weapon === long && !long.loose && long.g.parent && !a.hold && !a.dropped)
    assert(!a.sidearm.g.parent && !a.sidearm.loose, 'pistola esquecida no cenário')
    // Whoever loses the balance long after the shot used to leave the weapon
    // hanging in the air.
    let late = 0
    for (let r = 0; r < 200 && late < 6; r++) {
      resetPhysics(true, true)
      a = targets[r % 3]
      tick(20 + (r % 40))
      hit(a, [1, 2, 10, 11, 4][r % 5], 0, undefined, 10, weapons[2])
      if (a.fallen) continue
      for (let i = 0; i < 260 && !a.fallen; i++) tick()
      if (!a.fallen) continue
      late++
      tick(30)
      assert(a.weapon.loose || a.weapon.small, 'arma parada no ar')
    }
    assert(late >= 3, 'poucas quedas por desequilíbrio: ' + late)
    console.log('OK — a mão ferida ou sem vida solta a pistola; nas quedas tardias a arma cai junto')
  },
}

// The yard, with a player who only stands there.
const beaten = []
function yard() {
  m.moveTo(m.makeYard(), false)
  m.survey()
  m.enlist()
  me.at.set(0, 1.64, 0)
  me.top = 1.8
  me.hurt = () => {}
  m.deploy(me, (a, gone, yields) => beaten.push({ a, gone, yields }))
}
let most = 0
const inFight = () => targets.filter((a) => a.patrol?.brain && !a.patrol.beaten)
function step(n = 1, done) {
  for (let i = 0; i < n; i++) {
    m.updateActors(DT)
    m.stepSquad(DT)
    m.stepPhysics(DT)
    most = Math.max(most, inFight().length)
    if (done?.()) return true
  }
  return false
}
// Brings down someone who can see the player. `grit` is how brave they are.
function bring(bone, grit, hp, open = false) {
  for (let i = 0; i < 120 * 90; i++) {
    step()
    const a = inFight().find(
      (a) =>
        a.patrol.inside && !a.fallen && !a.sway && a.patrol.sees && !a.weapon.loose && a.hp === 100,
    )
    // Out in the open, so the player is in sight from the floor too.
    if (
      !a ||
      (open && i < 120 * 50 && !m.sight(v(a.origin.x, 0.5, a.origin.z), v(me.at.x, 0.9, me.at.z)))
    )
      continue
    a.temper.grit = grit
    for (let n = 0; n < 8 && !a.fallen; n++) {
      const o = a.parts[bone],
        d = o.g.position.clone().sub(me.at).normalize()
      m.applyHit(
        { obj: o, point: o.g.position.clone().addScaledVector(d, -0.06) },
        d,
        1,
        14,
        weapons[1],
        true,
      )
      if (!a.fallen) step(40)
    }
    if (!a.fallen || a.hp <= 0) continue
    a.temper.grit = grit
    a.hp = hp
    return a
  }
  assert.fail('ninguém para derrubar')
}
sections.fight = () => {
  yard()
  let shots = 0,
    seen = 0,
    longest = 0
  const rounds = []
  for (let round = 0; round < 7; round++) {
    const a = bring([11, 10, 5, 12, 4, 6, 11][round], 0.9, 80, true)
    const p = a.patrol,
      before = beaten.length
    let kick = 0,
      own = 0,
      time = 0
    step()
    assert(!p.beaten && beaten.length === before, 'contou antes da hora')
    step(120 * 24, () => {
      if (p.beaten) return true
      assert(targets.includes(a), 'sumiu enquanto lutava')
      if (p.sees && a.hold?.aim > 0.95) time += DT
      if (p.kick > kick + 0.4) {
        own++
        assert(a.hold?.aim > 0.9 && a.weapon.small && a.weapon.g.position.y < 1.35, 'tiro sem mirar')
        assert(m.unsteady(a) >= 2, 'mira boa demais')
        assert.equal(m.actorState(a), 'Atirando')
      }
      kick = p.kick
    })
    assert(p.beaten, 'nunca foi derrotado')
    assert(beaten.filter((b) => b.a === a).length >= 1)
    assert.equal(beaten.length, squad.down)
    longest = Math.max(longest, p.downFor)
    shots += own
    seen += time
    rounds.push({ own, time: +time.toFixed(1), spot: a.sore?.spot })
  }
  assert(longest <= m.rules.last + 0.1, 'durou demais: ' + longest)
  // Not everyone gets the player in sight from down there.
  const able = rounds.filter((r) => r.time > 5)
  assert(able.length && able.filter((r) => r.own).length >= able.length * 0.7, JSON.stringify(rounds))
  assert(shots / seen < 0.75, 'ritmo alto demais: ' + (shots / seen).toFixed(2) + ' por segundo')
  assert(most <= m.rules.most, 'vagas demais: ' + most)
  console.log(
    'OK — do chão,',
    shots,
    'tiros em',
    seen.toFixed(0),
    's com a mira pronta; até',
    longest.toFixed(1),
    's de luta e',
    most,
    'vagas',
  )
}
sections.end = () => {
  yard()
  // Weak and afraid: gives up, and counts once.
  let gave = 0
  for (let round = 0; round < 4; round++) {
    const a = bring([10, 11, 4, 5][round], 0.02, 34)
    const p = a.patrol
    let kick = 0
    step(120 * 9, () => p.beaten)
    assert(p.beaten && a.hp > 0, 'deveria desistir')
    const last = beaten.at(-1)
    assert(last.a === a && last.yields)
    assert(!a.hold && a.mercy, 'desistiu com a pistola na mão')
    gave += m.actorState(a) === 'Desistiu'
    const { down } = squad
    step(120, () => {
      assert(p.kick <= kick + 0.01 || !kick, 'atirou depois de desistir')
      kick = p.kick
    })
    assert(beaten.filter((b) => b.a === a && b.yields).length >= 1 && squad.down >= down)
  }
  assert(gave >= 2)
  // Killed on the floor: at once, and only once.
  const a = bring(11, 0.9, 80)
  const before = squad.down
  step(120 * 3)
  if (!a.patrol.beaten) {
    const d = a.parts[0].g.position.clone().sub(me.at).normalize()
    m.applyHit({ obj: a.parts[0], point: a.parts[0].g.position.clone() }, d, 1, 200, weapons[1], true)
    step(2)
    assert.equal(a.hp, 0)
    assert.equal(squad.down, before + 1)
    step(120 * 2)
    assert.equal(beaten.filter((b) => b.a === a).length, 1)
  }
  // With the player down the pistol goes quiet too.
  const b = bring(11, 0.9, 100)
  step(120 * 12, () => b.hold?.aim > 0.95 || b.patrol.beaten)
  me.alive = false
  step(30)
  let kick = b.patrol.kick
  step(120 * 4, () => {
    assert(b.patrol.kick <= kick, 'atirou em quem já caiu')
    kick = b.patrol.kick
  })
  me.alive = true
  m.recall()
  assert.equal(inFight().length, 0)
  console.log('OK — quem desiste larga a pistola e conta uma vez; sem jogador, ninguém atira do chão')
}
sections[part]()
