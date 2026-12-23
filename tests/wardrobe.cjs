// Count the same meshes with and without a display. The duplicate shadow
// layers and world props are excluded. This measures geometry, not FPS.
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const { outputFiles } = buildSync({
  stdin: {
    contents: `
      export { human, headwear } from './people.js'
      export { createPlayer, models } from './player.js'
      export { hero } from './engine.js'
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
const { human, headwear, createPlayer, models, hero } = mod.exports

function measure(groups) {
  let triangles = 0,
    meshes = 0
  for (const group of groups) {
    group.traverse((o) => {
      if (!o.isMesh || !o.layers.isEnabled(0)) return
      const { index, attributes } = o.geometry
      for (const a of [attributes.position, attributes.normal, attributes.uv])
        assert(a.array.every(Number.isFinite), 'coordenadas inválidas no personagem')
      triangles += (index || attributes.position).count / 3
      meshes++
    })
  }
  return { triangles, meshes }
}

const npcs = []
for (const id of [0, 1, 2]) {
  for (let i = 0; i < 16; i++) npcs.push(human(i, id))
  const hat = headwear(id)
  if (hat) npcs.push(hat.g)
}
const people = measure(npcs)
createPlayer()
const player = measure([hero]),
  sniper = measure([models[3].g])
console.log('Três NPCs com acessórios', people, 'Jogador com todas as armas', player)
// Before the visual update, with the same clothing and equipment slots.
assert(people.triangles < 77044 && people.meshes <= 118)
// The sniper came later and is counted apart.
assert(player.triangles - sniper.triangles < 98792 && player.meshes - sniper.meshes <= 92)
assert(sniper.triangles < 12000 && sniper.meshes <= 8)
