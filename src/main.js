import {
  T,
  v,
  camera,
  renderer,
  render,
  ready,
  flash,
  clamp,
  mix,
  hero,
  warm,
  sceneFX,
} from './engine.js'
import { makeHangar } from './hangar.js'
import { makeYard } from './yard.js'
import { here } from './place.js'
import {
  initPhysics,
  sim,
  stepPhysics,
  resetPhysics,
  moveTo,
  hitTest,
  applyHit,
  downCount,
  targets,
  alertActors,
  updateActors,
  resolvePlayerCollision,
  dropPlayer,
  dismissPlayer,
  limber,
} from './physics.js'
import { deploy, recall, stepSquad, shotHeard, squad, enlist } from './enemy.js'
import { me, resetVitals, heal, showVitals } from './vitals.js'
import {
  pose,
  selectWeapon,
  createPlayer,
  showPlayer,
  cadence,
  sink,
  wrap,
  barrelTip,
  shellOrigin,
  heldWeapon,
  startFall,
  endFall,
  fold,
} from './player.js'
import { createPacer, pace, LEVELS } from './quality.js'
import { showMenu, initMenu, menuOpen, describeMode, MODES } from './menu.js'
import { orbit, facing, resetShoulder } from './shoulder.js'
import {
  sights,
  stepSights,
  restSights,
  kickSights,
  pullDown,
  within,
  pellet,
  radius,
} from './sights.js'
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
  bleed,
  setBlood,
  glow,
  dim,
  samples,
  fume,
} from './effects.js'

import { weapons, fade, hot } from './arsenal.js'
import {
  bag,
  initWorkshop,
  openWorkshop,
  closeWorkshop,
  drawWorkshop,
  workshopOpen,
} from './workshop.js'
import { actorState } from './people.js'
import { trainees } from './lastStand.js'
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
  quality = 'auto',
  drew = false,
  slowFrames = 0
const pacer = createPacer()
const keys = new Set(),
  stick = new T.Vector2(),
  centre = new T.Vector2(),
  player = v(0, 1.64, 5)
const bullets = [],
  ray = new T.Raycaster(),
  sweep = new T.Raycaster(),
  dt = 1 / 120
let infoEnd = 0,
  toastEnd = 0,
  needPose = true,
  firstShotFrame = false
let hangar,
  yard,
  training = 'people',
  npc = true,
  armed = false,
  weapon = 0,
  held = false,
  firePointer = null,
  pointer = null
const magazines = weapons.map((g) => g.capacity),
  // How hot each barrel is, from 0 to 1.
  heats = weapons.map(() => 0)
weapons[0].icon = document.querySelector('.pistol').innerHTML
const eyes = v(),
  look = { free: false, pitch: 0, yaw: 0, fov: 1, distance: 2.6 }
// The figure on screen. `raise` keeps the weapon up for a moment after a
// shot, `aimed` blends the pose, `stance` is where the player is looking
// even while the free camera is away.
const WALK = 2.7,
  AIM_WALK = 1.75,
  RUN = 4.7,
  CROUCH = 1.35,
  READY = 1.3,
  // Crouched behind cover it is only the shot itself.
  READY_LOW = 0.17
const stance = { yaw: 0, pitch: 0 },
  pivot = v(),
  target = v(),
  sway = new T.Vector2()
let aimed = 0,
  raise = 0,
  queued = false,
  bodyYaw = 0,
  heading = 0,
  shuffle = 0,
  sensitivity = 1,
  // Only in the yard. The first of each pair is what was asked for.
  crouched = false,
  duck = 0,
  hurried = false,
  sprint = 0,
  // The attack only runs after "Jogar". `fall` is the player going down.
  fighting = false,
  fall = null,
  flinch = 0,
  // What is left of changing the weapon, in seconds. `rush` is how fast the
  // player was running when the weapon started to come up.
  swap = 0,
  rush = 0,
  rising = false,
  // From 0 to 1 as the eye gets to the scope.
  lens = 0,
  fumes = 0
me.at = player
// `lockWorks` is null until the browser answers the first request.
let locked = false,
  lockWorks = null,
  resumeLock = false,
  lockTries = 0,
  freedAt = 0
const steering = () => locked || lockWorks === false
const oneDecimal = (x) => x.toFixed(1).replace('.', ',')
const finger = matchMedia('(pointer: coarse)')
// Under attack nothing moves until the mouse is back on the camera.
const unready = () => fighting && !fall && !menuOpen() && !steering() && !finger.matches
const pausedGame = () =>
  paused || modal.open || document.hidden || menuOpen() === 'pause' || workshopOpen() || unready()
function size() {
  width = innerWidth
  height = innerHeight
  aspect = width / height
  fullRes = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(2580000 / (width * height)))
  renderer.setSize(width, height, false)
  setResolution()
  camera.aspect = aspect
  needPose = true
}
const leastShare = () => Math.min(1, Math.sqrt(395000 / (width * height)) / fullRes)
// While paused there is no hurry, so the automatic picture is always sharp.
function setResolution() {
  const share =
    quality === 'auto' ? (pausedGame() ? 1 : pacer.share) : Math.max(leastShare(), LEVELS[quality])
  if (renderer.getPixelRatio() !== fullRes * share) renderer.setPixelRatio(fullRes * share)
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
    swap = announce ? weapons[id].swap : 0
    queued = false
    lens = 0
  }
  weapon = id
  restSights()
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
// All of the weapons are at hand in the training. In the attack the player
// brings the pistol and one more.
const carried = () => (here.open ? [0, bag.long] : [...weapons.keys()])
function nextWeapon() {
  const list = carried()
  changeWeapon(list[(list.indexOf(weapon) + 1) % list.length])
}
function takeWeapon(id) {
  if (carried().includes(id)) changeWeapon(id)
  else notify(weapons[id].title + ' ficou no Arsenal', 1.4)
}
// What was done in the arsenal reaches the hands. A smaller magazine keeps
// what fits in it.
function equipped() {
  weapons.forEach(({ capacity }, i) => (magazines[i] = Math.min(magazines[i], capacity)))
  ammo = Math.min(ammo, weapons[weapon].capacity)
  changeWeapon(carried().includes(weapon) ? weapon : bag.long, false)
}
// Who is on the scene. In the yard they come and go, see enemy.js.
function cast() {
  npc = here !== hangar || training !== 'dummies'
  armed = here === hangar && training === 'armed'
}
// The yard is only built when someone first looks at it.
function travel(id) {
  const first = id === 'attack' && !yard
  if (first) {
    yard = makeYard()
    warm(enlist())
  }
  const to = id === 'attack' ? yard : hangar
  if (here === to) return
  clearAttack()
  moveTo(to, to === hangar)
  cast()
  setBlood(to === yard)
  document.body.classList.toggle('outside', to === yard)
  $('spot').textContent = here.name
  if (!carried().includes(weapon)) changeWeapon(bag.long, false)
  reset()
  if (first) limber()
}
function mode(id) {
  if (training === id || here !== hangar) return
  training = id
  cast()
  describeMode(id)
  reset()
  notify(MODES[id].name, 1.35)
}
function meterOf(a) {
  if (a.meter) return a.meter
  const el = document.createElement('div')
  el.className = 'life'
  el.innerHTML = '<em></em><div><i><b></b></i><span></span></div>'
  $('health').appendChild(el)
  metered.push(a)
  return (a.meter = el)
}
const metered = []
function showMeters() {
  for (const a of metered) if (!targets.includes(a)) a.meter.hidden = true
  for (const a of targets) {
    if (a.bare) continue
    const tag = meterOf(a)
    // Attackers only show theirs for a moment after being hit.
    if (!npc || !a.hp || (here.open && (a.since > 2.6 || a.hp === 100))) {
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
  if (pausedGame() || fall || reload > 0) return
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
function setZoom(value) {
  zoomGoal = value
  $('zoomTouch').classList.toggle('active', !!value)
}
function clearAttack() {
  recall()
  dismissPlayer()
  endFall()
  fall = null
  flinch = 0
  resetVitals()
}
function reset() {
  firstShotFrame = false
  clearAttack()
  clearFX()
  resetPhysics(npc, armed)
  magazines.forEach((m, i) => (magazines[i] = weapons[i].capacity))
  heats.fill(0)
  swap = lens = 0
  loaded()
  hideInfo()
  bullets.forEach((b) => dim(b.o))
  bullets.length = 0
  player.copy(here.start)
  setCamera(false)
  frameScene()
  shotAge = 10
  t = 0
  step = walk = motion = elapsed = 0
  keys.clear()
  stick.set(0, 0)
  setZoom(0)
  zoom = 0
  setPaused(false)
  dirty = true
  if (fighting) deploy(me, enemyDown)
  countDown()
  notify('Cenário reiniciado', 1.04)
}
function countDown() {
  $('down').textContent = squad.active ? squad.down : 0
}
function enemyDown(a, gone, yields) {
  countDown()
  if (gone) notify('Um inimigo fugiu desarmado', 1.8)
  else if (yields) notify('Um inimigo desistiu', 1.6)
}
// The last bullet decides how the player falls. The camera stays with them.
me.onFall = (hit, direction) => {
  const pace = v(-Math.sin(heading), 0, -Math.cos(heading)).multiplyScalar(walk)
  const held = heldWeapon()
  setZoom(0)
  letGo()
  setCrouch(false)
  reload = 0
  startFall()
  const body = dropPlayer({ at: player, yaw: bodyYaw, duck: low() / 0.53, pace, held, hit, direction })
  bleed(hit.point, direction)
  fall = { body, t: 0, over: false }
  motion = 6
  dirty = true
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
    held = queued = false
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
function setQuality(level) {
  quality = level
  for (const el of document.getElementsByName('quality')) el.checked = el.value === level
  dirty = true
}
function setPhysics() {
  gravity = +$('gravity').value
  force = +$('force').value
  $('gravityVal').textContent = oneDecimal(gravity) + ' m/s²'
  $('forceVal').textContent = oneDecimal(force) + '×'
  sensitivity = +$('sensitivity').value
  $('sensitivityVal').textContent = oneDecimal(sensitivity) + '×'
  sim.gravity.set(0, -gravity, 0)
  if (!$('data').checked) hideInfo()
}
function options(tab) {
  letGo()
  resumeLock = locked
  if (locked) document.exitPointerLock()
  $('options').hidden = tab !== 'options'
  $('guide').hidden = tab !== 'guide'
  modal.showModal()
  modal.scrollTop = 0
}
// Lets go of everything the player was holding down.
function letGo() {
  held = queued = false
  firePointer = null
  $('fireTouch').classList.remove('active')
  pointer = null
  keys.clear()
  setZoom(0)
}
function openMenu(kind) {
  letGo()
  showMenu(kind)
  if (locked) document.exitPointerLock()
  dirty = true
}
function closeMenu() {
  showMenu(null)
  last = 0
  needPose = true
  // A finger has no pointer to hand over.
  if (!finger.matches) capture()
}
function play() {
  enableSound()
  fighting = here === yard
  reset()
  notify(here === yard ? here.name : 'Galpão 07 · ' + $('where').textContent, 1.35)
  closeMenu()
}
function leave() {
  fighting = false
  reset()
  openMenu('title')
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
const low = () => sink(duck, aimed, walk)
// A hot barrel makes the hand slower too.
const gap = () => weapons[weapon].gap * (1 + 0.6 * hot(heats[weapon]))
// A bipod only helps with the knee on the ground.
const braced = () => (duck > 0.5 && walk < 0.15 ? (weapons[weapon].brace ?? 1) : 1)
const scoping = () =>
  !!weapons[weapon].scope && zoomGoal > 0 && !look.free && !fall && aimed > 0.8 && !swap && reload <= 0
// How much smaller everything the hand does gets while looking through it.
const glass = () => mix(1, 1 / (weapons[weapon].scope || 1), lens)
const worldPoint = (node) => node.getWorldPosition(v())
// The barrel can poke through a crate the player is leaning on, or the
// target can be closer than the muzzle. Fire from the chest in both cases.
function muzzle(end) {
  const tip = worldPoint(barrelTip),
    chest = v(player.x, 1.45 - low(), player.z)
  const reach = tip.distanceTo(chest)
  if (end.distanceTo(chest) < reach + 0.05) return chest
  sweep.set(chest, tip.clone().sub(chest).normalize())
  sweep.far = reach
  return hitTest(sweep) ? chest : tip
}
// The free camera is for watching, so there the shot stays exact.
const realAim = () => $('realAim').checked && !look.free
// Leaves the ray on some point of the circle and returns what it finds. When
// someone fills nearly all of the circle and the draw still goes past them, it
// feels like the game cheated, so that one counts as well.
function chance(side, up) {
  const ahead = ray.ray.direction.clone()
  const at = ([off, angle]) => {
    ray.ray.direction
      .copy(ahead)
      .addScaledVector(side, off * Math.cos(angle))
      .addScaledVector(up, off * Math.sin(angle))
      .normalize()
    return hitTest(ray)
  }
  const drawn = within(sights.cone),
    hit = at(drawn)
  if (hit?.obj?.target) return hit
  let misses = 0
  for (let i = 0; i < 8 && misses < 2; i++)
    if (!at([0.85 * sights.cone, (i * Math.PI) / 4])?.obj?.target) misses++
  const middle = misses < 2 && at([0, 0])
  return middle && middle.obj?.target ? middle : at(drawn)
}
function shoot(automatic = false) {
  const gun = weapons[weapon]
  if (!readyToPlay || modal.open || fall || unready() || shotAge < gap() || reload > 0) return
  enableSound()
  if (!ammo) {
    held = false
    reloadWeapon()
    return
  }
  if (!look.free) {
    raise = crouched ? READY_LOW : READY
    if (paused) {
      aimed = 1
      swap = 0
      bodyYaw = look.yaw
    } else if (aimed < 0.8 || swap > 0) {
      // Bring the weapon up first. The shot follows a few frames later.
      queued = !automatic
      needPose = true
      return
    }
  }
  updateView(0)
  ray.setFromCamera(centre, camera)
  // Nothing between the camera and the player's shoulder can be hit.
  if (!look.free) ray.ray.origin.copy(pivot)
  const side = v(1, 0, 0).applyQuaternion(camera.quaternion)
  const up = v(0, 1, 0).applyQuaternion(camera.quaternion)
  const real = realAim(),
    initial = real && gun.pellets === 1 ? chance(side, up) : hitTest(ray),
    end = initial?.point || ray.ray.at(here.reach, v())
  const start = look.free ? ray.ray.at(0.086, v()) : muzzle(end)
  const forward = end.clone().sub(start).normalize()
  // The sights are set for that distance, or the drop would leave the circle.
  if (real) {
    forward.y += (gravity * end.distanceTo(start)) / (2 * gun.speed ** 2)
    forward.normalize()
  }
  const turned = Math.random() * 6.3
  for (let i = 0; i < gun.pellets; i++) {
    const dir = forward.clone()
    let spread = i ? 0.017 + (0.039 * i) / gun.pellets : gun.auto && shotAge < 0.19 ? 0.008 : 0,
      angle = i * 2.4 + t * 4.8
    if (real) [spread, angle] = gun.pellets > 1 ? pellet(sights.cone, i, gun.pellets, turned) : [0, 0]
    dir
      .addScaledVector(side, spread * Math.cos(angle))
      .addScaledVector(up, spread * Math.sin(angle))
      .normalize()
    const o = glow(start.x, start.y, start.z, 0.051, 0.051, 0xffd180, 0.94)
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
  if (real) kickSights(gun.hold, braced())
  heats[weapon] = Math.min(1, heats[weapon] + gun.heat)
  alertActors(start)
  shotHeard(start, forward, gun.loud)
  if (!look.free) eject(worldPoint(shellOrigin), start, bodyYaw)
  sound(gun.sound, gun.force)
  if (gun.rack && gun.sound !== 'pump') sound('rack')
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
      const left = fade(b.gun, b.start.distanceTo(h.point)),
        push = force * b.gun.force * mix(0.4, 1, left)
      const first = applyHit(h, dir, push, b.gun.damage * left, b.gun, b.central)
      sparks(h)
      if (h.obj?.target?.human) bleed(h.point, dir)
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
      if (first && !here.open && downCount() === 3 && !paused)
        notify('3 alvos derrubados · Reinicie para repetir', 3)
    }
    if (h || b.age > here.flight) {
      dim(b.o)
      bullets.splice(i, 1)
    }
  }
}
function smoulder(delta) {
  const amount = hot(heats[weapon])
  if (!amount || look.free) return
  fumes += delta * (6 + 12 * amount)
  while (fumes >= 1) {
    fumes--
    fume(worldPoint(barrelTip), amount)
  }
}
function tick(delta) {
  t += delta
  shotAge += delta
  if (reload > 0) {
    reload -= delta
    if (reload <= 0) loaded()
  }
  swap = Math.max(0, swap - delta)
  weapons.forEach((g, i) => (heats[i] = Math.max(0, heats[i] - g.vent * delta)))
  smoulder(delta)
  const forward = +keys.has('KeyW') - keys.has('KeyS') - stick.y,
    right = +keys.has('KeyD') - keys.has('KeyA') + stick.x
  if (fall) walk = 0
  else if (!look.free) {
    const raising = zoomGoal > 0 || held || queued,
      going = Math.hypot(forward, right) > 0.3
    const hurry = hurried || keys.has('ShiftLeft') || keys.has('ShiftRight')
    const dash = !!here.open && hurry && going && !raising && !reload
    if (dash) {
      setCrouch(false)
      // The weapon comes down at once after a shot.
      raise = 0
    }
    sprint = mix(sprint, +dash, 1 - Math.exp(-delta * 7))
    duck = mix(duck, +crouched, 1 - Math.exp(-delta * 10))
    const top = mix(mix(mix(WALK, AIM_WALK, aimed), RUN, sprint), CROUCH, duck) * weapons[weapon].pace,
      n = Math.max(1, Math.hypot(forward, right)),
      from = player.clone()
    player.x += ((right * Math.cos(look.yaw) - forward * Math.sin(look.yaw)) * delta * top) / n
    player.z += ((-right * Math.sin(look.yaw) - forward * Math.cos(look.yaw)) * delta * top) / n
    resolvePlayerCollision(player)
    // Legs follow the distance really covered, so they stop against a wall.
    const moved = from.sub(player).negate()
    const speed = Math.min(top, moved.length() / delta)
    if (speed > 0.2) heading = Math.atan2(-moved.x, -moved.z)
    walk = mix(walk, speed, 1 - Math.exp(-delta * 12))
  } else walk = 0
  step += cadence(Math.max(walk, shuffle)) * delta
  if (realAim() && !fall) {
    const { hold } = weapons[weapon]
    stepSights(delta, {
      hold,
      raised: aimed,
      ready: aimed > 0.8 && reload <= 0,
      low: duck > 0.5,
      pace: walk,
      since: me.since,
      gentle: finger.matches,
      hot: hot(heats[weapon]),
      brace: braced(),
      // There is no key for it on a phone, so it happens by itself.
      still:
        lens > 0.5 && (finger.matches || hurried || keys.has('ShiftLeft') || keys.has('ShiftRight')),
    })
    look.yaw += sights.drift
    look.pitch = clamp(look.pitch + sights.climb, -1.2, 1.05)
  }
  if (held && weapons[weapon].auto && !paused && ammo > 0 && shotAge >= gap()) shoot(true)
  if (here.open) {
    me.top = 1.8 - 1.22 * low()
    me.pace = walk
    heal(delta)
    if (fall) fall.t += delta
  }
  if (armed) trainees(delta, player)
  if (npc) updateActors(delta)
  if (fighting) stepSquad(delta)
  updateFX(delta, gravity)
  updateProjectiles(delta)
  if (motion > 0 || targets.some((a) => a.collapse || (a.human && a.fallen && a.hp > 0 && !a.ground))) {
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
// Opening view, with the first character under the crosshair.
function frameScene() {
  Object.assign(look, facing(player, here.focus, aspect), { distance: 2.6 })
  bodyYaw = heading = look.yaw
  aimed = raise = shuffle = duck = sprint = 0
  restSights()
  setCrouch(false)
  setHurry(false)
  queued = false
  resetShoulder()
}
function setCrouch(on) {
  crouched = on && !!here.open
  $('duckTouch').classList.toggle('active', crouched)
}
function setHurry(on) {
  hurried = on
  $('runTouch').classList.toggle('active', on)
}
function setCamera(free) {
  if (free && !look.free) eyes.copy(camera.position)
  if (!free && look.free) {
    look.yaw = stance.yaw
    look.pitch = stance.pitch
  }
  look.fov = 1
  look.free = free
  $('camera').setAttribute('aria-pressed', String(free))
  $('camera').querySelector('span').textContent = free ? 'Livre' : 'Câmera'
  setZoom(0)
  zoom = 0
  needPose = true
  held = queued = false
  firePointer = null
  $('fireTouch').classList.remove('active')
}
function recentre() {
  setCamera(false)
  look.yaw = bodyYaw
  look.pitch = -0.04
  look.distance = 2.6
}
function toggleCamera() {
  if (here.open) return
  setCamera(!look.free)
  if (!paused) notify(look.free ? 'Câmera livre · WASD para voar' : 'Câmera no ombro', 1.45)
}
function turn(dx, dy) {
  if (dy < 0) pullDown(-dy)
  look.yaw += dx
  look.pitch = clamp(look.pitch + dy, look.free ? -1.42 : -1.2, look.free ? 1.36 : 1.05)
  needPose = true
}
// Slower while aiming or zoomed in, so small corrections stay easy.
function steer(dx, dy) {
  const k = 0.0022 * sensitivity * (1 - 0.42 * zoom) * (look.free ? look.fov : glass())
  turn(-clamp(dx, -260, 260) * k, -clamp(dy, -260, 260) * k)
}
function showCapture() {
  document.body.classList.toggle('steering', steering())
}
function lockDenied() {
  // A refusal after Esc is only a cooldown. One on the first request means
  // this page can't capture the mouse, so steer with the bare movement.
  if (lockWorks) {
    // It lasts about a second, so ask once more when it is over.
    if (lockTries-- > 0) setTimeout(() => !menuOpen() && !modal.open && requestLock(), 1300)
    return
  }
  lockWorks = false
  showCapture()
}
function capture() {
  lockTries = 1
  requestLock()
}
function requestLock() {
  if (steering()) return
  if (!game.requestPointerLock) return lockDenied()
  try {
    game.requestPointerLock()?.catch?.(lockDenied)
  } catch {
    lockDenied()
  }
}
function moveCamera(d) {
  if (modal.open || document.hidden || menuOpen() || unready()) return
  const horizontal = +keys.has('ArrowLeft') - keys.has('ArrowRight')
  const vertical = +keys.has('ArrowUp') - keys.has('ArrowDown')
  if (horizontal || vertical) turn(d * horizontal * 1.58 * glass(), d * vertical * 1.27 * glass())
  if (!look.free) return
  const x = +keys.has('KeyD') - keys.has('KeyA') + stick.x
  const y = +keys.has('KeyE') - keys.has('KeyX')
  const z = +keys.has('KeyS') - keys.has('KeyW') + stick.y
  if (x || y || z) {
    const delta = v(x, 0, z).applyEuler(new T.Euler(look.pitch, look.yaw, 0, 'YXZ'))
    delta.y += y
    eyes.addScaledVector(delta.clampLength(0, 1), 3.27 * d)
    eyes.clamp(...here.air)
    needPose = true
  }
}
// Behind the title the camera drifts slowly past the player's shoulder.
function titleView(portrait) {
  const drift = Math.sin(t * 0.17)
  camera.fov = 45 + portrait * 22
  const [eye, toward] = here.title
  camera.position.set(eye.x + drift * 0.3, eye.y + 0.05 * Math.sin(t * 0.23), eye.z)
  camera.lookAt(toward.x + drift * 0.12, toward.y, toward.z)
}
// Keeps the chest in view. Returns how far down the camera looks for it.
function followFall(delta) {
  const { x, y, z } = fall.body.parts[1].g.position
  fall.at = v(x, 0, z)
  look.pitch = mix(look.pitch, clamp(look.pitch, -0.6, -0.3), 1 - Math.exp(-delta * 2))
  return clamp(1.1 - y, 0, 1)
}
function updateView(delta) {
  zoom = mix(zoom, zoomGoal, 1 - Math.exp(-delta * 13))
  raise = Math.max(0, raise - delta * speed)
  // Crouched, the player reloads out of sight and only comes up to shoot.
  const hiding = reload > 0 && crouched
  if (hiding) raise = 0
  const gun = weapons[weapon],
    ready = !look.free && !hiding && !fall && !swap && (zoomGoal > 0 || raise > 0 || held || queued)
  if (ready && !rising) rush = sprint
  rising = ready
  // The shot leaves at 0.8, which is what these times are about.
  const lift = 1.61 / (gun.draw + gun.dash * rush)
  aimed = mix(aimed, +ready, 1 - Math.exp(-delta * (ready ? lift : swap ? 16 : crouched ? 12 : 7)))
  if (Math.abs(aimed - +ready) < 0.004) aimed = +ready
  const eye = scoping()
  lens = mix(lens, +eye, 1 - Math.exp(-delta * (eye ? 13 : 24)))
  if (Math.abs(lens - +eye) < 0.004) lens = +eye
  const load = Math.sin((reload / gun.load) * Math.PI)
  kick = gun.kick * Math.min(1, shotAge * 48) * Math.exp(-Math.max(0, shotAge - 0.023) * 12)
  blast = clamp(1 - shotAge / 0.064, 0, 1)
  const shake = kick * Math.sin(shotAge * 82)
  const portrait = clamp((1.34 - aspect) / 0.87, 0, 1)
  sway.set(0, 0)
  if (menuOpen() === 'title') {
    titleView(portrait)
  } else if (look.free) {
    camera.position.copy(eyes)
    camera.fov = (49 + portrait * 30) * (1 - 0.34 * zoom) * look.fov - kick * 0.47
  } else {
    stance.yaw = look.yaw
    stance.pitch = look.pitch
    camera.fov = (49 + portrait * 22) * (1 - 0.22 * zoom) - kick * 0.47
    if (lens) {
      const wide = Math.tan(((49 + portrait * 22) * Math.PI) / 360) / gun.scope
      camera.fov = camera.fov ** (1 - lens) * ((Math.atan(wide) * 360) / Math.PI) ** lens
    }
    const sunk = fall ? followFall(delta) : 0.6 * low()
    // The hands sway and the view goes along, so the circle stays put.
    if (realAim() && !fall) sway.set(sights.x, sights.y)
    pivot.copy(
      orbit(
        camera,
        fall ? fall.at : player,
        look.yaw + sway.x,
        look.pitch + sway.y,
        fall ? 3.1 : mix(look.distance, 1.3, zoom),
        aspect,
        delta,
        sunk,
      ),
    )
    camera.position.y += Math.sin(step * 2) * 0.006 * walk
    // The eye goes to the shoulder, which is where the shots are traced from.
    if (lens) camera.position.lerp(pivot, lens)
  }
  camera.fov = clamp(camera.fov, lens ? 4 : 19, 99)
  // Being hit shakes the view a little.
  flinch = me.since < 0.3 ? 0.014 * Math.sin(me.since * 40) * (1 - me.since / 0.3) : 0
  if (menuOpen() !== 'title')
    camera.rotation.set(
      look.pitch + sway.y + 0.017 * kick + 0.003 * shake + flinch,
      look.yaw + sway.x - 0.005 * shake,
      shake * 0.004 + 0.7 * flinch,
      'YXZ',
    )
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  if (!look.free) target.copy(pivot).addScaledVector(camera.getWorldDirection(v()), 9)
  here.drift(t)
  // Aiming squares the figure with the camera. Otherwise it faces where it
  // walks and the camera is free to circle around it.
  const before = bodyYaw
  if (ready) bodyYaw += wrap(stance.yaw - bodyYaw) * (1 - Math.exp(-delta * 20))
  else if (walk > 0.15) bodyYaw += wrap(heading - bodyYaw) * (1 - Math.exp(-delta * speed * 9))
  if (delta > 0) {
    const spin = Math.min(0.55, (Math.abs(bodyYaw - before) / delta) * 0.3)
    shuffle = mix(shuffle, walk > 0.15 || spin < 0.05 ? 0 : spin, 1 - Math.exp(-delta * 10))
  }
  if (fall) fold(fall.body, fall.t / 0.2)
  else
    pose({
      at: player,
      yaw: bodyYaw,
      look: stance,
      target,
      aim: aimed,
      pace: Math.max(walk, shuffle),
      step,
      heading: walk > 0.15 ? heading : bodyYaw,
      recoil: kick,
      loading: load,
      t,
      blast,
      duck,
      stowed: swap / gun.swap,
    })
  // In a tight corner the camera can end up inside the player's head.
  const { x, z } = camera.position
  showPlayer(look.free || !!fall || (lens < 0.3 && Math.hypot(x - player.x, z - player.z) > 0.36))
  showMeters()
  if (here.open) showVitals(pausedGame() ? 0 : delta, look.yaw)
  flash(blast * Math.min(1, gun.flash), look.free ? camera.position : worldPoint(barrelTip))
  showAim()
}
let shownHeat = 0
function showHeat() {
  const now = Math.round(heats[weapon] * 50) / 50
  if (now === shownHeat) return
  shownHeat = now
  $('heat').style.setProperty('--heat', now)
  $('heat').classList.toggle('high', now > 0.5)
}
// The black around the scope, and the breath left under it.
let shownLens = 0,
  shownAir = 1
function showScope() {
  if (lens !== shownLens) {
    shownLens = lens
    $('scope').style.opacity = clamp((lens - 0.3) / 0.45, 0, 1)
    $('scope').style.visibility = lens > 0.3 ? 'visible' : 'hidden'
    $('scope').style.setProperty('--zoom', weapons[weapon].scope || 1)
  }
  if (!lens) return
  $('breath').hidden = !realAim()
  $('scope').classList.toggle('holding', sights.held)
  if (Math.abs(sights.air - shownAir) < 0.01 && sights.air % 1) return
  shownAir = sights.air
  $('breath').style.setProperty('--air', shownAir)
}
let ring = 0
// The cross marks the exact point. The circle is the size of the real cone,
// but never too small to be seen.
function showAim() {
  const real = realAim()
  aim.classList.toggle('real', real)
  aim.classList.toggle('glass', lens > 0.5)
  showHeat()
  showScope()
  if (!real) {
    aim.style.opacity = fall ? 0 : look.free ? 1 : 0.5 + 0.5 * aimed
    aim.style.transform = 'scale(' + (1 + kick * 0.7 - zoom * 0.16) + ')'
    return
  }
  // With the weapon down only a small mark is left, to know where to look.
  aim.style.opacity = fall ? 0 : 0.4 + 0.6 * aimed
  aim.style.transform = ''
  const size = Math.max(3.5, aimed * radius(sights.cone, camera.fov, height))
  if (Math.abs(size - ring) < 0.2) return
  ring = size
  for (const c of $('ring').children) c.setAttribute('r', size.toFixed(1))
}
function frame(now) {
  requestAnimationFrame(frame)
  // Nobody is playing behind the title, so half the frames are enough.
  const title = menuOpen() === 'title'
  if (title && now - last < 28 && !dirty && !workshopOpen()) return
  let delta = last > 0 ? clamp((now - last) / 1000, 0, 0.14) : 0
  last = now
  const timed = drew && !pausedGame() && !title
  drew = false
  moveCamera(delta)
  if (toastEnd > 0 && now >= toastEnd) {
    $('toast').style.display = 'none'
    toastEnd = 0
  }
  if (infoEnd > 0 && now >= infoEnd && !pausedGame()) hideInfo()
  if (workshopOpen()) {
    setResolution()
    drawWorkshop(delta)
    return
  }
  if (pausedGame() && !dirty && !needPose) return
  if (queued && aimed >= 0.8) {
    queued = false
    shoot()
  }
  if (!pausedGame()) {
    // The first moment of the fall is seen a little slower.
    const rate = fall && fall.t < 0.9 ? speed * 0.55 : speed
    elapsed += firstShotFrame ? Math.min(delta * rate, 0.025) : delta * rate
    firstShotFrame = false
    while (elapsed >= dt) {
      tick(dt)
      elapsed -= dt
    }
  }
  if (fall && !fall.over && fall.t > 2.1) {
    fall.over = true
    $('score').textContent = squad.down
    openMenu('over')
  }
  const moving =
    motion > 0 ||
    fighting ||
    targets.some((a) => a.human && a.hp > 0 && (a.fallen || armed)) ||
    reload > 0 ||
    swap > 0 ||
    (lens > 0 && lens < 1) ||
    heats[weapon] > 0.5 ||
    walk > 0.02 ||
    Math.abs(duck - crouched) > 0.003 ||
    queued ||
    (aimed > 0 && (aimed < 1 || realAim())) ||
    (zoom !== zoomGoal && Math.abs(zoom - zoomGoal) > 0.003)
  if (delta > 0.057) slowFrames = Math.min(slowFrames + 1, 19)
  else if (delta < 0.032) slowFrames = Math.max(0, slowFrames - 1)
  if (slowFrames > 4 && !moving && !needPose && !dirty && !pausedGame() && shotAge > 4.4) return
  if (timed && quality === 'auto') pace(pacer, delta, leastShare())
  setResolution()
  updateView(pausedGame() ? 0 : delta)
  render(dirty || needPose || moving || (npc && !pausedGame()))
  dirty = false
  needPose = false
  drew = true
}
function controls() {
  const on = (id, fn) =>
    $(id).addEventListener('click', (e) => {
      fn(e)
      e.currentTarget.blur()
    })
  for (const name in MODES) on(name, () => mode(name))
  on('weapon', nextWeapon)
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
  on('openMenu', () => openMenu('pause'))
  initMenu(travel, {
    play,
    resume: closeMenu,
    restart: () => {
      reset()
      closeMenu()
    },
    again: () => {
      reset()
      closeMenu()
    },
    leave,
    arsenal: () => openWorkshop(weapon),
    menuSettings: () => options('options'),
    help: () => options('guide'),
  })
  modal.addEventListener('close', () => {
    if (resumeLock) capture()
    resumeLock = false
  })
  on('close', () => modal.close())
  on('back', () => modal.close())
  on('restore', () => {
    $('gravity').value = 9.8
    $('force').value = 1
    $('sensitivity').value = 1
    $('trace').checked = $('data').checked = $('blood').checked = $('realAim').checked = true
    setPhysics()
    setBlood(here === yard, true)
    setQuality('auto')
  })
  $('blood').onchange = () => setBlood(here === yard, $('blood').checked)
  $('realAim').onchange = () => {
    restSights()
    needPose = true
  }
  for (let id of ['force', 'gravity', 'sensitivity', 'trace', 'data']) $(id).oninput = setPhysics
  for (const el of document.getElementsByName('quality')) el.onchange = () => setQuality(el.value)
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
  on('duckTouch', () => {
    setHurry(false)
    setCrouch(!crouched)
  })
  on('runTouch', () => {
    setHurry(!hurried)
    if (hurried) setCrouch(false)
  })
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
      const factor = Math.exp(e.deltaY * 0.001)
      if (look.free) look.fov = clamp(look.fov * factor, 0.55, 1.35)
      else look.distance = clamp(look.distance * factor, 1.7, 4.2)
      needPose = true
    },
    { passive: false },
  )
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === game
    if (locked) lockWorks = true
    else {
      held = false
      setZoom(0)
      freedAt = performance.now()
      // Esc, or another window, took the mouse from a running scene. With the
      // simulation paused it is only free to press the buttons on the screen.
      if (!paused && !modal.open && !menuOpen() && !fall) openMenu('pause')
    }
    showCapture()
  })
  document.addEventListener('pointerlockerror', lockDenied)
  game.addEventListener('mousedown', (e) => {
    if (modal.open) return
    // The first click only hands the mouse over to the camera.
    if (!steering()) {
      capture()
      return
    }
    if (e.button === 0) {
      held = !paused
      shoot()
    }
    if (e.button === 2) setZoom(1)
  })
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) held = false
    if (e.button === 2) setZoom(0)
  })
  game.addEventListener('mousemove', (e) => {
    if (steering() && !modal.open) steer(e.movementX, e.movementY)
  })
  // Touch: one finger on the scene turns the camera.
  game.addEventListener('pointerdown', (e) => {
    if (modal.open || e.pointerType !== 'touch') return
    e.preventDefault()
    if (pointer) return
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, drag: false }
    game.setPointerCapture(e.pointerId)
  })
  game.addEventListener('pointermove', (e) => {
    if (!pointer || e.pointerId !== pointer.id) return
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y
    if (!pointer.drag && Math.hypot(dx, dy) < 6) return
    pointer.drag = true
    pointer.x = e.clientX
    pointer.y = e.clientY
    turn((-dx * 3.4 * sensitivity * glass()) / width, (-dy * 2.1 * sensitivity * glass()) / height)
  })
  function release(e) {
    if (pointer?.id === e.pointerId) pointer = null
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
    if (workshopOpen()) {
      if (e.code === 'Escape') closeWorkshop()
      return
    }
    if (e.code === 'Escape') {
      // Some browsers also report the Esc that has just freed the mouse.
      if (performance.now() - freedAt < 250) return
      if (!menuOpen() && !fall) openMenu('pause')
      else if (menuOpen() === 'pause') closeMenu()
      return
    }
    if (fall && !menuOpen()) return
    if (menuOpen()) {
      const act = {
        KeyF: fullscreen,
        KeyM: changeSound,
        KeyH: () => options('guide'),
        KeyP: () => options('options'),
      }[e.code]
      act?.()
      return
    }
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.code))
      e.preventDefault()
    keys.add(e.code)
    switch (e.code) {
      case 'KeyC':
        if (here.open) setCrouch(!crouched)
        else toggleCamera()
        break
      case 'Home':
        recentre()
        break
      case 'KeyN':
        mode({ dummies: 'people', people: 'armed', armed: 'dummies' }[training])
        break
      case 'KeyQ':
        nextWeapon()
        break
      case 'Digit4':
      case 'Digit5':
      case 'Digit6':
      case 'Digit7':
        takeWeapon(Number(e.code.at(-1)) - 4)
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
  hangar = makeHangar()
  createPlayer()
  const bench = initWorkshop(() => {
    equipped()
    // New parts go to the video card now, not in the middle of a fight.
    warm([hero])
    last = 0
    dirty = needPose = true
  })
  initPhysics(land)
  resetPhysics(npc, armed)
  controls()
  setPhysics()
  size()
  frameScene()
  loaded()
  describeMode('people')
  openMenu('title')
  updateView(0)
  warm([hero, bench, ...samples(), ...targets.map((a) => a.sidearm.g)])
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
