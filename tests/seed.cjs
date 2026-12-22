// Reproducible tests only. Gameplay uses the browser's own random stream.
const seed = Number(process.env.IMPACTO_SEED || 56421)
let state = seed
Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
// Three.js draws from the same stream for every object it creates. Restart it
// once the scene exists, so adding a mesh doesn't change the falls under test.
module.exports = () => (state = seed)
