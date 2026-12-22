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
  cyl,
  mat,
  mesh,
  group,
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
function add(o, life, tick, free = true) {
  effects.push({ o, life, age: 0, tick, free })
}
function cleanup(f) {
  f.o.removeFromParent()
  if (f.o.isInstancedMesh) f.o.dispose()
  if (f.free) {
    f.o.material?.dispose()
    if (!f.o.isSprite) f.o.geometry?.dispose()
  }
}
function smoke(pos, size, amount) {
  for (let i = 0; i < amount; i++) {
    let p = halo(0, 0, 0, size, size, 0xb7af9c, 0.26)
    p.position.copy(pos)
    p.material.rotation = rnd() * 6.28
    let vel = v(rnd() - 0.5, rnd() * 0.5 + 0.1, rnd() - 0.5).multiplyScalar(0.8)
    add(p, 0.35 + rnd() * 0.49, (t, dt) => {
      p.position.addScaledVector(vel, dt)
      p.scale.setScalar(size * (0.3 + t * 2))
      p.material.opacity = 0.21 * (1 - t) ** 2
    })
  }
}
const caseMat = mat(0xe6af52, 'steel', 1.42, 0, 0.67)
export function eject(pos, origin, yaw = 0) {
  const obj = cyl(sceneFX, caseMat, pos.x, pos.y, pos.z, 0.006, 0.024, 0.006, 9)
  let velocity = v(1.67 + rnd(), 1.29 + rnd(), 1.06 + rnd() * 0.44).applyAxisAngle(v(0, 1, 0), yaw)
  let hasBounced = false
  add(obj, 3.6, (t, dt, g) => {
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
  })
  smoke(origin, 0.53, 5)
}
export function land(point, strength) {
  smoke(point, 0.17 + 0.36 * strength, 4)
  sound('thud', strength)
}
// One instanced draw per burst, with independent spin and ballistic paths.
const splinter = new T.BoxGeometry(1, 1, 1)
const chipMaterial = new T.MeshBasicMaterial({ color: 0xffe4ad })
function splinters(point, normal) {
  const chips = new T.InstancedMesh(splinter, chipMaterial, 14)
  chips.frustumCulled = false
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
    chips.setColorAt(i, new T.Color(i % 3 === 0 ? 0x9d633c : 0xf3c28b))
  })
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
    false,
  )
  smoke(point, 0.46, 7)
}
export function sparks(hit) {
  const { point, object, normal, obj } = hit
  let dot = new T.Mesh(dotGeo, dotMat)
  dot.raycast = () => {}
  dot.position.copy(point).addScaledVector(normal, 0.003)
  dot.quaternion.setFromUnitVectors(v(0, 0, 1), normal)
  dot.rotateZ(rnd() * PI)
  if (obj?.target) dot.scale.setScalar(0.65)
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
  const f = halo(point.x, point.y, point.z, 0.48, 0.48, 0xffaf5b, 0.87)
  f.position.addScaledVector(normal, 0.039)
  add(f, 0.081, (t) => {
    f.material.opacity = (1 - t) * 0.9
    f.scale.setScalar(0.54 * (1 - t))
  })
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
    colors.set(i % 3 == 0 ? [1, 0.96, 0.73, 0.7, 0.42, 0.21] : [1, 0.67, 0.27, 0.42, 0.19, 0.06], i * 6)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  const o = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  o.frustumCulled = false
  sceneFX.add(o)
  add(o, 0.38, (t, dt, g) => {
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
    geo.attributes.position.needsUpdate = true
    o.material.opacity = 1 - t * t
  })
  smoke(point, 0.43, 6)
}
export function streak(a, b, life) {
  let geo = new T.BufferGeometry().setFromPoints([a, b])
  let line = new T.Line(
    geo,
    new T.LineBasicMaterial({
      color: 0xffc26c,
      transparent: true,
      opacity: 0.73,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  sceneFX.add(line)
  add(line, life, (t) => (line.material.opacity = 0.78 * (1 - t) ** 2))
}
export function updateFX(dt, g) {
  for (let j = effects.length - 1; j >= 0; j--) {
    let f = effects[j]
    f.age += dt
    if (f.age > f.life) {
      cleanup(f)
      effects.splice(j, 1)
    } else f.tick(f.age / f.life, dt, g)
  }
}
export function clearFX() {
  effects.forEach(cleanup)
  effects.length = 0
  dots.forEach((d) => d.removeFromParent())
  dots.length = 0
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
export function sound(type, strength = 1) {
  if (!audio || !volume) return
  function pulse(freq, end, duration, peak, delay = 0, noisy = false) {
    let t = audio.currentTime + delay,
      gain = audio.createGain()
    gain.gain.setValueAtTime(0.00001, t)
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    gain.connect(audio.destination)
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
  } else pulse(348, 254, 0.053, 0.136)
}
