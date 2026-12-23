// The parts of the weapons: every one of them gives something and takes
// something, no set of them beats what the weapon comes with at everything, and
// the four weapons stay different from each other. Only the numbers.
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const { outputFiles } = buildSync({
  stdin: { contents: `export * from './arsenal.js'`, resolveDir: require('node:path').resolve('src') },
  platform: 'node',
  bundle: true,
  format: 'cjs',
  write: false,
  define: require('./assets.cjs'),
})
const mod = {}
new Function('module', 'require', outputFiles[0].text)(mod, require)
const { weapons, slots, factory, build, fit, fade, hot, rate, ratings } = mod.exports
const [PISTOL, RIFLE, SHOTGUN, SNIPER] = [0, 1, 2, 3]
const titles = weapons.map((g) => g.title)
// Everything a player can feel, the bars and what is written beside them.
const feel = (g) => ({ ...rate(g), rounds: g.capacity, pace: 100 * g.pace, view: -(g.scope || 1) })
const better = (a, b) => Object.keys(a).filter((k) => a[k] > b[k] + 0.4)

// 1. With nothing changed, the weapons are the ones from before.
const before = [
  [12, 0.16, 36, 0.92, 0.0052, 0.006, 0.012],
  [30, 0.108, 24, 1.29, 0.0016, 0.0046, 0.0052],
  [6, 0.76, 12, 1.66, 0.043, 0.007, 0.034],
]
before.forEach((list, i) => {
  const g = build(i, factory(i))
  assert.deepEqual(
    [g.capacity, g.gap, g.damage, g.load, g.hold.steady, g.hold.sway, g.hold.climb],
    list,
  )
  assert.equal(fade(g, 11), 1, titles[i] + ' perde força dentro do galpão')
})

// 2. No part is better than another of its kind at everything.
let count = 0
slots.forEach((kinds, i) => {
  assert.equal(kinds.length, 6)
  for (const s of kinds) {
    const made = s.parts.map((p) => [p, feel(build(i, { ...factory(i), [s.id]: p.id }))])
    // The screen shows what each part gives and what it takes.
    const { rounds, pace, view, ...bars } = made[0][1]
    for (const [p, f] of made.slice(1)) {
      const change = [...Object.keys(bars), 'rounds'].map((k) => f[k] - made[0][1][k])
      const name = `${titles[i]}, ${s.name} ${p.name}`
      assert(
        change.some((x) => x >= 1),
        name + ' não mostra ganho nas barras',
      )
      assert(
        change.some((x) => x <= -1),
        name + ' não mostra perda nas barras',
      )
    }
    for (const [p, a] of made)
      for (const [q, b] of made) {
        if (p === q) continue
        assert(better(a, b).length, `${titles[i]}: ${q.name} é melhor que ${p.name} em tudo`)
        count++
      }
  }
})

// 3. All of the sets, one by one: sane numbers, and none that wins it all.
const extremes = []
slots.forEach((kinds, i) => {
  const own = feel(build(i, factory(i))),
    all = kinds.reduce(
      (sets, s) => sets.flatMap((set) => s.parts.map((p) => ({ ...set, [s.id]: p.id }))),
      [{}],
    )
  assert.equal(all.length, 729)
  const range = { quick: [9, 0], steady: [9, 0], weight: [99, 0] }
  for (const set of all) {
    const g = build(i, set),
      f = feel(g)
    for (const x of [...Object.values(f), ...Object.values(g.hold), g.weight, g.draw])
      assert(Number.isFinite(x), titles[i] + ' com número inválido: ' + JSON.stringify(set))
    assert(g.weight > 0.6 && g.capacity > 0 && g.gap > 0.08 && g.pace > 0.85 && g.pace < 1.07)
    if (Object.values(set).some((x) => x !== 'std'))
      assert(better(own, f).length, `${titles[i]}: ${JSON.stringify(set)} ganha da original em tudo`)
    for (const [k, x] of [
      ['quick', g.draw + g.dash],
      ['steady', g.hold.steady],
      ['weight', g.weight],
    ]) {
      range[k][0] = Math.min(range[k][0], x)
      range[k][1] = Math.max(range[k][1], x)
    }
  }
  extremes.push(range)
  const show = ([a, b], n) => a.toFixed(n) + '–' + b.toFixed(n)
  console.log(
    titles[i].padEnd(12),
    'saque correndo',
    show(range.quick, 2) + ' s,',
    'peso',
    show(range.weight, 1) + ' kg,',
    'círculo',
    show(
      range.steady.map((x) => (x * 180) / Math.PI),
      2,
    ) + '°',
  )
})

// 4. Each weapon keeps its place, whatever is on it.
const own = weapons.map((g, i) => build(i, factory(i)))
const quick = own.map((g) => g.draw + g.dash)
assert(quick[PISTOL] < quick[RIFLE] && quick[RIFLE] < quick[SHOTGUN] && quick[SHOTGUN] < quick[SNIPER])
for (const i of [RIFLE, SHOTGUN, SNIPER])
  assert(extremes[i].quick[0] > quick[PISTOL] * 0.9, titles[i] + ' saca antes da pistola')
assert(extremes[SNIPER].quick[0] > quick[RIFLE] * 0.9, 'sniper ágil demais')
assert(extremes[SHOTGUN].steady[0] > extremes[PISTOL].steady[1] * 1.5, 'a 12 virou arma de precisão')
assert(extremes[SNIPER].steady[1] < extremes[PISTOL].steady[0], 'sniper menos precisa que a pistola')
const near = own.map((g) => g.damage * g.pellets * fade(g, 5)),
  away = own.map((g) => g.damage * g.pellets * fade(g, 35))
assert(near[SHOTGUN] > near[SNIPER] && near[SNIPER] > near[PISTOL] && near[PISTOL] > near[RIFLE])
assert(away[SNIPER] > 2 * away[SHOTGUN] && away[SNIPER] === near[SNIPER])

// 5. Weight decides, on its own.
for (const i of [0, 1, 2, 3]) {
  const light = build(i, factory(i)),
    heavy = build(i, { ...factory(i), mag: 'big' })
  assert(heavy.weight > light.weight && heavy.draw > light.draw && heavy.pace < light.pace)
  assert(heavy.hold.sway < light.hold.sway && heavy.hold.climb < light.hold.climb)
}

// 6. Holding the trigger until it is empty warms the rifle, the heavy barrel
// takes it, and the silencer pushes it further.
function spray(set, i = RIFLE) {
  const g = build(i, { ...factory(i), ...set })
  let heat = 0,
    top = 0
  for (let k = 0; k < g.capacity; k++) {
    heat = Math.min(1, heat + g.heat)
    top = Math.max(top, heat)
    heat = Math.max(0, heat - g.vent * g.gap * (1 + 0.6 * hot(heat)))
  }
  return top
}
const heats = {
  padrão: spray({}),
  'cano pesado': spray({ barrel: 'heavy' }),
  silenciador: spray({ muzzle: 'hush' }),
}
console.log('Calor do fuzil ao esvaziar o carregador', heats)
assert(
  heats.padrão > 0.55 && heats.padrão < 0.85 && heats['cano pesado'] < 0.5 && heats.silenciador > 0.9,
)
assert(spray({}, PISTOL) < 0.5 && spray({}, SHOTGUN) < 0.5, 'pistola ou 12 esquentam sozinhas')

// 7. Changing parts writes on the same object, and taking them off brings the
// first numbers back.
const gun = weapons[RIFLE],
  { hold } = gun,
  first = JSON.stringify(gun)
fit(RIFLE, { ...factory(RIFLE), sight: 'scope', muzzle: 'hush', grip: 'bipod', mag: 'big' })
assert(gun.scope === 3 && gun.brace === 0.35 && gun.capacity === 45 && gun.sound === 'hush')
fit(RIFLE, factory(RIFLE))
assert(weapons[RIFLE] === gun && gun.hold === hold)
assert.equal(gun.scope, undefined, 'a luneta ficou presa na arma')
assert.equal(JSON.stringify(gun), first)
assert.equal(fit(RIFLE, { sight: 'não existe' }).hold.steady, 0.0016, 'peça desconhecida')
assert(ratings.length === 11)
console.log(`OK — ${count} comparações de peças e 2916 combinações, nenhuma melhor em tudo`)
