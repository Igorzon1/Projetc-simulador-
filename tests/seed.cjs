// Reproducible tests only. Gameplay uses the browser's own random stream.
let state = Number(process.env.IMPACTO_SEED || 56421)
Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
