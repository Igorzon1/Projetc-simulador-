require('./seed.cjs')
// Sample the real fixed-step solver without a GPU. Only the graphics context is omitted.
const { buildSync } = require('esbuild'),
  fs = require('node:fs'),
  assert = require('node:assert/strict')
const build = buildSync({
  entryPoints: ['src/physics.js'],
  define: require('./assets.cjs'),
  platform: 'node',
  bundle: true,
  format: 'cjs',
  write: false,
})
const mod = {}
new Function('module', 'require', build.outputFiles[0].text)(mod, require)
const { targets, initPhysics, applyHit, resetPhysics, stepPhysics, updateActors, sim } = mod.exports
const T = require('three'),
  v = (...p) => new T.Vector3(...p)
initPhysics()
let cases = 0,
  peakDeviation = 0,
  minAngle = 180,
  maxAngle = -180
for (const target of targets)
  for (const side of [4, 10])
    for (const part of [0, 1, 2]) {
      resetPhysics()
      const a = target.parts[side],
        b = target.parts[side + 1],
        o = target.parts[side + part],
        up = v(0, 1, 0),
        axis = v(1, 0, 0).applyQuaternion(target.parts[3].g.quaternion)
      const qA = a.g.quaternion.clone().invert(),
        qB = b.g.quaternion.clone().invert()
      const hit = { point: o.g.position.clone().add(v(0.015, 0.03, 0.05)), obj: o }
      applyHit(hit, v(0, -0.22, -1).normalize(), 1)
      let deviation = 0,
        min = 180,
        max = -180
      for (let i = 0; i < 240; i++) {
        stepPhysics(1 / 120)
        const l = a.g.quaternion.clone().multiply(qA),
          r = b.g.quaternion.clone().multiply(qB)
        const x = axis.clone().applyQuaternion(l),
          y = axis.clone().applyQuaternion(r)
        deviation = Math.max(deviation, (x.angleTo(y) * 180) / Math.PI)
        const A = up.clone().applyQuaternion(l),
          B = up.clone().applyQuaternion(r)
        const angle = 18 + (Math.atan2(A.clone().cross(B).dot(x), A.dot(B)) * 180) / Math.PI
        min = Math.min(min, angle)
        max = Math.max(max, angle)
      }
      for (const p of target.parts) assert(Number.isFinite(p.g.position.x))
      peakDeviation = Math.max(peakDeviation, deviation)
      minAngle = Math.min(min, minAngle)
      maxAngle = Math.max(max, maxAngle)
      const height = target.parts[1].g.position.y
      if (process.env.VERBOSE)
        console.log(
          target.id,
          side,
          o.name,
          'desvio',
          deviation.toFixed(2),
          'faixa',
          min.toFixed(1),
          max.toFixed(1),
          'altura',
          height.toFixed(2),
        )
      assert(height < 0.83)
      cases++
    }
console.log({ cases, peakDeviation, minAngle, maxAngle })
{
  assert(peakDeviation < 6)
  assert(minAngle > -6)
  assert(maxAngle < 146)
}

for (const i of [0, 1, 5, 10, 14]) {
  resetPhysics(true)
  const a = targets[0],
    o = a.parts[i],
    // A pistol round through the middle of the head is fatal, so graze it.
    strike = (aside = 0) =>
      applyHit(
        { obj: o, point: o.g.position.clone().add(v(aside, 0, 0).applyQuaternion(a.rot)) },
        v(0, -0.11, -1).normalize(),
        1,
        36,
      )
  strike(i ? 0 : 0.095)
  assert(a.hp > 0 && a.hp < 100 && !a.fallen)
  for (let j = 0; j < 110; j++) {
    updateActors(1 / 120)
    stepPhysics(1 / 120)
    for (const p of a.parts) {
      assert(Math.abs(p.g.quaternion.length() - 1) < 0.0001)
      assert(Number.isFinite(p.g.position.y))
    }
  }
  const awake = a.parts[1].g.position.y
  assert(awake > 0.95)
  for (let j = 0; j < 5 && a.hp > 0; j++) strike()
  assert.equal(a.hp, 0)
  assert(a.fallen)
  // On their feet the balance runs in updateActors.
  for (let j = 0; j < 420; j++) {
    updateActors(1 / 120)
    stepPhysics(1 / 120)
  }
  assert(a.parts[1].g.position.y < 0.82)
}
console.log('NPCs — cinco sequências com ferimentos e transição para queda')

// A hit on the outer brim must leave health and the rest of the pose intact.
const { hitTest } = mod.exports
resetPhysics(true)
const count = sim.bodies.length
const center = targets[0]
const { hat } = center
hat.g.updateWorldMatrix(true, false)
const brim = hat.g.localToWorld(v(0.148, 0, 0))
const ray = new T.Raycaster(brim.clone().add(v(0, 1, 0)), v(0, -1, 0))
const hatHit = hitTest(ray)
assert(hatHit?.obj === hat)
applyHit(hatHit, v(0, 0, -1), 1, 36)
assert.equal(center.hp, 100)
assert.equal(sim.bodies.length, count + 1)
for (let frame = 0; frame < 240; frame++) stepPhysics(1 / 120)
assert(hat.g.position.y < 0.2)
resetPhysics(false)
assert.equal(sim.bodies.length, count)
assert(!hat.g.parent && !hat.loose)
resetPhysics(true)
assert.equal(hat.g.parent, center.parts[0].g)
console.log('Aba do chapéu, queda independente e reinício sem perda de vida')

// Local movement must follow the shot even if the actor or camera is turned.
for (const target of targets) {
  for (const dir of [v(-1, 0, 0), v(1, 0, 0), v(0, 0, 1), v(0, 0, -1)]) {
    resetPhysics(true)
    const torso = target.parts[1],
      start = target.parts[3].g.position.clone()
    const direction = dir.clone().applyQuaternion(target.rot)
    applyHit({ obj: torso, point: torso.g.position.clone() }, direction, 1, 36)
    for (let i = 0; i < 85; i++) updateActors(1 / 120)
    const shift = target.parts[3].g.position.clone().sub(start)
    assert(shift.dot(direction) > 0.115)
  }
}
console.log('Reação nos quatro sentidos para os três NPCs')

// Follow the same two-hit setup as in the comparison clip. Confirm a
// distinct support phase on either knee, a continuous handoff, and a fall.
for (const i of [5, 11, 1]) {
  function fire(index) {
    const obj = center.parts[index]
    applyHit(
      { obj, point: obj.g.position.clone().add(v(index === 1 ? 0.105 : 0, 0.03, 0.06)) },
      v(0.03, -0.08, -1).normalize(),
      1,
      36,
    )
  }
  function tick() {
    updateActors(1 / 120)
    stepPhysics(1 / 120)
  }
  // Two rounds in the chest now and then cost a weak character its footing.
  // Start over then, as this check is about the third one.
  let tries = 0
  do {
    assert(tries++ < 6)
    resetPhysics(true)
    fire(1)
    for (let j = 0; j < 159; j++) tick()
    assert(!center.fallen)
    fire(1)
    for (let j = 0; j < 130; j++) tick()
    assert.equal(center.hp, 28)
  } while (center.fallen)
  fire(i)
  assert.equal(center.hp, 0)
  assert.equal(center.collapse.knee, i === 5 ? -1 : i === 11 ? 1 : 0)
  const chest = center.parts[1].g.position
  let releaseFrame = -1
  // What strength is left slows the fall. Through the chest it drains while
  // the character is still up.
  for (let frame = 0; frame < 440; frame++) {
    const before = chest.clone()
    tick()
    if (releaseFrame < 0 && !center.collapse) releaseFrame = frame
    assert(before.distanceTo(chest) < 0.065)
    if (frame === 41 && i !== 1) {
      assert(center.parts[i].g.position.y < 0.2)
      assert(center.parts[16 - i].g.position.y > center.parts[i].g.position.y)
      assert(chest.y > 0.75)
    }
  }
  assert(releaseFrame > 0 && (i === 1 ? releaseFrame > 30 && releaseFrame < 260 : releaseFrame > 40))
  assert(chest.y < 0.52)
}
console.log('Perda de apoio dos dois lados e transferência contínua para a queda')
