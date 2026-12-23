// The arsenal: a bench where the player changes the parts of each weapon. The
// game stands still behind it. The numbers are in arsenal.js, the models in
// gunsmith.js, and the choices are kept in this browser.
import { T, v, clamp, mix, mat, box, plane, gradient, renderBench } from './engine.js'
import { weapons, slots, factory, chosen, build, fit, rate, ratings } from './arsenal.js'
import { models, refit } from './player.js'
import { sound, enableSound } from './effects.js'

const $ = (id) => document.getElementById(id)
const KEY = 'impacto-arsenal'
// The long weapon that goes to the attack along with the pistol.
export const bag = { long: 1 }
const picks = weapons.map((g, i) => factory(i))

function recall() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    if (saved?.long > 0 && saved.long < weapons.length) bag.long = Math.floor(saved.long)
    picks.forEach((set, i) => {
      for (const s of slots[i]) set[s.id] = chosen(s, saved?.picks?.[i] ?? {}).id
    })
  } catch {
    // No storage in this browser, or something else wrote there.
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ long: bag.long, picks }))
  } catch {}
}

// The bench. The camera looks from the side, with the barrel to the right.
const bench = new T.Scene(),
  rig = new T.Group(),
  tilt = new T.Group(),
  spin = new T.Group(),
  eye = new T.PerspectiveCamera(26, 1, 0.05, 14),
  AT = v(0, 1.3, -1)
let blot
function furnish() {
  const room = new T.Group()
  // The lights of the shader don't move, so everything else turns to them:
  // cold on the side that is seen, warm on the edge behind.
  rig.position.copy(AT)
  rig.rotation.y = 0.66
  const wood = mat(0x8d6a49, 'wood', 0.82, 2, 0.12, 2.4, 1.2),
    wall = mat(0x3c474c, 'concrete', 0.62, 2, 0.02, 2.6, 1),
    rail = mat(0x23292c, 'steel', 1, 2, 0.2),
    felt = mat(0x222b2d, 'cloth', 1.3, 2, 0.02, 5, 2.4)
  box(room, wood, 0, -0.32, 0.25, 4.6, 0.06, 1.5)
  box(room, felt, 0, -0.286, 0.08, 1.7, 0.008, 0.62)
  box(room, wall, 0, 0.5, 1, 5.4, 2, 0.05)
  for (const y of [-0.06, 0.3, 0.66]) box(room, rail, 0, y, 0.962, 5.4, 0.022, 0.03)
  blot = plane(
    room,
    new T.MeshBasicMaterial({
      map: gradient,
      color: 0,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
    0,
    -0.28,
    0.05,
    1,
    1,
  )
  blot.rotation.x = -Math.PI / 2
  tilt.add(spin)
  rig.add(room, tilt, eye)
  bench.add(rig)
}

let open = false,
  onClose = () => {},
  current = 0,
  spot = 0,
  home = null,
  parent = null,
  // How it is turned, where that is going, and the hand on it.
  yaw = 0,
  pitch = 0,
  yawGoal = 0,
  pitchGoal = 0,
  zoom = 1,
  drag = null,
  idle = 0,
  back = 0
const focus = v(),
  middle = v()
export const workshopOpen = () => open

function lend() {
  const { g } = models[current]
  parent = g.parent
  home = g.position.clone()
  g.position.set(0, 0, 0)
  g.rotation.set(0, 0, 0)
  g.visible = true
  spin.add(g)
}
function giveBack() {
  if (!parent) return
  const { g } = models[current]
  g.position.copy(home)
  parent.add(g)
  parent = null
}
function face() {
  // A little of the top and of the front, which says more than a flat side.
  yawGoal = Math.PI / 2 - 0.22
  pitchGoal = -0.1
  zoom = 1
}

// Text and buttons.
const el = (tag, cls, html = '') => {
  const o = document.createElement(tag)
  if (cls) o.className = cls
  o.innerHTML = html
  return o
}
const number = (x, n) => x.toFixed(n).replace('.', ',')
const bars = {},
  facts = {}
const FACTS = [
  ['weight', 'Peso', (g) => g.weight, (x) => number(x, 1) + ' kg', -1],
  ['rounds', 'Balas', (g) => g.capacity, String, 1],
  ['dash', 'Saque correndo', (g) => g.draw + g.dash, (x) => number(x, 2) + ' s', -1],
]
function layOut() {
  weapons.forEach((g, i) => {
    const b = el('button', '', `<span class="icon">${g.icon}</span><b>${g.title}</b><i>no Ataque</i>`)
    b.onclick = () => choose(i)
    $('wsGuns').append(b)
  })
  for (const [id, name, hint] of ratings) {
    const row = el('div', 'bar', `<span>${name}</span><div><i></i><s></s></div><b></b>`)
    row.title = hint
    $('wsBars').append(row)
    bars[id] = {
      base: row.querySelector('i'),
      diff: row.querySelector('s'),
      text: row.querySelector('b'),
    }
  }
  for (const [id, name] of FACTS) {
    const o = el('div', '', `<b></b><span>${name}</span>`)
    $('wsFacts').append(o)
    facts[id] = o.querySelector('b')
  }
}
// `now` is on the bars, and the coloured part is what changes from `before`.
function compare(before, now) {
  const a = rate(before),
    b = rate(now)
  for (const id in bars) {
    const from = Math.round(a[id]),
      to = Math.round(b[id]),
      { base, diff, text } = bars[id]
    base.style.width = Math.min(from, to) + '%'
    diff.style.left = Math.min(from, to) + '%'
    diff.style.width = Math.abs(to - from) + '%'
    diff.className = text.className = to > from ? 'up' : to < from ? 'down' : ''
    text.textContent = to
  }
  for (const [id, , read, write, good] of FACTS) {
    const change = (read(now) - read(before)) * good
    facts[id].textContent = write(read(now))
    facts[id].className = change > 0.004 ? 'up' : change < -0.004 ? 'down' : ''
  }
}
const mine = () => build(current, picks[current])
function rest() {
  $('wsCaption').textContent = 'Comparado com a arma de fábrica'
  compare(build(current, factory(current)), mine())
}
function preview(s, p) {
  if (chosen(s, picks[current]) === p) return rest()
  $('wsCaption').innerHTML = 'Se colocar: <b></b>'
  $('wsCaption').lastChild.textContent = p.name
  compare(mine(), build(current, { ...picks[current], [s.id]: p.id }))
}
// What a part gives and takes, the largest changes first.
function traits(s, p) {
  const read = (id) => {
    const g = build(current, { ...picks[current], [s.id]: id })
    return { ...rate(g), rounds: g.capacity * 2 }
  }
  const from = read('std'),
    to = read(p.id),
    names = [...ratings.map(([id, name]) => [id, name]), ['rounds', 'Balas']]
  const list = names
    .map(([id, name]) => ({ name, by: to[id] - from[id] }))
    .filter(({ by }) => Math.abs(by) >= 1)
    .sort((a, b) => Math.abs(b.by) - Math.abs(a.by))
  const some = (good) =>
    list
      .filter(({ by }) => by > 0 === good)
      .slice(0, 3)
      .map(({ name }) => `<i class="${good ? 'up' : 'down'}">${name}</i>`)
      .join('')
  return some(true) + some(false)
}
function show() {
  const gun = weapons[current],
    kinds = slots[current]
  ;[...$('wsGuns').children].forEach((b, i) => {
    b.setAttribute('aria-pressed', String(i === current))
    b.classList.toggle('carried', i === 0 || i === bag.long)
  })
  $('wsText').textContent = gun.text
  $('wsSlots').replaceChildren(
    ...kinds.map((s, k) => {
      const b = el('button', '', `<span>${s.name}</span><b>${chosen(s, picks[current]).name}</b>`)
      b.setAttribute('aria-pressed', String(k === spot))
      b.classList.toggle('changed', picks[current][s.id] !== 'std')
      b.onclick = () => {
        spot = k
        idle = 0
        show()
        $('wsSlots').children[k].focus({ preventScroll: true })
      }
      return b
    }),
  )
  const s = kinds[spot]
  $('wsParts').replaceChildren(
    ...s.parts.map((p) => {
      const b = el('button', '', `<b>${p.name}</b><span>${p.text}</span><p>${traits(s, p)}</p>`)
      b.setAttribute('aria-pressed', String(chosen(s, picks[current]) === p))
      b.onclick = () => put(s, p)
      b.onpointerenter = (e) => e.pointerType === 'mouse' && preview(s, p)
      b.onfocus = () => b.matches(':focus-visible') && preview(s, p)
      b.onpointerleave = b.onblur = rest
      return b
    }),
  )
  $('wsCarry').disabled = !current || current === bag.long
  $('wsCarry').textContent = !current
    ? 'Sempre com você'
    : current === bag.long
      ? 'Vai para o Ataque'
      : 'Levar para o Ataque'
  $('wsFactory').disabled = kinds.every((s) => picks[current][s.id] === 'std')
  rest()
}
function choose(i) {
  if (i !== current) {
    giveBack()
    current = i
    spot = 0
    lend()
    face()
    yaw = yawGoal - 0.5
    enableSound()
    sound('click')
  }
  show()
  $('wsGuns').children[i].focus({ preventScroll: true })
}
function rebuild() {
  fit(current, picks[current])
  refit(current, picks[current])
  save()
  enableSound()
  sound('part')
  show()
}
function put(s, p) {
  if (chosen(s, picks[current]) === p) return
  picks[current][s.id] = p.id
  rebuild()
  $('wsParts').children[s.parts.indexOf(p)].focus({ preventScroll: true })
}

export function openWorkshop(i) {
  if (open) return
  open = true
  current = i
  spot = 0
  lend()
  face()
  yaw = yawGoal - 0.5
  pitch = pitchGoal
  focus.set(0, 0, 0)
  middle.copy(models[i].box.getCenter(v()))
  back = 0
  $('workshop').hidden = false
  $('workshop').scrollTop = 0
  document.body.classList.add('atBench')
  show()
  $('wsGuns').children[i].focus({ preventScroll: true })
}
export function closeWorkshop() {
  if (!open) return
  giveBack()
  open = false
  drag = null
  $('workshop').hidden = true
  document.body.classList.remove('atBench')
  onClose()
  $('arsenal').focus({ preventScroll: true })
}
// Runs in place of the picture of the game.
export function drawWorkshop(delta) {
  const rect = $('wsView').getBoundingClientRect(),
    model = models[current],
    ease = 1 - Math.exp(-delta * 9)
  idle += delta
  // It sways slowly until someone takes hold of it.
  const drift = drag ? 0 : 0.07 * Math.sin(idle * 0.6)
  yaw = mix(yaw, yawGoal + drift, 1 - Math.exp(-delta * 12))
  pitch = mix(pitch, pitchGoal, 1 - Math.exp(-delta * 12))
  // Leans a little towards the part that is being changed.
  const centre = model.box.getCenter(v()),
    part = model.spots[slots[current][spot].id]
  middle.lerp(centre, ease)
  focus.lerp(part.clone().sub(centre).multiplyScalar(0.16), ease)
  spin.rotation.y = yaw
  tilt.rotation.x = pitch
  model.g.position.copy(middle).add(focus).negate()

  // Fits the weapon in the free part of the screen, whatever its shape.
  const long = model.box.max.z - model.box.min.z,
    half = Math.tan((eye.fov * Math.PI) / 360),
    fits = Math.min(rect.width / (long * 1.16), rect.height / 0.36, 1500) * zoom,
    far = innerHeight / (2 * half * fits)
  back = back ? mix(back, far, ease) : far
  eye.aspect = innerWidth / innerHeight
  eye.setViewOffset(
    innerWidth,
    innerHeight,
    innerWidth / 2 - (rect.left + rect.width / 2),
    innerHeight / 2 - (rect.top + rect.height / 2),
    innerWidth,
    innerHeight,
  )
  eye.position.set(0, back * 0.1, -back)
  eye.lookAt(AT)
  const wide = Math.abs(Math.sin(yaw)) * long + 0.12,
    deep = Math.abs(Math.cos(yaw)) * long + 0.12
  blot.scale.set(wide * 1.25, deep * 1.5, 1)
  renderBench(bench, eye)
}

// `changed` is called on the way out. Returns the bench, to be drawn once
// before anyone needs it.
export function initWorkshop(changed) {
  onClose = changed
  recall()
  picks.forEach((set, i) => {
    if (slots[i].every((s) => set[s.id] === 'std')) return
    fit(i, set)
    refit(i, set)
  })
  furnish()
  layOut()
  $('wsBack').onclick = closeWorkshop
  $('wsCarry').onclick = () => {
    bag.long = current
    save()
    enableSound()
    sound('click')
    show()
  }
  $('wsFactory').onclick = () => {
    picks[current] = factory(current)
    rebuild()
  }
  const view = $('wsView')
  view.addEventListener('pointerdown', (e) => {
    if (drag) return
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    view.setPointerCapture(e.pointerId)
  })
  view.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return
    yawGoal += (e.clientX - drag.x) * 0.009
    pitchGoal = clamp(pitchGoal - (e.clientY - drag.y) * 0.006, -0.75, 0.45)
    drag.x = e.clientX
    drag.y = e.clientY
    idle = 0
  })
  view.addEventListener('lostpointercapture', () => (drag = null))
  view.addEventListener('dblclick', face)
  view.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom = clamp(zoom * Math.exp(-e.deltaY * 0.001), 0.7, 1.8)
    },
    { passive: false },
  )
  // Arrows walk through the buttons of a group.
  $('workshop').addEventListener('keydown', (e) => {
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.code],
      group = e.target.closest?.('[role="group"]')
    if (!move || !group) return
    e.preventDefault()
    const list = [...group.children]
    list[(list.indexOf(e.target) + move + list.length) % list.length].focus()
  })
  return bench
}
