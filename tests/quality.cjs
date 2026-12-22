// The automatic resolution, against machines that only exist here.
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const { outputFiles } = buildSync({
  entryPoints: ['src/quality.js'],
  bundle: true,
  write: false,
  format: 'cjs',
})
const lib = { exports: {} }
new Function('module', 'exports', outputFiles[0].text)(lib, lib.exports)
const { createPacer, pace, LEVELS } = lib.exports
// Seconds per frame: `fixed` for any size, `pixels` for the full picture.
// `cpu` runs beside the video card. The screen shows frames `hz` times a second.
function play(p, machine, seconds, least = 0.45) {
  const { fixed = 0.001, pixels = 0, cpu = 0, hz = 60, hitch = 0 } = machine
  const tick = 1 / hz
  let changes = 0,
    now = 0,
    frames = 0,
    free = 0
  while (now < seconds) {
    // The card may be one frame behind the page, never more than that.
    free = Math.max(free, now) + fixed + pixels * p.share ** 2
    const ready = Math.max(now + cpu, free - tick)
    const delta = Math.max(1, Math.ceil((ready - now) / tick - 1e-6)) * tick
    const before = p.share
    pace(p, delta + (hitch && frames % 90 === 89 ? hitch : 0), least)
    assert(p.share <= 1 && p.share >= least - 1e-9, 'a resolução respeita os limites')
    if (p.share !== before) changes++
    now += delta
    frames++
  }
  return { share: p.share, changes, fps: frames / now }
}
{
  const p = createPacer()
  assert.equal(play(p, { pixels: 0.009 }, 60).changes, 0, 'computador rápido fica sempre nítido')
  assert.equal(p.share, 1)
  for (const hz of [50, 75, 144]) assert.equal(play(createPacer(), { hz }, 30).share, 1, hz + ' Hz')
  assert.equal(play(createPacer(), { pixels: 0.009, hitch: 0.12 }, 60).changes, 0, 'engasgo isolado')
}
console.log('OK — computador rápido não perde nitidez')
{
  const p = createPacer()
  play(p, { fixed: 0.006, pixels: 0.03 }, 8)
  const { share, fps, changes } = play(p, { fixed: 0.006, pixels: 0.03 }, 60)
  assert(share < 0.85 && share >= 0.45, 'reduz só o necessário: ' + share)
  assert(fps > 46, 'fica fluido: ' + fps)
  assert(changes < 14, 'não fica mudando o tempo todo: ' + changes)
  const calm = play(p, { fixed: 0.006, pixels: 0.03 }, 120).changes
  assert(calm <= 10, 'fica mais calmo com o tempo: ' + calm)
  assert.equal(play(p, { pixels: 0.008 }, 240).share, 1, 'volta à nitidez total')
}
console.log('OK — computador lento ganha fluidez sem oscilar')
{
  const limit = play(createPacer(), { cpu: 0.03, pixels: 0.01 }, 26)
  assert.equal(limit.share, 1, 'sem ganho, mantém a nitidez')
  const capped = play(createPacer(), { hz: 30, pixels: 0.01 }, 26)
  assert.equal(capped.share, 1, 'tela limitada a 30 quadros')
  const both = play(createPacer(), { fixed: 0.02, pixels: 0.012 }, 14)
  assert(both.share > 0.7, 'não perde nitidez por pouco ganho: ' + both.share)
  const p = createPacer()
  assert(play(p, { fixed: 0.02, pixels: 0.3 }, 20).share < 0.55, 'muito lento usa o mínimo')
}
console.log('OK — não reduz quando não adianta')
assert(LEVELS.high > LEVELS.medium && LEVELS.medium > LEVELS.low)
