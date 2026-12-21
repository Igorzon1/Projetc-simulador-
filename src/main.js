import {
  T,
  v,
  camera,
  view,
  renderer,
  render,
  ready,
  flash,
  clamp,
  mix,
  halo,
  sceneFX,
  hero,
} from './engine.js'
import { makeHangar, dust } from './hangar.js'
import {
  initPhysics,
  sim,
  stepPhysics,
  resetPhysics,
  hitTest,
  applyHit,
  downCount,
  targets,
  alertActors,
  updateActors,
  resolvePlayerCollision,
} from './physics.js'
import { pose, selectWeapon, createPlayer, barrelTip, shellOrigin } from './player.js'
import {
  land,
  enableSound,
  toggleSound,
  sound,
  eject,
  sparks,
  streak,
  updateFX,
  clearFX,
} from './effects.js'

import { weapons } from './arsenal.js'
import { actorState } from './people.js'
const $ = (id) => document.getElementById(id)
const game = $('game'),
  aim = $('aim'),
  modal = $('modal'),
  rates = [...document.querySelectorAll('.rate')]
let readyToPlay = false,
  paused = false,
  speed = 1,
  zoom = 0,
  zoomGoal = 0,
  gravity = 9.8,
  force = 1,
  ammo = 12,
  reload = 0
let t = 0,
  step = 0,
  walk = 0,
  shotAge = 10,
  kick = 0,
  blast = 0,
  elapsed = 0,
  last = 0,
  dirty = true,
  motion = 0
let width = 0,
  height = 0,
  aspect = 1,
  fullRes = 1,
  lowRes = false,
  slowFrames = 0
const keys = new Set(),
  stick = new T.Vector2(),
  mouse = new T.Vector2(),
  player = v(0, 1.64, 5)
const bullets = [],
  ray = new T.Raycaster(),
  sweep = new T.Raycaster(),
  dt = 1 / 120
let infoEnd = 0,
  toastEnd = 0,
  needPose = true,
  firstShotFrame = false
let npc = true,
  armed = false,
  weapon = 0,
  held = false,
  firePointer = null,
  pointer = null
const magazines = weapons.map((g) => g.capacity)
weapons[0].icon = document.querySelector('.pistol').innerHTML
const eyes = v(),
  look = { free: false, pitch: 0, yaw: 0, fov: 1 }
const oneDecimal = (x) => x.toFixed(1).replace('.', ',')
const pausedGame = () => paused || modal.open || document.hidden
function size() {
  width = innerWidth
  height = innerHeight
  aspect = width / height
  fullRes = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(2580000 / (width * height)))
  renderer.setPixelRatio(fullRes)
  renderer.setSize(width, height, false)
  lowRes = false
  camera.aspect = view.aspect = aspect
  view.updateProjectionMatrix()
  reposition()
}
function notify(s, time = 1.55) {
  $('toast').textContent = s
  $('toast').style.display = 'block'
  toastEnd = performance.now() + time * 1000
}
function hideInfo() {
  $('feedback').style.opacity = '0'
  infoEnd = 0
}
function showInfo(hit, bullet) {
  if (!$('data').checked) return
  const meters = bullet.start.distanceTo(hit.point)
  $('impact').textContent = hit.label
  $('distance').textContent =
    oneDecimal(meters) + ' m  ·  ' + Math.round((1000 * meters) / bullet.speed) + ' ms'
  if (hit.obj?.target?.human) $('distance').textContent += '  ·  ' + hit.obj.target.hp + ' PV'
  $('feedback').style.opacity = '1'
  infoEnd = performance.now() + 2650
}
function changeWeapon(id, announce = true) {
  magazines[weapon] = ammo
  if (id !== weapon) {
    shotAge = 10
    firstShotFrame = false
  }
  weapon = id
  held = false
  reload = 0
  ammo = magazines[weapon]
  const item = weapons[weapon]
  selectWeapon(id)
  document.querySelector('.pistol').innerHTML = item.icon
  $('ammo').innerHTML = '<i></i>'.repeat(item.capacity)
  $('ammo').style.gap = item.capacity > 15 ? '1px' : '3px'
  $('weaponTitle').innerHTML = item.title + ' <em>' + item.tag + '</em>'
  drawAmmo()
  if (announce) {
    enableSound()
    sound('click')
  }
  needPose = true
}
const modes = ['dummies', 'people', 'armed']
function mode(id) {
  if ($(id).getAttribute('aria-pressed') === 'true') return
  npc = id !== 'dummies'
  armed = id === 'armed'
  for (const name of modes) $(name).setAttribute('aria-pressed', String(name === id))
  reset()
  notify(
    armed ? 'Patrulha armada · Sem disparos' : npc ? 'NPCs com vida' : 'Manequins articulados',
    1.35,
  )
}
function createMeters() {
  for (const a of targets) {
    const el = document.createElement('div')
    el.className = 'life'
    el.innerHTML = '<em></em><div><i><b></b></i><span></span></div>'
    $('health').appendChild(el)
    a.meter = el
  }
}
function showMeters() {
  for (const a of targets) {
    const tag = a.meter
    if (!npc || !a.hp) {
      tag.hidden = true
      continue
    }
    const p = a.parts[0].g.position.clone()
    if (a.fallen) {
      p.lerp(a.parts[1].g.position, 0.42)
      p.y = Math.max(...a.parts.slice(0, 4).map((part) => part.g.position.y)) + 0.095
    }
    p.y += 0.258
    p.project(camera)
    tag.hidden = Math.abs(p.z) > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1
    if (tag.hidden) continue
    tag.style.transform =
      'translate(' +
      Math.round((0.5 + p.x * 0.5) * width) +
      'px,' +
      Math.round((0.5 - p.y * 0.5) * height) +
      'px) translate(-50%,-80%)'
    if (tag.dataset.hp !== String(a.hp) || tag.querySelector('em').textContent !== actorState(a)) {
      tag.dataset.hp = String(a.hp)
      tag.querySelector('span').textContent = a.hp
      tag.querySelector('em').textContent = actorState(a)
      const bar = tag.querySelector('b')
      bar.style.width = a.hp + '%'
      bar.style.background = a.hp <= 29 ? '#ff4931' : a.hp < 100 ? '#ff913e' : '#f4f9ef'
    }
  }
}
function drawAmmo() {
  $('count').textContent = String(ammo).padStart(2, '0')
  $('count').style.color = ammo <= 3 ? '#ff8235' : ''
  for (let i = 0; i < weapons[weapon].capacity; i++)
    $('ammo').children[i].classList.toggle('empty', i >= ammo)
}
function reloadWeapon() {
  if (pausedGame() || reload > 0) return
  if (ammo === weapons[weapon].capacity) {
    notify('Carregador cheio', 0.8)
    return
  }
  reload = weapons[weapon].load
  enableSound()
  sound('reload')
  $('weaponTitle').textContent = 'RECARREGANDO'
}
function loaded() {
  ammo = weapons[weapon].capacity
  changeWeapon(weapon, false)
}
function reposition() {
  aim.style.left = (mouse.x * 0.5 + 0.5) * width + 'px'
  aim.style.top = (0.5 - mouse.y * 0.5) * height + 'px'
}
function moveAim(e) {
  mouse.set((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2)
  needPose = true
  aim.style.opacity = '1'
  reposition()
}
function idleAim() {
  mouse.set(0, 0)
  reposition()
  aim.style.opacity = '1'
  needPose = true
}
function setZoom(value) {
  zoomGoal = value
  $('zoomTouch').classList.toggle('active', !!value)
}
function reset() {
  firstShotFrame = false
  clearFX()
  resetPhysics(npc, armed)
  magazines.forEach((m, i) => (magazines[i] = weapons[i].capacity))
  setCamera(false)
  loaded()
  hideInfo()
  bullets.forEach((b) => {
    b.o.removeFromParent()
    b.o.material.dispose()
  })
  bullets.length = 0
  player.set(0, 1.64, 5)
  shotAge = 10
  t = 0
  step = walk = motion = elapsed = 0
  keys.clear()
  stick.set(0, 0)
  idleAim()
  setZoom(0)
  zoom = 0
  setPaused(false)
  dirty = true
  notify('Cenário reiniciado', 1.04)
}
function setPaused(p) {
  paused = p
  $('paused').style.display = p ? 'flex' : 'none'
  $('pause').innerHTML = p
    ? '<svg viewBox="0 0 20 20"><path d="M6 3l11 7-11 7Z"/></svg>'
    : '<svg viewBox="0 0 20 20"><path d="M5 4h3v12H5zm7 0h3v12h-3Z"/></svg>'
  $('pause').setAttribute('aria-label', p ? 'Continuar' : 'Pausar')
  $('pause').title = (p ? 'Continuar' : 'Pausar') + ' (Espaço)'
  if (p) {
    held = false
    firePointer = null
    $('fireTouch').classList.remove('active')
    keys.clear()
    $('toast').style.display = 'none'
    toastEnd = 0
  }
  needPose = true
}
function stepOnce() {
  if (!paused || modal.open) return
  tick(dt)
  firstShotFrame = false
  dirty = true
}
function rate(s) {
  speed = s
  rates.forEach((el) => el.setAttribute('aria-pressed', String(+el.dataset.speed === speed)))
  setPaused(false)
}
function setPhysics() {
  gravity = +$('gravity').value
  force = +$('force').value
  $('gravityVal').textContent = oneDecimal(gravity) + ' m/s²'
  $('forceVal').textContent = oneDecimal(force) + '×'
  sim.gravity.set(0, -gravity, 0)
  if (!$('data').checked) hideInfo()
}
function options(tab) {
  held = false
  firePointer = null
  $('fireTouch').classList.remove('active')
  pointer = null
  keys.clear()
  setZoom(0)
  idleAim()
  $('options').hidden = tab !== 'options'
  $('guide').hidden = tab !== 'guide'
  modal.showModal()
  modal.scrollTop = 0
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    notify('Tela cheia indisponível neste navegador')
  }
}
function changeSound() {
  const on = toggleSound()
  $('sound').setAttribute('aria-pressed', String(on))
  $('sound').setAttribute('aria-label', on ? 'Desativar som' : 'Ativar som')
  if (on) {
    enableSound()
    sound('click')
  }
}
function firingPoint(node) {
  // Convert view-model coordinates through projection into the world camera.
  const p = node.getWorldPosition(v()),
    depth = -p.z
  p.project(view)
  return p
    .unproject(camera)
    .sub(camera.position)
    .normalize()
    .multiplyScalar(depth * 0.64)
    .add(camera.position)
}
function shoot(automatic = false) {
  const gun = weapons[weapon]
  if (!readyToPlay || modal.open || shotAge < gun.gap || reload > 0) return
  enableSound()
  if (!ammo) {
    held = false
    reloadWeapon()
    return
  }
  updateView(0)
  ray.setFromCamera(mouse, camera)
  const initial = hitTest(ray),
    end = initial?.point || ray.ray.at(34, v())
  let start = look.free ? ray.ray.at(0.086, v()) : firingPoint(barrelTip)
  if (start.distanceTo(camera.position) > end.distanceTo(camera.position) - 0.12)
    start = ray.ray.at(0.035, v())
  const forward = end.clone().sub(start).normalize()
  const side = v(1, 0, 0).applyQuaternion(camera.quaternion)
  const up = v(0, 1, 0).applyQuaternion(camera.quaternion)
  for (let i = 0; i < gun.pellets; i++) {
    const dir = forward.clone()
    let spread = i ? 0.017 + (0.039 * i) / gun.pellets : weapon === 1 && shotAge < 0.19 ? 0.008 : 0
    const angle = i * 2.4 + t * 4.8
    dir
      .addScaledVector(side, spread * Math.cos(angle))
      .addScaledVector(up, spread * Math.sin(angle))
      .normalize()
    const o = halo(start.x, start.y, start.z, 0.051, 0.051, 0xffd180, 0.94)
    bullets.push({
      o,
      start,
      pos: start.clone(),
      vel: dir.multiplyScalar(gun.speed),
      speed: gun.speed,
      central: i === 0,
      age: 0,
      gun,
    })
  }
  alertActors(start)
  if (!look.free) eject(firingPoint(shellOrigin), start)
  sound(gun.sound)
  ammo--
  drawAmmo()
  shotAge = 0
  firstShotFrame = !automatic
  motion = Math.max(motion, 0.5)
  kick = 0
  blast = 1
  dirty = true
  if (!ammo && !paused) notify('R para recarregar', 2.25)
  if (paused) stepOnce()
}
function updateProjectiles(delta) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i],
      prev = b.pos.clone()
    b.age += delta
    b.vel.y -= gravity * delta
    b.pos.addScaledVector(b.vel, delta)
    b.o.position.copy(b.pos)
    const dir = b.vel.clone().normalize()
    sweep.set(prev, dir)
    sweep.far = b.pos.distanceTo(prev) + 0.001
    const h = hitTest(sweep)
    if ($('trace').checked) streak(prev, h?.point || b.pos, 0.28)
    if (h) {
      const first = applyHit(h, dir, force * b.gun.force, b.gun.damage, b.gun, b.central)
      sparks(h)
      const surface = h.object.material.userData.surface
      sound(h.obj?.cylinder || surface === 'steel' ? 'metal' : surface === 'wood' ? 'wood' : 'hit')
      if (h.obj) {
        aim.classList.remove('struck')
        void aim.offsetWidth
        aim.classList.add('struck')
        motion = gravity < 4 ? 6 : 3.3
        dirty = true
      }
      if (b.gun.pellets === 1 || h.obj?.target || !infoEnd) showInfo(h, b)
      if (first && downCount() === 3 && !paused) notify('3 alvos derrubados · Reinicie para repetir', 3)
    }
    if (h || b.age > 0.24) {
      b.o.removeFromParent()
      b.o.material.dispose()
      bullets.splice(i, 1)
    }
  }
}
function tick(delta) {
  t += delta
  shotAge += delta
  if (reload > 0) {
    reload -= delta
    if (reload <= 0) loaded()
  }
  const forward = +keys.has('KeyW') - keys.has('KeyS') - stick.y,
    right = +keys.has('KeyD') - keys.has('KeyA') + stick.x
  const n = Math.max(1, Math.hypot(forward, right)),
    dx = (delta * 2.7) / n
  if (!look.free) {
    const pan = Math.atan2(player.x, Math.max(2.9, player.z + 2.9)) * 0.88
    const yaw = pan + look.yaw
    const moveX = right * Math.cos(yaw) - forward * Math.sin(yaw)
    const moveZ = -right * Math.sin(yaw) - forward * Math.cos(yaw)
    player.x += moveX * dx
    player.z += moveZ * dx
    resolvePlayerCollision(player)
    walk = mix(walk, Math.min(1, Math.hypot(forward, right)), 1 - Math.exp(-delta * 14))
    step += walk * delta * 9
  } else walk = 0
  if (held && weapon === 1 && !paused && ammo > 0 && shotAge >= weapons[weapon].gap) shoot(true)
  if (npc) updateActors(delta)
  updateFX(delta, gravity)
  updateProjectiles(delta)
  if (motion > 0 || targets.some((a) => a.human && a.fallen && a.hp > 0 && !a.ground)) {
    stepPhysics(delta)
    motion = Math.max(0, motion - delta)
    if (
      motion <= 0 &&
      sim.bodies.some((b) => b.invMass > 0 && b.sleepState !== 2 && b.velocity.lengthSquared() > 0.06)
    )
      motion = 0.5
    if (shotAge > 0.011) dirty = true
  }
}
function setCamera(free) {
  if (free) {
    eyes.copy(camera.position)
    look.yaw = camera.rotation.y
    look.pitch = camera.rotation.x
  } else {
    look.pitch = 0
    look.yaw = 0
  }
  look.fov = 1
  look.free = free
  hero.visible = !free
  $('camera').setAttribute('aria-pressed', String(free))
  $('camera').querySelector('span').textContent = free ? 'Livre' : 'Câmera'
  setZoom(0)
  zoom = 0
  needPose = true
  held = false
  firePointer = null
  $('fireTouch').classList.remove('active')
  idleAim()
}
function toggleCamera() {
  setCamera(!look.free)
  if (!paused) notify(look.free ? 'Câmera livre · Arraste para girar' : 'Câmera no ombro', 1.45)
}
function turn(dx, dy) {
  look.yaw += dx
  look.pitch = clamp(look.pitch + dy, -1.42, 1.36)
  needPose = true
}
function moveCamera(d) {
  if (modal.open || document.hidden) return
  const horizontal = +keys.has('ArrowLeft') - keys.has('ArrowRight')
  const vertical = +keys.has('ArrowUp') - keys.has('ArrowDown')
  if (horizontal || vertical) turn(d * horizontal * 1.58, d * vertical * 1.27)
  if (!look.free) return
  const x = +keys.has('KeyD') - keys.has('KeyA') + stick.x
  const y = +keys.has('KeyE') - keys.has('KeyX')
  const z = +keys.has('KeyS') - keys.has('KeyW') + stick.y
  if (x || y || z) {
    const delta = v(x, 0, z).applyEuler(new T.Euler(look.pitch, look.yaw, 0, 'YXZ'))
    delta.y += y
    eyes.addScaledVector(delta.clampLength(0, 1), 3.27 * d)
    eyes.clamp(v(-7.11, 0.22, -8.8), v(7.11, 6.66, 9.12))
    needPose = true
  }
}
function updateView(delta) {
  zoom = mix(zoom, zoomGoal, 1 - Math.exp(-delta * 15))
  const load = Math.sin((reload / weapons[weapon].load) * Math.PI)
  kick = weapons[weapon].kick * Math.min(1, shotAge * 48) * Math.exp(-Math.max(0, shotAge - 0.023) * 12)
  blast = clamp(1 - shotAge / 0.064, 0, 1)
  const shake = kick * Math.sin(shotAge * 82)
  const portrait = clamp((1.34 - aspect) / 0.87, 0, 1)
  camera.fov = clamp((49 + portrait * 30) * (1 - 0.34 * zoom) * look.fov - kick * 0.47, 19, 99)
  camera.position.copy(player)
  camera.position.z += portrait * clamp(0.63 / aspect - 1, 0, 1.45) * 1.63
  camera.position.y += Math.sin(step * 2) * 0.018 * walk
  camera.position.x += Math.cos(step) * 0.025 * walk
  const pan = Math.atan2(player.x, Math.max(2.9, player.z + 2.9)) * 0.88
  const tilt = Math.atan2(1.343 - player.y, Math.max(1.2, Math.hypot(player.x, camera.position.z)))
  if (look.free) camera.position.copy(eyes)
  camera.rotation.set(
    (look.free ? 0 : tilt) + look.pitch + 0.017 * kick + 0.003 * shake - zoom * mouse.y * 0.145,
    (look.free ? 0 : pan) + look.yaw - 0.005 * shake - zoom * mouse.x * 0.145 * aspect,
    shake * 0.004,
    'YXZ',
  )
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  dust(t)
  const ax = Math.atan(mouse.x * aspect * Math.tan((camera.fov * Math.PI) / 360)),
    ay = Math.atan(mouse.y * Math.tan((camera.fov * Math.PI) / 360))
  pose(aspect, zoom, ax, ay, kick, load, walk, step, t, blast)
  showMeters()
  flash(blast, look.free ? camera.position : firingPoint(barrelTip))
  aim.style.transform = 'scale(' + (1 + kick * 0.7 - zoom * 0.16) + ')'
}
function frame(now) {
  requestAnimationFrame(frame)
  let delta = last > 0 ? clamp((now - last) / 1000, 0, 0.14) : 0
  last = now
  moveCamera(delta)
  if (toastEnd > 0 && now >= toastEnd) {
    $('toast').style.display = 'none'
    toastEnd = 0
  }
  if (infoEnd > 0 && now >= infoEnd && !pausedGame()) hideInfo()
  if (pausedGame() && !dirty && !needPose) return
  if (!pausedGame()) {
    elapsed += firstShotFrame ? Math.min(delta * speed, 0.025) : delta * speed
    firstShotFrame = false
    while (elapsed >= dt) {
      tick(dt)
      elapsed -= dt
    }
  }
  const moving =
    motion > 0 ||
    targets.some((a) => a.human && a.hp > 0 && (a.fallen || armed)) ||
    reload > 0 ||
    walk > 0.02 ||
    (zoom !== zoomGoal && Math.abs(zoom - zoomGoal) > 0.003)
  if (delta > 0.057) slowFrames = Math.min(slowFrames + 1, 19)
  else if (delta < 0.032) slowFrames = Math.max(0, slowFrames - 1)
  if (slowFrames > 4 && !moving && !needPose && !dirty && !lowRes && !pausedGame() && shotAge > 4.4)
    return
  const lower = slowFrames > 4 && moving && !pausedGame() && fullRes * fullRes * width * height > 395000
  if (lowRes !== lower) {
    lowRes = lower
    renderer.setPixelRatio(lowRes ? Math.sqrt(395000 / width / height) : fullRes)
  }
  updateView(pausedGame() ? 0 : delta)
  render(dirty || (npc && !pausedGame()))
  dirty = false
  needPose = false
}
function controls() {
  const on = (id, fn) =>
    $(id).addEventListener('click', (e) => {
      fn(e)
      e.currentTarget.blur()
    })
  for (const name of modes) on(name, () => mode(name))
  on('weapon', () => changeWeapon((weapon + 1) % weapons.length))
  on('camera', toggleCamera)
  on('step', stepOnce)
  on('pause', () => setPaused(!paused))
  on('continue', () => setPaused(false))
  rates.forEach(
    (el) =>
      (el.onclick = () => {
        rate(+el.dataset.speed)
        el.blur()
      }),
  )
  on('reset', reset)
  on('settings', () => options('options'))
  on('help', () => options('guide'))
  on('close', () => modal.close())
  on('back', () => modal.close())
  on('restore', () => {
    $('gravity').value = 9.8
    $('force').value = 1
    $('trace').checked = $('data').checked = true
    setPhysics()
  })
  for (let id of ['force', 'gravity', 'trace', 'data']) $(id).oninput = setPhysics
  modal.addEventListener('click', (e) => {
    if (e.target !== modal) return
    let r = modal.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      modal.close()
  })
  on('sound', changeSound)
  on('screen', fullscreen)
  on('reloadTouch', reloadWeapon)
  on('zoomTouch', () => setZoom(1 - zoomGoal))
  const fireBtn = $('fireTouch')
  function stopFire() {
    firePointer = null
    held = false
    fireBtn.classList.remove('active')
  }
  fireBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (modal.open || firePointer !== null) return
    firePointer = e.pointerId
    try {
      fireBtn.setPointerCapture(e.pointerId)
    } catch {}
    fireBtn.classList.add('active')
    idleAim()
    held = !paused
    shoot()
  })
  const endFire = (e) => {
    if (firePointer === e.pointerId) stopFire()
  }
  window.addEventListener('pointerup', endFire)
  window.addEventListener('pointercancel', endFire)
  fireBtn.addEventListener('lostpointercapture', endFire)
  fireBtn.addEventListener('contextmenu', (e) => e.preventDefault())
  if (!document.fullscreenEnabled) $('screen').hidden = true
  game.addEventListener('contextmenu', (e) => e.preventDefault())
  game.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      look.fov = clamp(look.fov * Math.exp(e.deltaY * 0.001), 0.55, 1.35)
      needPose = true
    },
    { passive: false },
  )
  game.addEventListener('mousedown', (e) => {
    if (e.button === 0 && !modal.open) {
      moveAim(e)
      held = !paused
      shoot()
    }
  })
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) held = false
  })
  game.addEventListener('pointerdown', (e) => {
    if (modal.open) return
    if (e.pointerType !== 'touch' && e.button === 0) return
    if (e.pointerType === 'touch') {
      e.preventDefault()
      idleAim()
    }
    if (pointer) return
    pointer = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      touch: e.pointerType === 'touch',
      drag: false,
    }
    game.setPointerCapture(e.pointerId)
    if (!pointer.touch && e.button === 2) {
      moveAim(e)
      setZoom(1)
    }
  })
  game.addEventListener('pointermove', (e) => {
    if (pointer && e.pointerId === pointer.id) {
      const dx = e.clientX - pointer.x,
        dy = e.clientY - pointer.y
      if (!pointer.drag && Math.hypot(dx, dy) < 6) return
      pointer.drag = true
      pointer.x = e.clientX
      pointer.y = e.clientY
      if (!pointer.touch) setZoom(0)
      turn((-dx * 3.4) / width, (-dy * 2.1) / height)
      idleAim()
    } else if (!pausedGame() && e.pointerType !== 'touch') moveAim(e)
  })
  game.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && !pausedGame() && !pointer) idleAim()
  })
  function release(e) {
    if (!pointer || pointer.id !== e.pointerId) return
    if (!pointer.touch) {
      held = false
      if (pointer.drag) moveAim(e)
      setZoom(0)
    }
    pointer = null
  }
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', release)
  const control = $('stick')
  function drag(e) {
    const rect = control.getBoundingClientRect()
    let r = rect.width * 0.32
    stick
      .set(
        (e.clientX - (rect.left + rect.width / 2)) / r,
        (e.clientY - (rect.top + rect.height / 2)) / r,
      )
      .clampLength(0, 1)
    control.firstChild.style.transform = 'translate(' + stick.x * r + 'px,' + stick.y * r + 'px)'
  }
  control.onpointerdown = (e) => {
    control.setPointerCapture(e.pointerId)
    drag(e)
  }
  control.onpointermove = (e) => {
    if (control.hasPointerCapture(e.pointerId)) drag(e)
  }
  control.onlostpointercapture = () => {
    stick.set(0, 0)
    control.firstChild.style.transform = 'none'
  }
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || modal.open || e.repeat) return
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.code))
      e.preventDefault()
    keys.add(e.code)
    switch (e.code) {
      case 'KeyC':
        toggleCamera()
        break
      case 'Home':
        setCamera(false)
        break
      case 'KeyN':
        mode(armed ? 'dummies' : npc ? 'armed' : 'people')
        break
      case 'KeyQ':
        changeWeapon((weapon + 1) % weapons.length)
        break
      case 'Digit4':
      case 'Digit5':
      case 'Digit6':
        changeWeapon(Number(e.code.at(-1)) - 4)
        break
      case 'Period':
        stepOnce()
        break
      case 'KeyT':
        reset()
        break
      case 'KeyH':
        options('guide')
        break
      case 'KeyP':
        options('options')
        break
      case 'KeyF':
        fullscreen()
        break
      case 'KeyM':
        changeSound()
        break
      case 'KeyR':
        reloadWeapon()
        break
      case 'Space':
        setPaused(!paused)
        break
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
        rate([0.1, 0.5, 1][+e.code.at(-1) - 1])
        break
      case 'Enter':
        if (!(e.target instanceof HTMLButtonElement)) shoot()
        break
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => {
    stopFire()
    pointer = null
    setZoom(0)
    keys.clear()
  })
  window.addEventListener('resize', () => {
    size()
    dirty = true
  })
}
async function start() {
  await Promise.all([ready, document.fonts.load('800 100px Cond'), document.fonts.ready])
  makeHangar()
  createPlayer()
  initPhysics(land)
  createMeters()
  resetPhysics(npc, armed)
  controls()
  setPhysics()
  size()
  loaded()
  updateView(0)
  render(true)
  readyToPlay = true
  dirty = false
  $('loading').style.opacity = '0'
  requestAnimationFrame(frame)
}
start().catch((e) => {
  console.error(e)
  $('loadtext').textContent = 'Não foi possível iniciar o 3D.'
})
