const { chromium } = require('playwright')
const fs = require('node:fs'),
  http = require('node:http'),
  assert = require('node:assert/strict')
const html = fs.readFileSync('dist/index.html')
const options = {
  headless: true,
  // Software rendering works anywhere. IMPACTO_GPU=1 uses the video card.
  args: process.env.IMPACTO_GPU
    ? ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist']
    : [
        '--enable-unsafe-swiftshader',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--disable-dev-shm-usage',
      ],
}
if (process.env.CHROMIUM || fs.existsSync('/usr/bin/chromium'))
  options.executablePath = process.env.CHROMIUM || '/usr/bin/chromium'
;(async () => {
  const browser = await chromium.launch(options)
  const server = http.createServer((_, res) => {
    res.setHeader('content-type', 'text/html')
    res.end(html)
  })
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const url = 'http://127.0.0.1:' + server.address().port + '/'
    const page = await browser.newPage({ viewport: { width: 800, height: 500 } })
    page.setDefaultTimeout(40000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e)
      console.error(e)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    // Drive the game's clock explicitly. Rendering is still real WebGL.
    await page.addInitScript(() => {
      let seed = 566
      Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
      let cb,
        stamp = performance.now()
      window.requestAnimationFrame = (f) => {
        cb = f
        return 1
      }
      window.advance = (ms = 30) => cb((stamp += ms))
      window.isReady = () => !!cb
      const link = WebGL2RenderingContext.prototype.linkProgram
      window.programs = 0
      WebGL2RenderingContext.prototype.linkProgram = function (p) {
        window.programs++
        return link.call(this, p)
      }
    })
    await page.goto(url)
    await page.waitForFunction(() => window.isReady(), null, { polling: 100 })
    const saved = process.env.CAPTURES
    async function snap(file) {
      if (saved) await page.screenshot({ path: saved + '/' + file + '.jpg', quality: 93 })
    }
    const click = (id) => page.locator('#' + id).evaluate((e) => e.click())
    const read = (id) => page.locator('#' + id).textContent()
    const run = (n = 1, ms = 30) =>
      page.evaluate(
        ({ n, ms }) => {
          for (let j = 0; j < n; j++) advance(ms)
        },
        { n, ms },
      )
    // The crosshair stays in the middle. Turn the camera with the captured
    // mouse until a point `drop` metres below a life meter is under it.
    let mx = 400,
      my = 250
    async function steer(dx, dy) {
      const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), 1) / 200)
      for (let i = 0; i < n; i++) await page.mouse.move((mx += dx / n), (my += dy / n))
      await run(1, 1)
    }
    const FOCAL = 250 / Math.tan((49 * Math.PI) / 360)
    const toMouse = (px) => Math.atan(px / FOCAL) / 0.0022
    const offset = (i, drop) =>
      page
        .locator('.life')
        .nth(i)
        .evaluate(
          (el, [px]) => {
            const r = el.getBoundingClientRect()
            return [r.left + r.width / 2 - 400, r.top + r.height * 0.8 + px - 250]
          },
          [(drop * FOCAL) / [7.6, 10.6, 9.4][i]],
        )
    async function aimAt(i, drop) {
      for (let k = 0; k < 7; k++) {
        const [x, y] = await offset(i, drop)
        if (Math.hypot(x, y) < 1.5) break
        await steer(toMouse(x), toMouse(y))
      }
      const [x, y] = await offset(i, drop)
      assert(Math.hypot(x, y) < 4, 'a câmera não chegou ao alvo: ' + [x, y])
    }
    const HEAD = 0.26,
      CHEST = 0.6,
      SHIN = 1.62,
      LEG = -14
    // The browser hands the mouse over a moment after it is asked to, and
    // tells the page about it a little later still.
    const captured = () =>
      page.waitForFunction(
        () =>
          document.pointerLockElement?.id === 'game' && !!document.querySelector('.steering #capture'),
        null,
        { polling: 50 },
      )
    // Close the panel. The simulated cursor goes back to the middle first, or
    // the browser reports the whole way there as one sudden movement.
    async function resume() {
      await page.mouse.move((mx = 400), (my = 250))
      await click('back')
      await captured()
    }
    // Raising the weapon takes a few frames before the shot leaves.
    async function fire() {
      await page.mouse.down()
      await page.mouse.up()
      await run(4, 30)
    }
    const shown = (id) => page.locator('#' + id).isVisible()
    const menu = () => page.locator('#menu').getAttribute('class')
    // A real click, as the browser only hands the mouse over after one.
    async function press(id) {
      const box = await page.locator('#' + id).boundingBox()
      mx = box.x + box.width / 2
      my = box.y + box.height / 2
      await page.mouse.click(mx, my)
    }
    const free = () => page.waitForFunction(() => !document.pointerLockElement, null, { polling: 50 })
    // The title comes first, over the live scene and without the game's HUD.
    await run()
    await snap('menu')
    assert.equal(await menu(), 'title')
    for (const id of ['attack', 'training', 'menuSettings', 'help', 'play']) assert(await shown(id), id)
    for (const id of ['resume', 'leave', 'capture', 'weapon', 'aim', 'openMenu'])
      assert(!(await shown(id)), id)
    const scene = () => page.locator('#game').evaluate((e) => (advance(30), e.toDataURL()))
    const still0 = await scene()
    await run(20, 100)
    assert.notEqual(await scene(), still0, 'a cena se move atrás do menu')
    // Picking a place shows it behind the menu.
    await press('attack')
    await run(2)
    assert.equal(await read('placeName'), 'Pátio de cargas')
    assert.equal(await read('play'), 'Jogar')
    assert(!(await shown('modes')), 'os alvos são só do treino')
    await snap('menuPatio')
    await page.keyboard.press('c')
    await page.keyboard.press('t')
    await page.keyboard.press('Escape')
    await run()
    assert.equal(await menu(), 'title', 'as teclas do jogo não saem da tela inicial')
    // Settings opened from the menu come back to it, without taking the mouse.
    await press('menuSettings')
    assert(await shown('options'))
    await page.keyboard.press('Escape')
    assert(!(await shown('options')))
    assert.equal(await menu(), 'title')
    await press('training')
    await press('armed')
    await run(2)
    assert((await read('modeText')).includes('sem atirar'))
    await press('people')
    await run(2)
    await press('play')
    await captured()
    await run()
    assert(!(await shown('menu')))
    assert.equal(await read('where'), 'NPCs')
    assert.equal(await page.locator('.life').first().getAttribute('data-hp'), '100')
    assert.equal(await read('count'), '12', 'o clique em Jogar não dispara')
    await snap('initial')
    console.log('OK — tela inicial, escolha do lugar, ajustes e início do treino')
    // Losing the mouse, as Esc does, opens the pause menu and freezes the scene.
    await page.evaluate(() => document.exitPointerLock())
    await free()
    assert.equal(await menu(), 'pause')
    assert(await shown('resume'))
    // The patrol walks, so it tells a stopped scene from a running one.
    const tags = () =>
      page.locator('.life').evaluateAll((all) => all.map((e) => e.style.transform).join())
    await press('armed')
    await run(2)
    const frozen = await tags()
    await run(20, 100)
    assert.equal(await tags(), frozen, 'a cena para no menu de pausa')
    await press('resume')
    await captured()
    assert(!(await shown('menu')))
    assert.equal(await read('where'), 'Armados')
    await run(20, 100)
    assert.notEqual(await tags(), frozen, 'a cena continua depois da pausa')
    await click('people')
    await run()
    // With the simulation paused, Esc only frees the mouse for the buttons.
    await page.keyboard.press('Space')
    await page.evaluate(() => document.exitPointerLock())
    await free()
    await run()
    assert(!(await shown('menu')))
    assert(await shown('capture'))
    assert(await shown('step'))
    await page.mouse.move((mx = 400), (my = 250))
    await page.mouse.down()
    await page.mouse.up()
    await captured()
    await page.keyboard.press('Space')
    await run()
    assert.equal(await read('count'), '12', 'o clique que captura o mouse não dispara')
    assert(!(await shown('capture')))
    await click('reset')
    await run()
    console.log('OK — menu de pausa no Esc e pausa com câmera')
    // A full turn, with the player standing still, ends where it started.
    const front = await offset(0, CHEST)
    await steer(Math.PI / 0.0022, 0)
    assert(await page.locator('.life').first().isHidden())
    await snap('behind')
    await steer(Math.PI / 0.0022, 0)
    const again = await offset(0, CHEST)
    assert(Math.hypot(front[0] - again[0], front[1] - again[1]) < 4)
    // Mannequins have no meter to aim by, so remember how far the mouse goes
    // from the opening view to each of the three places.
    const places = []
    for (const i of [0, 1, 2]) {
      await aimAt(i, CHEST)
      places.push([mx, my])
    }
    const origin = [400 + (2 * Math.PI) / 0.0022, 250]
    // Holding the right button moves in without shifting the crosshair.
    await aimAt(0, CHEST)
    const wide = await page.locator('.life').nth(2).boundingBox()
    await page.mouse.down({ button: 'right' })
    await run(14)
    await snap('aim')
    assert((await page.locator('.life').nth(2).boundingBox()).x - wide.x > 25)
    await steer(-120, 0)
    await steer(120, 0)
    await page.mouse.up({ button: 'right' })
    await run(20)
    assert(Math.hypot(...(await offset(0, CHEST))) < 6)
    console.log('OK — mouse capturado, volta completa e aproximação da mira')
    await page.keyboard.press('n')
    await run(2, 100)
    assert.equal(await page.locator('#armed').getAttribute('aria-pressed'), 'true')
    await snap('armed')
    const states = () => page.locator('.life em').allTextContents()
    const locations = () =>
      page.locator('.life').evaluateAll((m) => m.map((x) => x.getBoundingClientRect().left))
    const initial = await locations()
    await run(8, 130)
    assert((await locations()).some((x, i) => Math.abs(x - initial[i]) > 14))
    await snap('walk')
    await steer(toMouse(62), toMouse(58))
    await fire()
    await run(2, 130)
    assert.equal(await read('impact'), 'Barreira')
    await snap('alarm')
    await run(14, 130)
    await snap('hide')
    console.log('Proteção', await states())
    assert((await states()).includes('Em cobertura'))
    assert.equal(await read('count'), '11')
    await click('pause')
    const idle = await locations()
    await run(6, 120)
    assert.deepEqual(await locations(), idle)
    await click('continue')
    await run(7, 130)
    await snap('peek')
    await click('reset')
    await run()
    await snap('resetArmed')
    assert.equal(await read('count'), '12')
    await click('people')
    await run()
    console.log('OK — patrulha, proteção, pausa, barreiras, arma e troca de modo')
    // The circle: open when the weapon comes up, closed after a while, open
    // again with each shot, and a size of its own for each weapon.
    const ring = () =>
      page
        .locator('#ring circle')
        .first()
        .evaluate((e) => +e.getAttribute('r'))
    assert(await shown('ring'))
    assert(!(await shown('cross')), 'só o círculo aparece')
    const closed = []
    await aimAt(0, CHEST)
    for (const gun of ['pistola', 'fuzil', 'escopeta', 'sniper']) {
      await page.mouse.down({ button: 'right' })
      let early = 0
      for (let i = 0; i < 12; i++) {
        await run()
        early = Math.max(early, await ring())
      }
      await run(gun === 'sniper' ? 130 : 60)
      closed.push(await ring())
      assert(early > closed.at(-1) + 3, gun + ' não fecha: ' + [early, closed.at(-1)])
      if (gun === 'pistola') {
        // The hands sway, and a pause holds them still.
        const swaying = await tags()
        await run(10)
        assert.notEqual(await tags(), swaying, 'a mira não treme')
        await click('pause')
        const held = [await tags(), await ring()]
        await run(20, 100)
        assert.deepEqual([await tags(), await ring()], held, 'a mira treme na pausa')
        await click('continue')
        await run()
        await fire()
        assert.equal(await read('impact'), 'Tórax', 'o tiro firme não foi ao alvo')
        const one = await ring()
        // The pistol needs 0.16 s between shots, or the click is ignored.
        for (let i = 0; i < 3; i++) {
          await run(2)
          await fire()
        }
        assert.equal(await read('count'), '08')
        const four = await ring()
        assert(one > closed[0] + 2 && four > one + 1, 'o círculo não abre: ' + [closed[0], one, four])
        await snap('ring')
        await run(80)
        assert(Math.abs((await ring()) - closed[0]) < 1.5, 'o círculo não volta a fechar')
      }
      if (gun === 'sniper') {
        // The scope: a closer view, and a few seconds without breathing.
        assert(await shown('scope'))
        await snap('luneta')
        // Through the scope the meter of the others is off the screen, so
        // follow how much of the picture changes from one moment to the next.
        const drift = () =>
          page.evaluate(() => {
            const small = document.createElement('canvas')
            small.width = 80
            small.height = 50
            const ctx = small.getContext('2d', { willReadFrequently: true })
            let before,
              sum = 0
            for (let i = 0; i < 40; i++) {
              advance(30)
              ctx.drawImage(document.querySelector('#game'), 250, 100, 300, 300, 0, 0, 80, 50)
              const { data } = ctx.getImageData(0, 0, 80, 50)
              if (before) for (let k = 0; k < data.length; k += 4) sum += Math.abs(data[k] - before[k])
              before = data
            }
            return sum / 39 / 4000
          })
        const loose = await drift()
        await page.keyboard.down('Shift')
        await run(8)
        const calm = await drift()
        console.log('Mudança da imagem na luneta', loose.toFixed(2), 'e sem respirar', calm.toFixed(2))
        assert(calm < loose / 2, 'prender a respiração não firma: ' + [loose, calm])
        await page.keyboard.up('Shift')
      }
      await page.mouse.up({ button: 'right' })
      await run(60)
      assert(!(await shown('scope')), 'a luneta não fecha')
      // The next weapon takes its time to come up.
      await page.keyboard.press('q')
      await run(28)
    }
    assert.equal(await read('count'), '08', 'Q não deu a volta nas quatro armas')
    assert(closed[1] < closed[0] && closed[0] < closed[2] / 3, 'abertura das armas: ' + closed)
    // Without it, the cross and the exact shot come back. From here on the
    // same point has to be hit every time, so it stays off.
    const exact = () => page.locator('#realAim').evaluate((e) => e.checked && e.click())
    await exact()
    await run()
    assert(!(await shown('ring')) && (await shown('cross')))
    await click('reset')
    await run()
    assert.equal(await read('count'), '12')
    console.log('OK — círculo da mira por arma, tremor, pausa e tiro exato')
    const state = () => page.locator('.life em').first().textContent()
    // Alive on the floor, in whichever posture the wound allows.
    const onFloor =
      /^(No chão|Virando|Se erguendo|Sentado|Ajoelhado|Se arrastando|Sacando a pistola|Apontando)$/
    await aimAt(0, HEAD)
    await fire()
    await run(4, 125)
    assert.equal(await read('impact'), 'Cabeça')
    // One round through the head is fatal and takes the health tag away.
    assert.equal(await page.locator('.life').first().isHidden(), true)
    await snap('head')
    await page.keyboard.press('6')
    await click('reset')
    await run()
    await aimAt(0, SHIN)
    await steer(toMouse(LEG), 0)
    await fire()
    await run(14, 130)
    assert.match(await state(), onFloor)
    const remaining = Number(await page.locator('.life').first().getAttribute('data-hp'))
    assert(remaining > 0 && remaining < 100)
    await snap('down')
    // The meter can remain level when the hip is the highest point.
    // With the player out of view, check the rendered NPC itself after
    // the previous 3.3 s physics window. Ignore HUD overlays and bystanders.
    await click('camera')
    await run(20, 140)
    await snap('beforeMotion')
    const changes = await page.evaluate(() => {
      const gl = document.querySelector('#game')
      const patch = document.createElement('canvas')
      const bounds = document.querySelector('.life').getBoundingClientRect()
      // The head may now land on either side of the starting position.
      const x = bounds.left + bounds.width / 2 - 83
      const y = bounds.bottom + 5
      patch.width = 166
      patch.height = 124
      const ctx = patch.getContext('2d', { willReadFrequently: true })
      let first
      return Array.from({ length: 23 }, () => {
        advance(140)
        ctx.drawImage(gl, 0, 0, gl.width, gl.height, -x, -y, 800, 500)
        const data = ctx.getImageData(0, 0, patch.width, patch.height).data
        first ??= data
        let changed = 0
        for (let k = 0; k < data.length; k += 4)
          if (
            Math.abs(data[k] - first[k]) +
              Math.abs(data[k + 1] - first[k + 1]) +
              Math.abs(data[k + 2] - first[k + 2]) >
            82
          )
            changed++
        return changed
      })
    })
    console.log('Área de movimento no chão em pixels', Math.max(...changes))
    assert(Math.max(...changes) > 180)
    await snap('awake')
    assert.match(await state(), onFloor)
    console.log('OK — movimento visível depois de 4,5 s no chão')
    await page.keyboard.press('4')
    await click('reset')
    await run()
    console.log('OK — cabeça, queda com vida e reposição')
    // Armed and down: the pistol comes out little by little and only points.
    await click('armed')
    await run()
    // With the shotgun, before they get behind something.
    await click('weapon')
    await click('weapon')
    await run(8, 130)
    for (let k = 0; k < 6 && !onFloor.test(await state()); k++) {
      await aimAt(0, SHIN)
      await fire()
      await run(5, 120)
    }
    const labels = new Set()
    for (let k = 0; k < 110 && !labels.has('Apontando'); k++) {
      await run(1, 130)
      labels.add(await state())
    }
    assert(labels.has('Sacando a pistola') && labels.has('Apontando'), [...labels].join(', '))
    assert(!labels.has('Atirando'))
    await snap('pistol')
    await click('pause')
    await run(4, 120)
    const aiming = () => page.locator('#game').evaluate((e) => (advance(1), e.toDataURL()))
    const aimed = await aiming()
    await run(8, 120)
    assert.equal(await aiming(), aimed, 'a pausa não segurou quem aponta do chão')
    await click('continue')
    await click('reset')
    await run()
    assert(!onFloor.test(await state()))
    await click('people')
    await page.keyboard.press('4')
    await run(8, 130)
    console.log('OK — caído no modo Armados saca, só aponta e congela na pausa')
    await aimAt(0, SHIN)
    await steer(toMouse(LEG), 0)
    await fire()
    assert.equal(await read('impact'), 'Perna')
    await run(3, 100)
    assert.equal(await page.locator('.life').first().getAttribute('data-hp'), '71')
    await snap('leg')
    await run(5, 120)
    await aimAt(0, CHEST)
    await fire()
    await run(3, 105)
    await snap('chest')
    await page.keyboard.press('q')
    await run()
    assert.equal(await read('count'), '30')
    await run(20)
    await snap('rifle')
    await page.mouse.down()
    await run(5, 115)
    await page.mouse.up()
    assert(Number(await read('count')) < 29)
    await snap('automatic')
    await click('weapon')
    await run(5, 130)
    assert.equal(await read('count'), '06')
    await snap('shotgun')
    await fire()
    await run(4)
    assert.equal(await read('count'), '05')
    await click('pause')
    await click('camera')
    await run()
    assert.equal(await page.locator('#camera').getAttribute('aria-pressed'), 'true')
    await page.keyboard.down('w')
    await run(3, 110)
    await page.keyboard.up('w')
    await steer(35, 0)
    await snap('free')
    assert.equal(await read('count'), '05')
    await click('camera')
    await page.keyboard.press('4')
    assert.equal(await read('count'), '10')
    await click('dummies')
    await run()
    assert(await page.locator('.life').first().isHidden())
    assert.equal(await read('count'), '12')
    console.log('OK — vida, armas, rajada, câmera livre, troca de modos')
    await fire()
    assert.equal(await read('count'), '11')
    assert.equal(await read('impact'), 'Tórax')
    await snap('fogo')
    await page.keyboard.press('r')
    await run(8, 135)
    assert.equal(await read('count'), '12')
    console.log('OK — tiro, identificação e recarga')
    await click('reset')
    await run()
    await click('settings')
    await page.evaluate(() => {
      for (const [id, value] of [
        ['force', 1.7],
        ['gravity', 4.1],
      ]) {
        const input = document.getElementById(id)
        input.value = value
        input.dispatchEvent(new Event('input'))
      }
    })
    assert.equal(await read('forceVal'), '1,7×')
    assert.equal(await read('gravityVal'), '4,1 m/s²')
    await resume()
    await page.keyboard.press('1')
    assert.equal(await page.locator('.rate[aria-pressed=true]').textContent(), '0,1×')
    await click('pause')
    await steer(0, toMouse(((HEAD - CHEST) * FOCAL) / 7.6))
    await page.mouse.down()
    await page.mouse.up()
    await run()
    assert.equal(await read('count'), '11')
    assert.equal(await read('impact'), 'Tórax')
    let steps = 0
    while (steps < 5 && (await read('impact')) !== 'Cabeça') {
      await click('step')
      steps++
    }
    assert.equal(steps, 2)
    await snap('passo')
    await click('continue')
    await run(2, 130)
    await click('reset')
    await run()
    assert.equal(await read('count'), '12')
    assert.equal(await read('forceVal'), '1,7×')
    await click('settings')
    // The picture can get lighter, and the automatic one is sharp in a pause.
    const picture = async (level) => {
      await page.evaluate((v) => document.querySelector(`[name=quality][value=${v}]`).click(), level)
      await run()
      return page.locator('#game').evaluate((c) => c.width)
    }
    assert.equal(await picture('high'), 800)
    assert((await picture('low')) < 800, 'qualidade baixa desenha menos pixels')
    await click('restore')
    await run()
    assert(await page.locator('[name=quality][value=auto]').isChecked())
    assert(await page.locator('#realAim').isChecked())
    await exact()
    assert.equal(await page.locator('#game').evaluate((c) => c.width), 800)
    await resume()
    assert.equal(await read('gravityVal'), '9,8 m/s²')
    console.log('OK — física, pausa, avanço, câmera lenta e reinício')
    await page.keyboard.press('3')
    let from = origin
    for (const place of places) {
      await steer(place[0] - from[0], place[1] - from[1])
      from = place
      await fire()
      await run(3, 140)
    }
    assert((await read('toast')).includes('3 alvos'))
    assert.equal(await read('count'), '09')
    await snap('quedas')
    console.log('OK — três alvos derrubados')
    // Free movement beyond the old shooting box (z < 2.61) without breaking the camera or HUD.
    await click('people')
    await run(2, 60)
    const beforeWalk = await locations()
    await page.keyboard.down('w')
    await run(14, 120)
    await page.keyboard.up('w')
    const afterWalk = await locations()
    assert(afterWalk.some((x, i) => Math.abs(x - beforeWalk[i]) > 20))
    console.log('OK — movimentação livre além da antiga área de tiro')
    // The camera stays put while the pause menu is open.
    await page.evaluate(() => document.exitPointerLock())
    await free()
    await run()
    const still = await locations()
    await steer(150, 0)
    assert.deepEqual(await locations(), still)
    // Going back to the title puts everyone back in place.
    await press('leave')
    await run()
    assert.equal(await menu(), 'title')
    await press('play')
    await captured()
    await run(2)
    assert(await page.locator('.life').first().isVisible())
    assert(!(await shown('menu')))
    // The yard: no free camera, running and crouching. Restarting before each
    // measure keeps the attackers away for the few seconds it takes.
    await page.evaluate(() => document.exitPointerLock())
    await free()
    await press('leave')
    await press('attack')
    await press('play')
    await captured()
    await run(4)
    assert.equal(await read('spot'), 'Pátio de cargas')
    for (const id of ['where', 'camera']) assert(!(await shown(id)), id + ' no pátio')
    assert.equal(await page.locator('.life:visible').count(), 0)
    await snap('patio')
    // Building one for the video card stops the picture. None is left for the
    // middle of the fight: shots, blood, smoke and falls are ready by now.
    const programs = () => page.evaluate(() => window.programs)
    const built = await programs()
    assert(built > 8)
    // The open scene is slow to draw without a video card.
    await page.locator('[name=quality][value=low]').evaluate((e) => e.click())
    // Facing the east wall, the readout tells how far it still is.
    const east = async () => {
      await click('reset')
      await run(2)
      await steer(Math.PI / 2 / 0.0022, 0)
    }
    await east()
    await snap('leste')
    const range = async () => {
      await fire()
      await run(2, 60)
      assert.equal(await read('impact'), 'Estrutura')
      return parseFloat((await read('distance')).replace(',', '.'))
    }
    const go = async (rest, ...keys) => {
      const start = await range()
      await run(rest, 100)
      for (const k of keys) await page.keyboard.down(k)
      await run(20, 50)
      for (const k of keys.reverse()) await page.keyboard.up(k)
      await run(5, 100)
      return start - (await range())
    }
    const walked = await go(18, 'w'),
      // Right after a shot, too.
      ran = await go(0, 'Shift', 'w')
    console.log('Em um segundo: andando', walked.toFixed(1), 'm, correndo', ran.toFixed(1), 'm')
    assert(walked > 2 && walked < 3.2 && ran > 3.6 && ran < 5.2)
    await east()
    await page.keyboard.press('c')
    await run(5, 100)
    await snap('agachado')
    const down = () => page.locator('#duckTouch').evaluate((e) => e.classList.contains('active'))
    assert(await down(), 'C agacha')
    const crept = await go(18, 'w')
    assert(crept > 0.8 && crept < walked * 0.7, 'agachado anda mais devagar ' + crept)
    // Behind cover a shot is up and down again. The crosshair shows how
    // far the weapon is raised.
    const raised = () => page.locator('#aim').evaluate((e) => +e.style.opacity * 2 - 1)
    await run(20, 50)
    assert((await raised()) < 0.05)
    await page.mouse.down()
    await page.mouse.up()
    const up = await page.locator('#aim').evaluate((e) => {
      let frames = 0,
        peak = 0
      for (let i = 0; i < 120; i++) {
        advance(16.7)
        const now = +e.style.opacity * 2 - 1
        peak = Math.max(peak, now)
        if (now > 0.2) frames++
      }
      return { peak, time: frames / 60 }
    })
    console.log('Fora da proteção por', up.time.toFixed(2), 's a cada tiro')
    assert(up.peak > 0.8 && up.time < 0.5, 'demorou para voltar à proteção')
    // Running stands back up.
    await page.keyboard.down('Shift')
    await page.keyboard.down('d')
    await run(6)
    await page.keyboard.up('d')
    await page.keyboard.up('Shift')
    assert(!(await down()), 'correr levanta')
    await page.keyboard.press('n')
    await run(2)
    assert.equal(await page.locator('.life:visible').count(), 0, 'N não traz personagens')
    // Standing in the open, the attackers get the player in the end.
    await click('reset')
    await run(2)
    const health = async () => parseInt(await read('vitalText'))
    // Up to 45 seconds, stopping at the very frame it happens.
    const until = async (what, how) => {
      const done = await page.evaluate((how) => {
        const id = (id) => document.getElementById(id)
        for (let i = 0; i < 750; i++) {
          if (how === 'hit' ? id('vitalText').textContent < 100 : id('menu').className === 'over')
            return true
          advance(60)
        }
      }, how)
      assert(done, what)
    }
    assert.equal(await health(), 100)
    await until('ninguém acertou o jogador', 'hit')
    await snap('atingido')
    assert(await shown('pain'))
    assert(await page.locator('#danger i').evaluateAll((l) => l.some((e) => +e.style.opacity > 0)))
    // The pause holds everything, and so does letting go of the mouse.
    await page.evaluate(() => document.exitPointerLock())
    await free()
    assert.equal(await menu(), 'pause')
    assert(!(await shown('modes')))
    const held = await health()
    await run(60, 60)
    assert.equal(await health(), held, 'a pausa não segurou o ataque')
    await page.locator('#blood').evaluate((e) => e.click())
    await press('resume')
    await captured()
    await until('o jogador não caiu', 'over')
    await snap('caiu')
    assert.equal(await programs(), built, 'programas da placa refeitos no meio da luta')
    assert.equal(await read('menuTitle'), 'Você caiu')
    for (const id of ['again', 'leave', 'tally']) assert(await shown(id), id)
    for (const id of ['resume', 'restart', 'play']) assert(!(await shown(id)), id)
    await free()
    await press('again')
    await captured()
    await run(3)
    assert.equal(await health(), 100)
    assert(!(await shown('menu')))
    await page.locator('#blood').evaluate((e) => e.click())
    console.log('OK — ataque: vida, direção do tiro, pausa, queda e tentar de novo')
    await page.evaluate(() => document.exitPointerLock())
    await free()
    assert.equal(await menu(), 'pause')
    await press('leave')
    await press('training')
    await page.locator('[name=quality][value=auto]').evaluate((e) => e.click())
    await press('play')
    await captured()
    await run(3)
    assert.equal(await read('where'), 'NPCs')
    assert(await shown('camera'))
    assert.equal(await page.locator('.life:visible').count(), 3)
    await fire()
    await run(3)
    assert.equal(await read('impact'), 'Tórax')
    console.log('OK — pátio, correr, agachar e volta ao treino')
    // The arsenal opens over the pause, and what is done there stays done.
    await page.evaluate(() => document.exitPointerLock())
    await free()
    await press('arsenal')
    await run(2)
    assert(await shown('workshop'))
    assert(!(await shown('menu')))
    const option = (list, i) => page.locator('#' + list + ' button').nth(i)
    const bars = () => page.locator('#wsBars').innerText()
    const bench = async () => (
      await run(3),
      page.locator('#game').evaluate((e) => (advance(1), e.toDataURL()))
    )
    assert.equal(await page.locator('#wsGuns button').count(), 4)
    await option('wsGuns', 3).click()
    const plainGun = [await bars(), await bench()]
    await option('wsSlots', 1).click()
    assert.equal(await page.locator('#wsParts button').count(), 3)
    await option('wsParts', 1).click()
    await page.mouse.move(797, 3)
    assert.notEqual(await bars(), plainGun[0], 'o silenciador não muda a arma')
    assert.notEqual(await bench(), plainGun[1], 'o silenciador não aparece na arma')
    await snap('arsenal')
    await press('wsCarry')
    // Escape goes back to the menu it came from, and only there to the game.
    await page.keyboard.press('Escape')
    assert(!(await shown('workshop')))
    assert.equal(await menu(), 'pause')
    await page.reload()
    await page.waitForFunction(() => window.isReady(), null, { polling: 100 })
    await run(2)
    await press('arsenal')
    await run(2)
    await option('wsGuns', 3).click()
    await option('wsSlots', 1).click()
    assert.equal(
      await option('wsParts', 1).getAttribute('aria-pressed'),
      'true',
      'a peça não ficou salva',
    )
    const tuned = await bars()
    await press('wsBack')
    assert.equal(await menu(), 'title')
    // The attack is played with the pistol and the weapon that was chosen.
    await press('attack')
    await run(2)
    await press('play')
    await captured()
    await run(3)
    const ready = await programs()
    assert.equal(await read('count'), '12')
    await page.keyboard.press('q')
    await run(40)
    assert.equal(await read('count'), '05')
    await page.keyboard.press('5')
    await run()
    assert((await read('toast')).includes('ficou no Arsenal'))
    assert.equal(await read('count'), '05')
    await page.mouse.down({ button: 'right' })
    await run(40)
    assert(await shown('scope'))
    await fire()
    await run(8)
    assert.equal(await read('count'), '04')
    await snap('sniperPatio')
    await page.mouse.up({ button: 'right' })
    await page.keyboard.press('4')
    await run(20)
    assert.equal(await read('count'), '12')
    assert.equal(await programs(), ready, 'programas da placa refeitos ao usar a arma modificada')
    await page.evaluate(() => document.exitPointerLock())
    await free()
    await press('arsenal')
    await run(2)
    await option('wsGuns', 3).click()
    await press('wsFactory')
    await page.mouse.move(797, 3)
    assert(tuned !== (await bars()) && (await bars()) === plainGun[0], 'não voltou às peças de fábrica')
    await press('wsBack')
    assert.equal(await menu(), 'pause')
    console.log('OK — arsenal: peças, barras, escolha salva e arma levada para o ataque')
    assert.deepEqual(errors, [])
    await page.close()
    // Where the browser refuses to capture it, the bare mouse steers.
    const plain = await browser.newPage({ viewport: { width: 800, height: 500 } })
    plain.on('pageerror', (e) => errors.push(e))
    await plain.addInitScript(() => {
      Element.prototype.requestPointerLock = () => Promise.reject(new Error('negado'))
    })
    await plain.goto(url)
    await plain.waitForFunction(() => document.querySelector('#loading').style.opacity === '0')
    const left = () =>
      plain
        .locator('.life')
        .first()
        .evaluate((e) => e.getBoundingClientRect().left)
    await plain.locator('#play').click()
    await plain.waitForFunction(() => document.body.classList.contains('steering'))
    // No capture to lose here, so the key itself opens and closes the menu.
    await plain.keyboard.press('Escape')
    assert.equal(await plain.locator('#menu').getAttribute('class'), 'pause')
    await plain.keyboard.press('Escape')
    assert(await plain.locator('#menu').isHidden())
    await plain.mouse.move(400, 250)
    await plain.waitForTimeout(250)
    const before = await left()
    await plain.mouse.move(300, 250)
    await plain.waitForTimeout(250)
    assert((await left()) - before > 60)
    await plain.mouse.click(300, 250)
    await plain.waitForFunction(() => document.querySelector('#count').textContent === '11')
    await plain.close()
    console.log('OK — soltar o mouse e navegador sem captura')
    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    mobile.on('pageerror', (e) => errors.push(e))
    await mobile.goto(url)
    await mobile.waitForFunction(() => document.querySelector('#loading').style.opacity === '0')
    assert.equal(await mobile.locator('#stick').isVisible(), false)
    if (saved) await mobile.screenshot({ path: saved + '/mobileMenu.jpg', quality: 92 })
    await mobile.locator('#play').tap()
    assert.equal(await mobile.locator('#stick').isVisible(), true)
    assert.equal(await mobile.locator('#fireTouch').isVisible(), true)
    // Ensure touch buttons do not overlap each other on a 390px screen.
    const boxes = await Promise.all(
      ['stick', 'reloadTouch', 'zoomTouch', 'fireTouch'].map((id) =>
        mobile.locator('#' + id).boundingBox(),
      ),
    )
    const overlap = (a, b) =>
      a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) assert.equal(overlap(boxes[i], boxes[j]), false)
    if (saved) await mobile.screenshot({ path: saved + '/touch.jpg', quality: 92 })
    // Tapping directly on the canvas must NOT fire on mobile.
    await mobile.touchscreen.tap(195, 422)
    await mobile.waitForTimeout(200)
    assert.equal(await mobile.locator('#count').textContent(), '12')
    // Dedicated ATIRAR button fires at the fixed center aim.
    await mobile.locator('#fireTouch').tap()
    // Fired as the weapon comes up, the shot lands somewhere on the body.
    await mobile.waitForFunction(() =>
      /Tórax|Abdômen|Braço|Antebraço|Mão|Quadril|Cabeça/.test(
        document.querySelector('#impact').textContent,
      ),
    )
    assert.equal(await mobile.locator('#ring').isVisible(), true)
    assert.equal(await mobile.locator('#count').textContent(), '11')
    // Holding ATIRAR with the rifle fires automatic bursts.
    await mobile.locator('#weapon').tap()
    await mobile.waitForFunction(() => document.querySelector('#count').textContent === '30')
    const fireBox = await mobile.locator('#fireTouch').boundingBox()
    const fx = fireBox.x + fireBox.width / 2
    const fy = fireBox.y + fireBox.height / 2
    await mobile.evaluate(
      ({ x, y }) => {
        const el = document.getElementById('fireTouch')
        el.dispatchEvent(
          new PointerEvent('pointerdown', {
            pointerId: 77,
            pointerType: 'touch',
            clientX: x,
            clientY: y,
            bubbles: true,
          }),
        )
      },
      { x: fx, y: fy },
    )
    await mobile.waitForFunction(() => Number(document.querySelector('#count').textContent) < 28)
    await mobile.evaluate(
      ({ x, y }) => {
        const el = document.getElementById('fireTouch')
        el.dispatchEvent(
          new PointerEvent('pointerup', {
            pointerId: 77,
            pointerType: 'touch',
            clientX: x,
            clientY: y,
            bubbles: true,
          }),
        )
      },
      { x: fx, y: fy },
    )
    await mobile.locator('#openMenu').tap()
    await mobile.locator('#armed').tap()
    await mobile.locator('#resume').tap()
    await mobile.waitForFunction(
      () =>
        document.querySelector('.life em').textContent === 'Patrulha' ||
        document.querySelector('.life em').textContent === 'Vigiando',
    )
    if (saved) await mobile.screenshot({ path: saved + '/mobileArmed.jpg', quality: 92 })
    assert.equal(await mobile.locator('#count').textContent(), '30')
    // Two more buttons in the yard, clear of the others.
    assert(!(await mobile.locator('#runTouch').isVisible()))
    await mobile.locator('#openMenu').tap()
    await mobile.locator('#leave').tap()
    await mobile.locator('#attack').tap()
    await mobile.locator('#play').tap()
    const inYard = await Promise.all(
      ['stick', 'reloadTouch', 'zoomTouch', 'fireTouch', 'runTouch', 'duckTouch'].map((id) =>
        mobile.locator('#' + id).boundingBox(),
      ),
    )
    for (let i = 0; i < inYard.length; i++)
      for (let j = i + 1; j < inYard.length; j++) assert.equal(overlap(inYard[i], inYard[j]), false)
    const lit = (id) => mobile.locator('#' + id).evaluate((e) => e.classList.contains('active'))
    await mobile.locator('#duckTouch').tap()
    assert(await lit('duckTouch'))
    await mobile.locator('#runTouch').tap()
    assert(await lit('runTouch'))
    // The health sits clear of the buttons. On a phone there is no mouse to wait for.
    const vital = await mobile.locator('#vital').boundingBox()
    for (const b of [...inYard, await mobile.locator('nav').boundingBox()])
      assert.equal(overlap(vital, b), false)
    if (saved) await mobile.screenshot({ path: saved + '/mobilePatio.jpg', quality: 92 })
    assert.deepEqual(errors, [])
    console.log('OK — toque em orientação vertical (mira fixa + botão ATIRAR + rajada), sem erros')
  } finally {
    server.close()
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
