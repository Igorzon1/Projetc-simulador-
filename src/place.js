// Where the game is happening. Physics, the camera and the shots only look at
// the active place, so each one keeps its own walls, light and loose objects.
import { world, sceneFX, group, setLight, fix } from './engine.js'
const empty = () => ({
  solids: [],
  // Only in the way of the camera.
  screens: [],
  barricades: [],
  movables: [],
  // What a shot can hit without moving it.
  statics: [],
  // Invisible bodies for the outer walls.
  limits: [],
})
// Bare ground until the first place is entered.
export let here = empty()
const places = []
function gather(scene, from) {
  const g = group(scene)
  g.add(...scene.children.slice(from, -1))
  return g
}
// `build` adds to the two scenes as usual. What it leaves there is gathered,
// so the whole place can be shown or hidden at once.
export function makePlace(spec, build) {
  const a = world.children.length,
    b = sceneFX.children.length
  const p = { ...empty(), ...spec }
  build(p)
  p.root = gather(world, a)
  p.glow = gather(sceneFX, b)
  const loose = new Set([...p.movables, ...p.barricades].map((o) => o.g))
  for (const g of p.root.children) if (!loose.has(g)) fix(g)
  for (const o of p.glow.children) {
    if (!o.isSprite && !o.isMesh) continue
    o.updateMatrix()
    o.matrixAutoUpdate = false
  }
  places.push(p)
  return p
}
export function enter(p) {
  here = p
  for (const q of places) q.root.visible = q.glow.visible = q === p
  if (p.light) setLight(p.light)
  return p
}
