const restart = require('./seed.cjs')
// How the weapons behave in the hands: the circle, the sway and the recoil.
// Only the numbers. The screen and the shots are in play.cjs.
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const { outputFiles } = buildSync({
  stdin: {
    contents: `
  export * from './sights.js'
  export {weapons} from './arsenal.js'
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
const {
  sights: s,
  stepSights,
  restSights,
  kickSights,
  pullDown,
  within,
  pellet,
  radius,
  weapons,
} = mod.exports
const [pistol, carbine, shotgun] = weapons
const still = { raised: 1, ready: true, low: false, pace: 0, since: 99, gentle: false }
restart()
let view = 0
function run(gun, seconds, how = {}, dt = 1 / 120) {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    stepSights(dt, { hold: gun.hold, ...still, ...how })
    view += s.climb
  }
  return s.cone
}
const settled = (gun, how) => (restSights(), run(gun, 4, how))
const degrees = (x) => +((x * 180) / Math.PI).toFixed(2)

// 1. It opens when the weapon comes up and closes in about a second.
for (const gun of weapons) {
  restSights()
  const first = run(gun, 1 / 120),
    half = run(gun, 0.4),
    second = run(gun, 0.8),
    end = settled(gun)
  assert(first > end + 0.01 && half < first && second < half, gun.title + ' não fecha')
  // The sniper is slow to settle on purpose.
  assert(
    second - end < (gun.scope ? 0.004 : 0.0015),
    gun.title + ' demora a fechar: ' + degrees(second - end),
  )
  assert(half - end > 0.004, gun.title + ' fecha rápido demais')
}
// The carbine is the precise one, the shotgun never closes.
assert(settled(carbine) < settled(pistol) / 2 && settled(pistol) < settled(shotgun) / 5)

// 2. Each shot opens it more, up to a limit, and it closes again after.
const bursts = weapons.map((gun) => {
  const calm = settled(gun),
    open = []
  for (let i = 0; i < 8; i++) {
    kickSights(gun.hold)
    open.push(run(gun, 1 / 120))
    run(gun, gun.gap)
  }
  assert(open[0] > calm + 0.004 && open[2] > open[0], gun.title + ' não abre com os tiros')
  assert(Math.max(...open) < calm + gun.hold.limit + 0.001, gun.title + ' abre sem parar')
  assert(run(gun, 1.6) - calm < 0.001, gun.title + ' não volta a fechar')
  return [gun.title, calm, open[0], open[7]].map((x) => (x.toFixed ? degrees(x) : x)).join(' ')
})
console.log('Círculo em graus: firme, depois de 1 tiro e depois de 8:', bursts.join(' | '))

// 3. Walking and being hit open it. Crouching helps, and so does a finger.
for (const gun of weapons) {
  const calm = settled(gun)
  assert(settled(gun, { pace: 1.75 }) > calm + 0.004, 'andar não atrapalha')
  assert(settled(gun, { pace: 1.75, low: true }) < settled(gun, { pace: 1.75 }))
  settled(gun)
  const hurt = run(gun, 0.05, { since: 0 })
  assert(hurt > calm + 0.012, 'levar tiro não atrapalha')
  restSights()
  const low = run(gun, 0.4, { low: true })
  restSights()
  assert(low < run(gun, 0.4), 'agachado não firma antes')
}

// 4. The sway stays small, moves all the time and follows the clock, not the
// number of pictures.
for (const gun of weapons) {
  for (const how of [{}, { low: true }, { pace: 1.75 }, { gentle: true }]) {
    settled(gun, how)
    let most = 0,
      way = 0
    for (let i = 0, x = s.x; i < 2400; i++, x = s.x) {
      run(gun, 1 / 120, how)
      way += Math.abs(s.x - x)
      most = Math.max(most, Math.hypot(s.x, s.y))
    }
    assert(most > gun.hold.sway * 0.4 && most < 0.02, 'tremor fora do esperado: ' + degrees(most))
    assert(way > gun.hold.sway * 4, 'a mira ficou parada')
  }
  run(gun, 1, { raised: 0, ready: false })
  assert.equal(Math.hypot(s.x, s.y), 0, 'treme com a arma abaixada')
}

// 5. The recoil climbs, comes back only in part, and pulling down helps.
for (const gun of weapons) {
  settled(gun)
  view = 0
  kickSights(gun.hold)
  let top = 0
  for (let i = 0; i < 240; i++) {
    run(gun, 1 / 120)
    top = Math.max(top, view)
  }
  const rest = view
  assert(top > rest * 1.05 && rest > 0.002, gun.title + ' sem recuo: ' + [top, rest])
  assert(Math.abs(rest - gun.hold.climb * gun.hold.keep) < 0.0004)
  settled(gun)
  view = 0
  kickSights(gun.hold)
  run(gun, 0.1)
  pullDown(1)
  const held = view
  run(gun, 1)
  // What was already pulled down by hand isn't taken away a second time.
  assert(view >= held - 1e-9, gun.title + ' desce duas vezes')
}

// 6. The chance of a hit is the part of the circle the target fills.
const cone = 0.02
let inside = 0
for (let i = 0; i < 40000; i++) {
  const [off] = within(cone)
  assert(off <= cone)
  if (off < cone / 2) inside++
}
assert(Math.abs(inside / 40000 - 0.25) < 0.01, 'sorteio torto: ' + inside / 40000)
for (let k = 0; k < 200; k++) {
  const spots = Array.from({ length: 8 }, (_, i) => pellet(cone, i, 8, k))
  assert(spots.every(([off]) => off >= 0 && off <= cone))
  assert(spots[0][0] < cone / 4, 'o chumbo central saiu do centro')
}
assert(Math.abs(radius(Math.atan(Math.tan(0.3) / 2), (0.6 * 180) / Math.PI, 900) - 225) < 1e-6)

// 7. What it means in the game: a head and a chest, as wide as the soldiers',
// at 15 metres, with the hand still but the sway left alone.
const chances = {}
for (const [name, gun] of [
  ['pistola', pistol],
  ['carabina', carbine],
]) {
  for (const [when, wait, shots] of [
    ['firme', 1.5, 1],
    ['na hora', 0.04, 1],
    ['quinto tiro rápido', 1.5, 5],
  ]) {
    const hits = { cabeça: 0, peito: 0 },
      n = 3000
    for (let i = 0; i < n; i++) {
      restSights()
      run(gun, wait, {}, 1 / 60)
      for (let k = 1; k < shots; k++) {
        kickSights(gun.hold)
        run(gun, gun.gap, {}, 1 / 60)
      }
      const [off, angle] = within(s.cone),
        x = 15 * (s.x + off * Math.cos(angle)),
        y = 15 * (s.y + off * Math.sin(angle))
      if (Math.hypot(x, y) < 0.105) hits.cabeça++
      if (Math.abs(x) < 0.2 && Math.abs(y) < 0.27) hits.peito++
    }
    for (const part in hits)
      chances[name + ' ' + when + ' ' + part] = Math.round((100 * hits[part]) / n)
  }
}
console.log('Chance a 15 m, em %', chances)
assert(chances['pistola firme cabeça'] > 55 && chances['pistola firme peito'] > 97)
assert(chances['carabina firme cabeça'] > 90)
assert(chances['pistola na hora cabeça'] < 25 && chances['carabina na hora cabeça'] < 25)
assert(chances['carabina quinto tiro rápido cabeça'] < 40)
console.log('OK — círculo, tremor, recuo e chance de acerto de cada arma')
