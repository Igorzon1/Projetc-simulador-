import {
  T,
  v,
  PI,
  sceneFX,
  paint,
  halo,
  gradient,
  world,
  clamp,
  mat,
  mesh,
  group,
  camera,
} from './engine.js'
const effects = [],
  dots = [],
  rnd = Math.random
const mark = paint(128, 128, (c) => {
  c.translate(64, 64)
  for (let [r, color] of [
    [44, '#978774'],
    [33, '#3b3129'],
    [24, '#130e09'],
  ]) {
    c.beginPath()
    for (let i = 0; i <= 25; i++) {
      let a = (i / 25) * Math.PI * 2
      c.lineTo((rnd() * 0.61 + 0.66) * r * Math.sin(a), (rnd() * 0.41 + 0.74) * r * Math.cos(a))
    }
    c.closePath()
    c.fillStyle = color
    c.fill()
  }
})
const dotMat = new T.MeshBasicMaterial({
  map: mark,
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -3,
  polygonOffsetUnits: -4,
})
const dotGeo = new T.PlaneGeometry(0.083, 0.083)
// `done` puts the effect away once it is over. Nothing is thrown out: making
// it again, and its program in the video card, would stop the picture.
function add(o, life, tick, done) {
  effects.push({ o, life, age: 0, tick, done })
}
const cleanup = (f) => f.done(f.o)
const spare = []
// A round light or a puff. Give it back with dim().
export function glow(x, y, z, w, h, color, opacity = 1) {
  const o = spare.pop()
  if (!o) return halo(x, y, z, w, h, color, opacity)
  o.material.color.set(color)
  o.material.opacity = opacity
  o.material.rotation = 0
  o.scale.set(w, h, 1)
  o.position.set(x, y, z)
  sceneFX.add(o)
  return o
}
export function dim(o) {
  o.removeFromParent()
  spare.push(o)
}
// Every line of light, from trails to sparks, in one drawing.
const WIRES = 900,
  wires = []
let lines = null
function makeWires() {
  const geo = new T.BufferGeometry()
  for (const [name, n] of [
    ['position', 3],
    ['tone', 4],
  ])
    geo.setAttribute(
      name,
      new T.BufferAttribute(new Float32Array(WIRES * 2 * n), n).setUsage(T.DynamicDrawUsage),
    )
  geo.setDrawRange(0, 0)
  lines = new T.LineSegments(
    geo,
    new T.ShaderMaterial({
      vertexShader: `
attribute vec4 tone;
varying vec4 C;
void main(){
 C=tone;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`,
      fragmentShader: `
varying vec4 C;
void main(){
 gl_FragColor=C;
}`,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  lines.frustumCulled = false
  sceneFX.add(lines)
}
// `at` has two points for each line and `colors` one tone for each point.
function wire(at, colors) {
  const w = { at, colors, fade: 1 }
  wires.push(w)
  return w
}
const unwire = (w) => wires.splice(wires.indexOf(w), 1)
function drawWires() {
  if (!lines) {
    if (!wires.length) return
    makeWires()
  }
  const { position, tone } = lines.geometry.attributes
  let n = 0
  for (const { at, colors, fade } of wires) {
    const count = at.length / 3
    if (n + count > WIRES * 2) break
    position.array.set(at, n * 3)
    for (let i = 0; i < count; i++)
      tone.setXYZW(n + i, colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2], fade)
    n += count
  }
  lines.visible = n > 0
  lines.geometry.setDrawRange(0, n)
  if (n) position.needsUpdate = tone.needsUpdate = true
}
function smoke(pos, size, amount) {
  for (let i = 0; i < amount; i++) {
    let p = glow(0, 0, 0, size, size, 0xb7af9c, 0.26)
    p.position.copy(pos)
    p.material.rotation = rnd() * 6.28
    let vel = v(rnd() - 0.5, rnd() * 0.5 + 0.1, rnd() - 0.5).multiplyScalar(0.8)
    add(
      p,
      0.35 + rnd() * 0.49,
      (t, dt) => {
        p.position.addScaledVector(vel, dt)
        p.scale.setScalar(size * (0.3 + t * 2))
        p.material.opacity = 0.21 * (1 - t) ** 2
      },
      dim,
    )
  }
}
const caseMat = mat(0xe6af52, 'steel', 1.42, 0, 0.67)
const caseGeo = new T.CylinderGeometry(0.006, 0.006, 0.024, 9)
const discard = (o) => o.removeFromParent()
export function eject(pos, origin, yaw = 0) {
  const obj = mesh(sceneFX, caseGeo, caseMat, pos.x, pos.y, pos.z)
  let velocity = v(1.67 + rnd(), 1.29 + rnd(), 1.06 + rnd() * 0.44).applyAxisAngle(v(0, 1, 0), yaw)
  let hasBounced = false
  add(
    obj,
    3.6,
    (t, dt, g) => {
      obj.position.addScaledVector(velocity, dt)
      velocity.y -= g * dt
      if (obj.position.y < 0.016) {
        if (!hasBounced) {
          sound('brass')
          hasBounced = true
        }
        obj.position.y = 0.016
        velocity.y *= -0.34
        velocity.x *= 0.54
        velocity.z *= 0.64
        if (Math.abs(velocity.y) < 0.23) velocity.set(0, 0, 0)
      }
      if (velocity.lengthSq() > 0.1) {
        obj.rotation.z += dt * 25
        obj.rotation.x += dt * 19
      }
    },
    discard,
  )
  smoke(origin, 0.53, 5)
}
export function land(point, strength) {
  smoke(point, 0.17 + 0.36 * strength, 4)
  sound('thud', strength)
}
// One instanced draw per burst, with independent spin and ballistic paths.
const splinter = new T.BoxGeometry(1, 1, 1)
const chipMaterial = new T.MeshBasicMaterial({ color: 0xffe4ad }),
  bursts = []
function makeChips() {
  const chips = new T.InstancedMesh(splinter, chipMaterial, 14)
  chips.frustumCulled = false
  for (let i = 0; i < chips.count; i++)
    chips.setColorAt(i, new T.Color(i % 3 === 0 ? 0x9d633c : 0xf3c28b))
  return chips
}
function splinters(point, normal) {
  const chips = bursts.pop() || makeChips()
  const props = Array.from({ length: chips.count }, () => {
    const piece = new T.Object3D()
    piece.position.copy(point)
    piece.scale.set(0.003 + rnd() * 0.009, 0.017 + rnd() * 0.076, 0.003 + rnd() * 0.009)
    piece.rotation.set(PI * rnd(), PI * rnd(), PI * rnd())
    const vel = v((rnd() - 0.5) * 3, (rnd() - 0.32) * 4, (rnd() - 0.5) * 3)
    vel.addScaledVector(normal, 0.92 + rnd() * 2.3 - Math.min(vel.dot(normal), 0))
    return { piece, vel, spin: (rnd() - 0.5) * 41 }
  })
  props.forEach(({ piece }, i) => {
    piece.updateMatrix()
    chips.setMatrixAt(i, piece.matrix)
  })
  chips.instanceMatrix.needsUpdate = true
  sceneFX.add(chips)
  add(
    chips,
    0.68,
    (t, dt, g) => {
      props.forEach(({ piece, vel, spin }, i) => {
        vel.y -= g * dt
        piece.position.addScaledVector(vel, dt)
        piece.rotation.x += spin * dt
        piece.rotation.z += 13 * dt
        if (piece.position.y < 0.01) piece.scale.setScalar(0)
        else if (t > 0.7) piece.scale.multiplyScalar(Math.exp(-14 * dt))
        piece.updateMatrix()
        chips.setMatrixAt(i, piece.matrix)
      })
      chips.instanceMatrix.needsUpdate = true
    },
    () => {
      chips.removeFromParent()
      bursts.push(chips)
    },
  )
  smoke(point, 0.46, 7)
}
// From light to the numbers of the screen, as the other materials do.
const shown = (l) => new T.Color(...l).convertLinearToSRGB().toArray(),
  PALE = [...shown([1, 0.96, 0.73]), ...shown([0.7, 0.42, 0.21])],
  WARM = [...shown([1, 0.67, 0.27]), ...shown([0.42, 0.19, 0.06])]
export function sparks(hit) {
  const { point, object, normal, obj } = hit
  let dot = new T.Mesh(dotGeo, dotMat)
  dot.raycast = () => {}
  dot.position.copy(point).addScaledVector(normal, 0.003)
  dot.quaternion.setFromUnitVectors(v(0, 0, 1), normal)
  dot.rotateZ(rnd() * PI)
  if (obj?.target) dot.scale.setScalar(0.65)
  if (red && obj?.target?.human) {
    dot.material = woundMat ??= decalMaterial(blot(), 0.9)
    dot.scale.setScalar(0.8 + rnd() * 0.5)
  }
  sceneFX.add(dot)
  object.attach(dot)
  dots.push(dot)
  if (dots.length > 70) dots.shift().removeFromParent()
  if (obj?.target?.human || obj?.owner) {
    smoke(point, 0.13, 3)
    return
  }
  const surface = object.material.userData.surface
  if (surface === 'wood') {
    splinters(point, normal)
    return
  }
  if (surface === 'ground' || surface === 'concrete' || obj?.name === 'Caixa') {
    smoke(point, 0.51, 9)
    return
  }
  const f = glow(point.x, point.y, point.z, 0.48, 0.48, 0xffaf5b, 0.87)
  f.position.addScaledVector(normal, 0.039)
  add(
    f,
    0.081,
    (t) => {
      f.material.opacity = (1 - t) * 0.9
      f.scale.setScalar(0.54 * (1 - t))
    },
    dim,
  )
  const n = obj?.target ? 14 : 23
  const positions = new Float32Array(n * 6),
    colors = new Float32Array(n * 6),
    vel = []
  for (let i = 0; i < n; i++) {
    vel.push(
      v((rnd() - 0.5) * 4, (rnd() - 0.32) * 5, (rnd() - 0.5) * 4).addScaledVector(
        normal,
        0.76 + rnd() * 2.4,
      ),
    )
    positions.set(point.toArray(), i * 6)
    positions.set(point.toArray(), i * 6 + 3)
    colors.set(i % 3 == 0 ? PALE : WARM, i * 6)
  }
  const w = wire(positions, colors)
  add(
    w,
    0.38,
    (t, dt, g) => {
      for (let i = 0; i < n; i++) {
        const idx = 6 * i,
          u = vel[i]
        u.y -= dt * g
        u.multiplyScalar(Math.exp(-dt * 2))
        for (let j = 0; j < 3; j++) {
          let k = idx + j
          positions[k] += u.getComponent(j) * dt
          positions[k + 3] = positions[k] - u.getComponent(j) * 0.017 * (1 - t)
        }
      }
      w.fade = 1 - t * t
    },
    unwire,
  )
  smoke(point, 0.43, 6)
}
// Smoke, dust and blood of the yard. Up to 220 soft dots share one draw, so a
// shootout doesn't cost one draw per puff.
const PUFFS = 220,
  puffs = []
let cloud = null
function makeCloud() {
  const geo = new T.BufferGeometry()
  for (const [name, n] of [
    ['position', 3],
    ['size', 1],
    ['tone', 4],
  ])
    geo.setAttribute(
      name,
      new T.BufferAttribute(new Float32Array(PUFFS * n), n).setUsage(T.DynamicDrawUsage),
    )
  geo.setDrawRange(0, 0)
  cloud = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { map: { value: gradient }, viewSize: { value: 400 } },
      vertexShader: `
uniform float viewSize;
attribute float size;
attribute vec4 tone;
varying vec4 C;
void main(){
 C=tone;
 vec4 p=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*p;
 // Fades out right in front of the camera instead of covering the screen.
 C.a*=smoothstep(.25,1.1,-p.z);
 gl_PointSize=min(size*projectionMatrix[1][1]*viewSize/-p.z,viewSize);
}`,
      fragmentShader: `
uniform sampler2D map;
varying vec4 C;
void main(){
 gl_FragColor=vec4(C.rgb,C.a*texture2D(map,gl_PointCoord).r);
}`,
      transparent: true,
      depthWrite: false,
    }),
  )
  cloud.frustumCulled = false
  cloud.onBeforeRender = (renderer) => {
    cloud.material.uniforms.viewSize.value = renderer.domElement.height * 0.5
  }
  sceneFX.add(cloud)
}
function puff(at, vel, o) {
  if (!cloud) makeCloud()
  if (puffs.length >= PUFFS) puffs.shift()
  puffs.push({ at: at.clone(), vel, age: 0, fall: 0, drag: 2.4, grow: 1, ...o })
}
function stepPuffs(dt, g) {
  if (!cloud) return
  const { position, size, tone } = cloud.geometry.attributes
  let n = 0
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i]
    p.age += dt
    p.vel.y -= g * p.fall * dt
    p.vel.multiplyScalar(Math.exp(-p.drag * dt))
    p.at.addScaledVector(p.vel, dt)
    const down = p.fall && p.at.y < 0.012
    if (down && p.stain) stain(p.at, p.stain)
    if (p.age > p.life || down) {
      puffs.splice(i, 1)
      continue
    }
    const t = p.age / p.life
    position.setXYZ(n, p.at.x, p.at.y, p.at.z)
    size.setX(n, p.size * (1 + p.grow * Math.sqrt(t)))
    tone.setXYZW(n, ...p.color, p.alpha * (p.fall ? 1 : (1 - t) ** 1.5))
    n++
  }
  for (const a of [position, size, tone]) a.needsUpdate = true
  cloud.geometry.setDrawRange(0, n)
  cloud.visible = n > 0
}
const around = (k) => v(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(k)
const GREY = [0.62, 0.59, 0.55],
  DUST = [0.71, 0.66, 0.58]

// Marks on the ground and on the cargo, one draw for each kind.
let blotted = null
const drawBlot = (c) => {
  c.translate(64, 64)
  c.fillStyle = '#360504'
  for (let k = 0; k < 9; k++) {
    const a = k ? rnd() * 6.28 : 0,
      far = k ? 24 + rnd() * 24 : 0,
      size = k ? 3 + rnd() * 8 : 30
    c.beginPath()
    for (let i = 0; i <= 22; i++) {
      const b = (i / 22) * 6.283
      const q = size * (0.82 + rnd() * 0.3)
      c.lineTo(Math.cos(a) * far + Math.cos(b) * q, Math.sin(a) * far + Math.sin(b) * q)
    }
    c.fill()
  }
}
const blot = () => (blotted ??= paint(128, 128, drawBlot))
const decalMaterial = (map, opacity) =>
  new T.MeshBasicMaterial({
    map,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -4,
  })
let woundMat = null
class Decals {
  constructor(max, map, opacity) {
    this.max = max
    this.next = this.count = 0
    this.mesh = null
    this.make = () => {
      const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), decalMaterial(map(), opacity), max)
      m.frustumCulled = false
      m.raycast = () => {}
      m.count = 0
      sceneFX.add(m)
      return m
    }
  }
  set(i, at, normal, size, spin) {
    const o = stamp
    o.position.copy(at).addScaledVector(normal, 0.004 + (i % 7) * 0.0004)
    o.quaternion.setFromUnitVectors(v(0, 0, 1), normal)
    o.rotateZ(spin)
    o.scale.setScalar(size)
    o.updateMatrix()
    this.mesh.setMatrixAt(i, o.matrix)
    this.mesh.instanceMatrix.needsUpdate = true
  }
  add(at, normal, size, spin = rnd() * 6.28) {
    this.ready()
    const i = this.next
    this.next = (i + 1) % this.max
    this.mesh.count = this.count = Math.max(this.count, i + 1)
    this.set(i, at, normal, size, spin)
    return i
  }
  ready() {
    return (this.mesh ??= this.make())
  }
  clear() {
    this.next = this.count = 0
    if (this.mesh) this.mesh.count = 0
  }
}
const stamp = new T.Object3D(),
  UP = v(0, 1, 0)
const holes = new Decals(48, () => mark, 1),
  stains = new Decals(40, blot, 0.86),
  pools = []
const stain = (at, size) => stains.add(v(at.x, 0.006, at.z), UP, size)

export function muzzleFlash(at, dir, size = 1) {
  const f = glow(at.x, at.y, at.z, 0.5 * size, 0.5 * size, 0xffb45e, 1)
  f.position.addScaledVector(dir, 0.08)
  f.material.rotation = rnd() * 6.28
  add(
    f,
    0.06,
    (t) => {
      f.material.opacity = 1 - t
      f.scale.setScalar((0.34 + 0.5 * rnd()) * size)
    },
    dim,
  )
  for (let i = 0; i < 2; i++)
    puff(
      at,
      dir
        .clone()
        .multiplyScalar(1.1 + rnd() * 1.6)
        .add(around(0.4)),
      {
        size: 0.12 * size,
        grow: 4.5,
        life: 0.7 + rnd() * 0.7,
        color: GREY,
        alpha: 0.2,
      },
    )
}
// A thread of smoke from a barrel that is too hot.
export function fume(at, amount) {
  puff(at, v(0, 0.32 + rnd() * 0.2, 0).add(around(0.12)), {
    size: 0.03,
    grow: 6,
    life: 0.9 + rnd() * 0.8,
    drag: 0.9,
    color: GREY,
    alpha: 0.06 + 0.1 * amount,
  })
}
// What the attackers hit when they miss.
export function impact({ point, normal, object, obj }) {
  const surface = object.material.userData.surface
  if (!obj) holes.add(point, normal, 0.075 + rnd() * 0.03)
  const metal = surface === 'steel' || surface === 'grain' || surface === 'door' || obj?.cylinder
  for (let i = 0; i < 3; i++)
    puff(
      point,
      normal
        .clone()
        .multiplyScalar(0.5 + rnd() * 0.9)
        .add(around(0.7)),
      {
        size: 0.1,
        grow: 3.6,
        life: 0.4 + rnd() * 0.45,
        color: DUST,
        alpha: metal ? 0.12 : 0.3,
      },
    )
  for (let i = 0; i < 4; i++)
    puff(
      point,
      normal
        .clone()
        .multiplyScalar(1 + rnd() * 2)
        .add(around(3)),
      {
        size: metal ? 0.022 : 0.03,
        grow: 0,
        life: 0.3 + rnd() * 0.25,
        fall: 1,
        drag: 0.6,
        color: metal ? [1, 0.78, 0.42] : surface === 'wood' ? [0.62, 0.42, 0.25] : [0.5, 0.46, 0.41],
        alpha: 1,
      },
    )
  sound(metal ? 'metal' : surface === 'wood' ? 'wood' : 'hit', 1, ...heard(point, 0.45))
}
// Moderate on purpose: a short burst, a few drops and small stains.
let red = false,
  allowed = true
// `here` is off in the training warehouse, `wanted` is the player's setting.
export function setBlood(here, wanted = allowed) {
  allowed = wanted
  red = here && wanted
  if (!red) {
    stains.clear()
    pools.length = 0
  }
}
export function bleed(point, dir) {
  if (!red) return
  for (let i = 0; i < 3; i++)
    puff(
      point,
      dir
        .clone()
        .multiplyScalar(0.3 + rnd() * 0.9)
        .add(around(0.7)),
      {
        size: 0.07,
        grow: 2.6,
        life: 0.24 + rnd() * 0.2,
        color: [0.36, 0.05, 0.04],
        alpha: 0.5,
      },
    )
  for (let i = 0; i < 7; i++)
    puff(
      point,
      dir
        .clone()
        .multiplyScalar((i % 3 ? 1.5 : -0.8) * (0.4 + rnd()))
        .add(around(1.9)),
      {
        size: 0.016 + rnd() * 0.02,
        grow: 0,
        life: 1.4,
        fall: 1,
        drag: 0.5,
        color: [0.3, 0.035, 0.03],
        alpha: 0.95,
        stain: i < 3 ? 0.07 + rnd() * 0.12 : 0,
      },
    )
}
// Spreads slowly under a body.
export function pool(at) {
  if (!red) return
  const p = {
    at: v(at.x + around(0.2).x, 0.007, at.z),
    size: 0.55 + rnd() * 0.3,
    spin: rnd() * 6.28,
    t: 0,
  }
  p.i = stains.add(p.at, UP, 0.02, p.spin)
  pools.push(p)
}
function stepPools(dt) {
  for (let i = pools.length - 1; i >= 0; i--) {
    const p = pools[i]
    p.t += dt / 7
    stains.set(p.i, p.at, UP, p.size * (1 - Math.exp(-3 * p.t)), p.spin)
    if (p.t > 1) pools.splice(i, 1)
  }
}
// Whoever comes back starts without the marks of the last fight.
export function wipe(a) {
  for (let i = dots.length - 1; i >= 0; i--) {
    let o = dots[i]
    while (o && !a.parts.some((p) => p.g === o)) o = o.parent
    if (!o) continue
    dots[i].removeFromParent()
    dots.splice(i, 1)
  }
}
// How loud something is for the player and from which side it comes.
export function heard(at, loud = 1) {
  const to = at.clone().sub(camera.position),
    d = to.length()
  const right = v(1, 0, 0).applyQuaternion(camera.quaternion)
  return [
    loud * clamp(1.15 / (1 + d * 0.09), 0.1, 0.9),
    clamp((to.dot(right) / Math.max(d, 1)) * 0.8, -0.8, 0.8),
  ]
}
const TRAIL = [1, 0.761, 0.424, 1, 0.761, 0.424]
export function streak(a, b, life) {
  const w = wire(new Float32Array([...a, ...b]), TRAIL)
  w.fade = 0.73
  add(w, life, (t) => (w.fade = 0.78 * (1 - t) ** 2), unwire)
}
export function updateFX(dt, g) {
  stepPuffs(dt, g)
  stepPools(dt)
  for (let j = effects.length - 1; j >= 0; j--) {
    let f = effects[j]
    f.age += dt
    if (f.age > f.life) {
      cleanup(f)
      effects.splice(j, 1)
    } else f.tick(f.age / f.life, dt, g)
  }
  drawWires()
}
// One of everything, to be drawn once before the first shot.
export function samples() {
  if (!cloud) makeCloud()
  if (!lines) makeWires()
  while (spare.length < 40) dim(halo(0, 0, 0, 1, 1, 0xffffff, 0))
  while (bursts.length < 3) bursts.push(makeChips())
  woundMat ??= decalMaterial(blot(), 0.9)
  return [
    cloud,
    lines,
    spare[0],
    bursts[0],
    holes.ready(),
    stains.ready(),
    new T.Mesh(dotGeo, dotMat),
    new T.Mesh(dotGeo, woundMat),
    new T.Mesh(caseGeo, caseMat),
  ]
}
export function clearFX() {
  effects.forEach(cleanup)
  effects.length = 0
  dots.forEach((d) => d.removeFromParent())
  dots.length = 0
  puffs.length = pools.length = 0
  if (cloud) cloud.visible = false
  drawWires()
  holes.clear()
  stains.clear()
}
let audio = null,
  noise,
  volume = true
export function toggleSound() {
  volume = !volume
  return volume
}
export function enableSound() {
  if (!volume || !window.AudioContext) return
  if (!audio) {
    audio = new AudioContext()
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
    let arr = noise.getChannelData(0)
    for (let i = 0; i < arr.length; i++) arr[i] = 2 * rnd() - 1
  }
  if (audio.state === 'suspended') audio.resume()
}
// `near` lowers the volume and `side` moves it to one ear.
export function sound(type, strength = 1, near = 1, side = 0) {
  if (!audio || !volume) return
  let exit = audio.destination
  if (side && audio.createStereoPanner) {
    exit = audio.createStereoPanner()
    exit.pan.value = side
    exit.connect(audio.destination)
  }
  function pulse(freq, end, duration, peak, delay = 0, noisy = false) {
    let t = audio.currentTime + delay,
      gain = audio.createGain()
    gain.gain.setValueAtTime(0.00001, t)
    gain.gain.exponentialRampToValueAtTime(Math.max(peak * near, 0.00002), t + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    gain.connect(exit)
    const emitter = noisy ? audio.createBufferSource() : audio.createOscillator()
    let pitch
    if (noisy) {
      emitter.buffer = noise
      const filter = audio.createBiquadFilter()
      filter.type = 'lowpass'
      filter.Q.value = 0.73
      emitter.connect(filter)
      filter.connect(gain)
      pitch = filter.frequency
    } else {
      emitter.connect(gain)
      pitch = emitter.frequency
    }
    pitch.setValueAtTime(freq, t)
    pitch.exponentialRampToValueAtTime(end, t + duration * 0.71)
    emitter.start(t)
    emitter.stop(t + duration)
  }
  if (type === 'carbine') {
    pulse(263, 65, 0.17, 0.49)
    pulse(10300, 520, 0.21, 0.58, 0, true)
    pulse(1300, 253, 0.5, 0.33, 0.035, true)
  } else if (type === 'pump') {
    pulse(125, 28, 0.59, 0.73)
    pulse(7600, 114, 0.62, 0.86, 0, true)
    pulse(1590, 148, 0.85, 0.65, 0.038, true)
    pulse(5060, 520, 0.22, 0.28, 0.35, true)
    pulse(2650, 340, 0.18, 0.22, 0.53, true)
  } else if (type === 'shot') {
    pulse(190, 43, 0.33, 0.66)
    pulse(12000, 280, 0.33, 0.72, 0, true)
    pulse(960, 120, 0.86, 0.5, 0.04, true)
    pulse(3500, 360, 0.48, 0.18, 0.104, true)
    pulse(3155, 127, 0.69, 0.11, 0.199, true)
  } else if (type === 'sniper') {
    pulse(120, 24, 0.7, 0.8)
    pulse(13500, 190, 0.5, 0.9, 0, true)
    pulse(1250, 95, 1.3, 0.62, 0.03, true)
    pulse(2900, 210, 0.9, 0.2, 0.17, true)
    pulse(1700, 120, 1.1, 0.13, 0.34, true)
  } else if (type === 'hush') {
    // The bigger the round, the lower and longer the cough.
    const low = 1 / (0.6 + 0.4 * strength)
    pulse(170 * low, 60, 0.13, 0.2 * strength)
    pulse(2300 * low, 240, 0.15 + 0.05 * strength, 0.24, 0, true)
    pulse(5200, 2400, 0.045, 0.07, 0.035, true)
  } else if (type === 'rack') {
    pulse(5060, 520, 0.15, 0.2, 0.36, true)
    pulse(2650, 340, 0.15, 0.18, 0.56, true)
    pulse(310, 190, 0.07, 0.08, 0.57)
  } else if (type === 'part') {
    pulse(2900, 900, 0.07, 0.2, 0, true)
    pulse(520, 300, 0.06, 0.12, 0.05)
    pulse(3600, 1500, 0.06, 0.16, 0.09, true)
  } else if (type === 'brass') {
    pulse(3251, 3141, 0.15, 0.026)
    pulse(4400, 3910, 0.1, 0.013, 0.083)
  } else if (type === 'reload') {
    pulse(2454, 800, 0.15, 0.22, 0.01, true)
    pulse(4500, 2100, 0.16, 0.25, 0.37, true)
    pulse(360, 202, 0.097, 0.16, 0.38)
    pulse(3378, 872, 0.21, 0.31, 0.68, true)
  } else if (type === 'hit') {
    pulse(244, 69, 0.21, 0.29)
    pulse(1850, 140, 0.26, 0.22, 0, true)
  } else if (type === 'thud') {
    pulse(109, 41, 0.32, 0.31 * strength)
    pulse(980, 85, 0.28, 0.37 * strength, 0.01, true)
    pulse(380, 75, 0.21, 0.14 * strength, 0.081, true)
  } else if (type === 'wood') {
    pulse(3800, 196, 0.19, 0.29, 0, true)
    pulse(154, 77, 0.17, 0.21)
  } else if (type === 'metal') {
    pulse(1177, 979, 0.23, 0.08)
    pulse(3000, 640, 0.23, 0.18, 0, true)
  } else if (type === 'whiz') {
    pulse(5200, 1500, 0.11, 0.34, 0, true)
    pulse(2300, 900, 0.09, 0.05)
  } else if (type === 'hurt') {
    pulse(150, 52, 0.24, 0.5)
    pulse(900, 130, 0.2, 0.42, 0, true)
  } else pulse(348, 254, 0.053, 0.136)
}
