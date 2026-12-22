// The title screen and the pause menu. This file shows them and reports what
// was picked. main.js decides what that does to the game.
const $ = (id) => document.getElementById(id)
const PLACES = {
  attack: {
    name: 'Pátio de cargas',
    text: 'Enfrente inimigos armados que chegam pelo portão e pelas laterais. Use as proteções: sua vida volta quando você fica sem levar tiro.',
  },
  training: {
    name: 'Galpão 07',
    text: 'Teste as armas com calma e veja como cada tiro muda a queda.',
  },
}
export const MODES = {
  dummies: { name: 'Manequins', text: 'O primeiro impacto solta as articulações.' },
  people: { name: 'NPCs', text: 'Cada personagem tem vida e reage ao ponto do tiro.' },
  armed: { name: 'Armados', text: 'A patrulha vigia e busca proteção, sem atirar em você.' },
}
// 'title', 'pause', 'over' after falling in the attack, or null while playing.
let open = null
export const menuOpen = () => open
export function describeMode(id) {
  for (const name in MODES) $(name).setAttribute('aria-pressed', String(name === id))
  $('modeText').textContent = MODES[id].text
  $('where').textContent = MODES[id].name
}
let picked = 'training',
  onPick = () => {}
function choose(id) {
  picked = id
  for (const name in PLACES) $(name).setAttribute('aria-pressed', String(name === id))
  $('placeName').textContent = PLACES[id].name
  $('placeText').textContent = PLACES[id].text
  for (const part of ['modes', 'modeText']) $(part).hidden = id !== 'training'
  $('play').hidden = open === 'pause'
  if (open === 'title') onPick(id)
}
const visible = () => [...$('menuList').children].filter((b) => b.offsetParent)
export function showMenu(kind) {
  open = kind
  const menu = $('menu')
  menu.className = kind || ''
  menu.hidden = !kind
  document.body.classList.toggle('inMenu', !!kind)
  if (!kind) {
    document.activeElement?.blur?.()
    return
  }
  $('menuTitle').textContent = kind === 'over' ? 'Você caiu' : 'Em pausa'
  choose(picked)
  menu.scrollTop = 0
  visible()
    .find((b) => b.id === { title: picked, pause: 'resume', over: 'again' }[kind])
    .focus({ preventScroll: true })
}
// `pick` hears about the place on show, so the scene behind can follow.
export function initMenu(pick, actions) {
  onPick = pick
  for (const id in PLACES)
    $(id).addEventListener('click', () => {
      choose(id)
      // From the keyboard, a second Enter starts.
      $('play').focus({ preventScroll: true })
    })
  for (const [id, act] of Object.entries(actions)) $(id).addEventListener('click', act)
  $('menu').addEventListener('keydown', (e) => {
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.code]
    if (!move) return
    e.preventDefault()
    const list = visible(),
      from = $('menuList').contains(document.activeElement) ? document.activeElement : $('training'),
      at = Math.max(0, list.indexOf(from))
    list[(at + move + list.length) % list.length].focus()
  })
}
