require('./seed.cjs')
// Player movement, shoulder camera and the free-state animation of the NPCs.
// Runs the real modules against the real hangar, without a browser.
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const source = buildSync({
  stdin: {
    contents: `
  export * from './physics.js'
  export * from './movement.js'
  export * from './shoulder.js'
  export {makeHangar,solids,barricades} from './hangar.js'
  export {v,T,camera} from './engine.js'
  export {actorState} from './people.js'
`,
    resolveDir: require('node:path').resolve('src'),
  },
  platform: 'node',
  bundle: true,
  format: 'cjs',
  write: false,
  define: { IMAGES: '{}' },
})
const mod = {}
new Function('module', 'require', source.outputFiles[0].text)(mod, require)
const {
  makeHangar,
  initPhysics,
  resetPhysics,
  updateActors,
  alertActors,
  hitTest,
  targets,
  solids,
  barricades,
  actorState,
  cameraReach,
  CAMERA_BOUNDS,
  PLAYER_BOUNDS,
  pace,
  createMotor,
  analog,
  desiredVelocity,
  movePlayer,
  shoulder,
  framing,
  homePlayer,
  homePitch,
  homeYaw,
  aimAt,
  placeCamera,
  camera,
  v,
  T,
} = mod.exports
makeHangar()
initPhysics()
resetPhysics(false)
const dt = 1 / 120
const speed = (m) => Math.hypot(m.x, m.z)
const near = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))
const inside = (p, b, r) =>
  Math.hypot(
    Math.max(0, Math.abs(p.x - b.x) - b.w / 2),
    Math.max(0, Math.abs(p.z - b.z) - b.d / 2),
  ) <
  r - 1e-4

// A random place where the player can really stand. Gaps between crates that
// are narrower than the body cannot be reached during the game.
const standing = createMotor()
function wander(pos) {
  do {
    pos.set((Math.random() - 0.5) * 13, pos.y, (Math.random() - 0.5) * 17)
    // Step out of the loose props and the bodies.
    for (let i = 0; i < 9; i++) movePlayer(pos, standing, { x: 0, z: 0 }, 0)
  } while ([...solids, ...barricades].some((b) => !(b.y - b.h / 2 > 1.7) && inside(pos, b, 0.351)))
}

// --- Player speed -------------------------------------------------------
{
  const motor = createMotor(),
    pos = v(0, 1.64, 6)
  const run = (goal, limit = 200) => {
    let n = 0
    while (Math.hypot(motor.x - goal.x, motor.z - goal.z) > 1e-6 && n < limit) {
      movePlayer(pos, motor, goal, dt)
      n++
    }
    return n * dt
  }
  const go = (f, r, aim) => desiredVelocity(f, r, 0, aim)
  movePlayer(pos, motor, go(1, 0), dt)
  assert(speed(motor) < 0.2 * pace.forward, 'A partida deve ser gradual')
  const start = run(go(1, 0))
  assert(start > 0.13 && start < 0.3, 'Tempo até a velocidade máxima: ' + start)
  const from = pos.clone()
  const stop = run(go(0, 0))
  assert(stop > 0.08 && stop < start, 'Tempo até parar: ' + stop)
  const slide = pos.distanceTo(from)
  assert(slide > 0.08 && slide < 0.32, 'Distância de frenagem: ' + slide)
  const top = (...p) => speed(go(...p))
  assert(top(1, 0) > top(0, 1) && top(0, 1) > top(-1, 0), 'Frente > lado > costas')
  assert(Math.abs(top(0, 1) - top(0, -1)) < 1e-9)
  for (let a = 0; a < 360; a += 5) {
    const f = Math.cos((a * Math.PI) / 180),
      r = Math.sin((a * Math.PI) / 180)
    const s = top(f, r)
    assert(s <= pace.forward + 1e-9 && s >= pace.back - 1e-9, 'Diagonal fora da faixa')
    // Two keys at once must not be faster than one.
    assert(Math.abs(top(f * 1.41, r * 1.41) - s) < 1e-9)
    assert(top(f, r, 1) < s * 0.6 && top(f, r, 1) > s * 0.5)
    // The heading of the camera decides the direction of travel.
    const w = desiredVelocity(f, r, 0.7)
    assert(Math.abs(near(Math.atan2(-w.x, -w.z) - 0.7 + Math.atan2(r, f))) < 1e-6)
  }
  assert.deepEqual(analog(0.1, 0.05), { x: 0, y: 0 })
  let last = 0
  for (let x = 0.15; x <= 1; x += 0.01) {
    const a = analog(x * 0.6, x * 0.8)
    const length = Math.hypot(a.x, a.y)
    assert(length > last - 1e-9 && length < last + 0.03, 'O analógico deve responder sem saltos')
    last = length
  }
  assert(Math.abs(last - 1) < 1e-6)
  console.log(
    `OK — arranque ${start.toFixed(2)} s, parada ${stop.toFixed(2)} s, diagonais e analógico`,
  )
}

// --- Collision ----------------------------------------------------------
{
  // A long wall keeps the momentum along its surface.
  const motor = createMotor(),
    pos = v(-6.6, 1.64, 7)
  const goal = desiredVelocity(1, -1, 0)
  for (let i = 0; i < 90; i++) movePlayer(pos, motor, goal, dt)
  assert(Math.abs(pos.x - PLAYER_BOUNDS.minX) < 1e-6)
  assert(motor.blocked && Math.abs(motor.x) < 0.2)
  assert(Math.abs(motor.z - goal.z) < 0.02, 'Deslizar na parede sem perder velocidade')

  // Head on against a barricade, off centre: the player reaches the corner
  // by strafing and continues without getting caught on it.
  const wall = barricades[0]
  const visible = barricades.map((w) => w.g.visible)
  barricades.forEach((w) => (w.g.visible = true))
  pos.set(wall.x + wall.w / 2 - 0.35, 1.64, wall.z + 1.4)
  motor.x = motor.z = 0
  let slowest = 9,
    touched = 0
  for (let i = 0; i < 200 && pos.z > wall.z - 0.6; i++) {
    movePlayer(pos, motor, desiredVelocity(1, 0.35, 0), dt)
    if (motor.blocked) touched++
    if (i > 40) slowest = Math.min(slowest, speed(motor))
  }
  assert(touched > 5, 'O percurso precisa encostar na barreira')
  assert(pos.z < wall.z - 0.5, 'O jogador deve contornar o canto')
  assert(slowest > 0.8, 'O canto não pode prender o jogador: ' + slowest)

  // Random walks everywhere: no overlap and no teleport. Wedged into a gap
  // narrower than the body, the solver may leave a few millimetres.
  let furthest = 0
  const blocks = solids.filter((s) => s.y - s.h / 2 < 1.6 && s.y + s.h / 2 > 0)
  for (let k = 0; k < 80; k++) {
    wander(pos)
    motor.x = motor.z = 0
    let yaw = 0,
      f = 1,
      r = 0
    for (let i = 0; i < 700; i++) {
      if (i % 70 === 0) {
        yaw = Math.random() * 6.28
        f = Math.floor(Math.random() * 3) - 1
        r = Math.floor(Math.random() * 3) - 1
      }
      const { x, z } = pos
      movePlayer(pos, motor, desiredVelocity(f, r, yaw), dt)
      const moved = Math.hypot(pos.x - x, pos.z - z)
      furthest = Math.max(furthest, moved)
      for (const b of blocks) assert(!inside(pos, b, 0.34), 'Dentro do cenário em ' + pos.toArray())
      for (const b of barricades) assert(!inside(pos, b, 0.34), 'Dentro da barreira')
      assert(speed(motor) < pace.forward + 1e-6)
    }
  }
  assert(furthest < pace.forward * dt * 1.6, 'Salto de posição: ' + furthest)
  barricades.forEach((w, i) => (w.g.visible = visible[i]))
  console.log('OK — paredes e cantos sem travar, 80 percursos sem atravessar o cenário')
}

// --- Shoulder camera ----------------------------------------------------
{
  const motor = createMotor(),
    player = v(),
    look = { yaw: 0, pitch: 0 }
  const place = (frame, zoom = 0, follow = dt, time = dt, lead = 0) =>
    placeCamera(camera, player, motor, lead, look, zoom, frame, follow, time)
  const settle = (frame, zoom) => {
    let n = 0
    for (; n < 900; n++) if (!place(frame, zoom) && n > 90) break
    assert(n < 900, 'A câmera precisa parar')
  }
  for (const aspect of [1.6, 2.1, 1, 0.462]) {
    const frame = framing(aspect)
    homePlayer(player, frame)
    look.yaw = homeYaw(player, frame)
    look.pitch = homePitch(frame)
    settle(frame, 0)
    assert(Math.abs(look.yaw) < 0.03 && Math.abs(camera.position.x) < 0.03, 'Início centralizado')
    assert(camera.position.z > player.z + 0.6, 'A câmera fica atrás do jogador')

    // Aiming must put the same point in the centre, zoomed or not.
    camera.rotation.order = 'YXZ'
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    for (const zoom of [0, 0.5, 1])
      for (const p of [v(0, 1.2, -1.5), v(-3, 0.6, -2.4), v(3.2, 1.7, -1.4)]) {
        const at = aimAt(player, p, zoom, frame)
        look.yaw = at.yaw
        look.pitch = at.pitch
        settle(frame, zoom)
        camera.rotation.set(at.pitch, at.yaw, 0)
        camera.updateMatrixWorld()
        const on = p.clone().project(camera)
        assert(Math.hypot(on.x, on.y) < 0.004, 'Ponto fora do centro: ' + [on.x, on.y])
      }
  }

  // Strafing moves the camera with the player. It must not turn the view.
  const frame = framing(1.6)
  homePlayer(player, frame)
  look.yaw = 0.3
  look.pitch = -0.1
  settle(frame, 0)
  const before = camera.position.clone().sub(player)
  let jump = 0
  const last = camera.position.clone()
  for (let i = 0; i < 90; i++) {
    movePlayer(player, motor, desiredVelocity(0, 1, look.yaw), dt)
    place(frame)
    jump = Math.max(jump, camera.position.distanceTo(last) * 120)
    last.copy(camera.position)
  }
  assert(jump < pace.side * 1.1, 'A câmera não pode saltar: ' + jump)
  const delay = shoulder.lag.length()
  assert(delay > 0.03 && delay < 0.16, 'Atraso suave da câmera: ' + delay)
  assert.deepEqual(look, { yaw: 0.3, pitch: -0.1 })
  for (let i = 0; i < 90; i++) {
    movePlayer(player, motor, { x: 0, z: 0 }, dt)
    place(frame)
  }
  assert(camera.position.clone().sub(player).distanceTo(before) < 0.005)

  // While paused no simulated time passes and the camera stays in place.
  motor.x = 2
  const still = camera.position.clone()
  for (let i = 0; i < 60; i++) place(frame, 0, 0, dt)
  assert(camera.position.distanceTo(still) < 1e-6, 'A pausa congela a câmera')

  // The view stays out of racks, crates and walls from any place.
  barricades.forEach((w) => (w.g.visible = true))
  let short = 0
  const blocks = [...solids, ...barricades.map((w) => ({ ...w, y: w.h / 2 }))]
  for (let k = 0; k < 60; k++) {
    wander(player)
    motor.x = motor.z = 0
    look.yaw = Math.random() * 6.28
    const turn = (Math.random() - 0.5) * 5,
      walk = Math.random() * 6.28
    for (let i = 0; i < 360; i++) {
      look.yaw += turn * dt
      look.pitch = 0.5 * Math.sin(i * 0.02)
      movePlayer(player, motor, desiredVelocity(1, 0, walk), dt)
      place(frame, i > 180 ? 1 : 0)
      if (i < 2) continue
      const { x, y, z } = camera.position
      assert(x >= CAMERA_BOUNDS.minX - 1e-6 && x <= CAMERA_BOUNDS.maxX + 1e-6)
      assert(z >= CAMERA_BOUNDS.minZ - 1e-6 && z <= CAMERA_BOUNDS.maxZ + 1e-6)
      for (const b of blocks)
        assert(
          !(inside(camera.position, b, 0.04) && Math.abs(y - b.y) < b.h / 2 + 0.04),
          'Câmera dentro do cenário em ' + camera.position.toArray(),
        )
      if (shoulder.back < 0.5) short++
    }
  }
  assert(short > 50, 'O teste precisa encostar a câmera em obstáculos')
  assert.equal(cameraReach(v(0, 1.6, 6), v(0, 1.6, 6.5)), 0.996)
  console.log('OK — câmera no ombro: início, mira no centro, pausa e obstáculos')
}

// --- NPCs in the free state ---------------------------------------------
{
  const player = v(0, 1.64, 5)
  const feet = [
    [6, -1],
    [12, 1],
  ]
  let aligned = 0,
    walking = 0,
    slip = 0,
    lowest = 9,
    fastest = 0,
    straight = 0,
    turns = 0,
    swing = 0
  const last = targets.map(() => [])
  // Measures shared by every state in which the actor controls its body.
  const step = () => {
    updateActors(dt, player)
    for (const a of targets) {
      const p = a.patrol
      a.parts.forEach((part, j) => {
        const now = part.g.position
        if (last[a.id][j]) {
          const moved = now.distanceTo(last[a.id][j])
          fastest = Math.max(fastest, moved / dt)
          const foot = feet.find((f) => f[0] === j)
          if (foot && p.step?.side !== foot[1] && Math.abs(p.roll[foot[1]]) < 0.01) {
            const planted = last[a.id].planted?.[j]
            if (planted) slip = Math.max(slip, planted.distanceTo(p.feet[foot[1]]))
            ;(last[a.id].planted ??= {})[j] = p.feet[foot[1]].clone()
          } else if (foot && last[a.id].planted) last[a.id].planted[j] = null
        }
        ;(last[a.id][j] ??= v()).copy(now)
      })
      for (const [n] of feet) lowest = Math.min(lowest, a.parts[n].g.position.y)
    }
  }
  for (let k = 0; k < 5; k++) {
    resetPhysics(true, true)
    last.forEach((m) => (m.length = 0) || delete m.planted)
    const forward = v()
    for (let i = 0; i < 1500; i++) {
      step()
      for (const a of targets) {
        const p = a.patrol
        turns = Math.max(turns, Math.abs(p.spin))
        if (p.velocity.length() < 0.55) continue
        walking++
        forward.set(0, 0, 1).applyQuaternion(a.rot)
        if (forward.dot(p.velocity) / p.velocity.length() > 0.8) aligned++
        swing = Math.max(swing, Math.abs(p.stride))
        if (p.bob < 0.006) straight++
      }
    }
  }
  assert(walking > 2500, 'Os NPCs precisam patrulhar: ' + walking)
  assert(aligned / walking > 0.9, 'O corpo olha para o caminho: ' + aligned / walking)
  assert(slip < 0.004, 'A bota apoiada não pode escorregar: ' + slip)
  assert(turns < 3.2, 'Virada brusca na patrulha: ' + turns)
  assert(swing > 0.6, 'Passada curta demais: ' + swing)
  assert(straight / walking > 0.1, 'A perna de apoio precisa esticar')
  assert(fastest < 8, 'Movimento brusco na patrulha: ' + fastest)
  assert(lowest > 0.062)
  console.log(
    `OK — patrulha: corpo no caminho em ${Math.round((100 * aligned) / walking)}% e pés firmes`,
  )

  // Startle, run, crouch and look out, whichever side the shot came from.
  fastest = 0
  const order = ['Em alerta', 'Buscando abrigo', 'Em cobertura', 'Espiando', 'Em cobertura']
  for (const [k, from] of [
    player,
    v(-4, 1.64, 4),
    v(4.5, 1.64, 6),
    v(0.4, 1.64, -7.4),
    v(-2, 1.64, -7.5),
  ].entries()) {
    resetPhysics(true, true)
    last.forEach((m) => (m.length = 0) || delete m.planted)
    for (let i = 0; i < 120 + k * 90; i++) step()
    alertActors(from)
    const seen = targets.map(() => [])
    let hidden = 0,
      checks = 0
    for (let i = 0; i < 1000; i++) {
      step()
      for (const a of targets) {
        const list = seen[a.id],
          s = actorState(a)
        if (list.at(-1) !== s) list.push(s)
        if (i < 270 || i > 420 || i % 10) continue
        const chest = a.parts[1].g.position
        const wall = barricades.find((w) => Math.abs(w.x - a.patrol.station.x) < 0.01)
        assert(
          (chest.z - wall.z) * (from.z - wall.z) < 0,
          `NPC ${a.id} do lado errado da barreira, tiro ${k}`,
        )
        // Someone who is looking out may be exposed for a moment.
        const { peek, duck, side } = a.patrol
        if (s !== 'Em cobertura' || side || peek > 0.02 || duck < 0.93) continue
        checks++
        const hit = hitTest(new T.Raycaster(from, chest.clone().sub(from).normalize()))
        if (hit.obj?.fixed) hidden++
      }
    }
    assert(hidden === checks && checks > 0, `Exposto ao tiro ${k}: ${hidden} de ${checks}`)
    for (const list of seen) {
      assert.deepEqual(list.slice(0, 5), order, list.join(' > '))
      assert(
        list.at(-1) === 'Vigiando' ||
          list.at(-1) === 'Patrulha' ||
          list.at(-1) === 'Em cobertura' ||
          list.at(-1) === 'Espiando',
      )
      assert(
        list.includes('Vigiando'),
        'Depois do perigo, o NPC volta à ronda: ' + list.join(' > '),
      )
    }
  }
  assert(fastest < 16, 'Movimento brusco na proteção: ' + fastest)
  // A hard stop at the panel may drag the rear boot, but only by millimetres.
  assert(slip < 0.008, 'A bota apoiada não pode escorregar: ' + slip)
  assert(lowest > 0.062, 'Pé dentro do piso: ' + lowest)
  console.log('OK — susto, corrida, abrigo do lado protegido, espiada e volta à ronda')

  // Patrols go around a player who stands in the middle of the route.
  for (const a of targets) {
    let gap = 9,
      closest = 9
    for (let k = 0; k < 2; k++) {
      resetPhysics(true, true)
      last.forEach((m) => (m.length = 0) || delete m.planted)
      const [[x0, z0], [x1, z1]] = a.patrol.station.route
      player.set((x0 + x1) / 2, 1.64, (z0 + z1) / 2)
      const reached = [9, 9]
      for (let i = 0; i < 1800; i++) {
        step()
        gap = Math.min(gap, Math.hypot(a.origin.x - player.x, a.origin.z - player.z))
        reached[0] = Math.min(reached[0], Math.hypot(a.origin.x - x0, a.origin.z - z0))
        reached[1] = Math.min(reached[1], Math.hypot(a.origin.x - x1, a.origin.z - z1))
      }
      closest = Math.min(closest, Math.max(...reached))
    }
    assert(gap > 0.4, 'O NPC atravessou o jogador: ' + gap)
    assert(closest < 0.16, 'O NPC precisa completar a ronda: ' + closest)
  }
  console.log('OK — ronda desvia do jogador')
}
