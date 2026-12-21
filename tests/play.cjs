const { chromium } = require('playwright')
const fs = require('node:fs'),
  http = require('node:http'),
  assert = require('node:assert/strict')
const html = fs.readFileSync('dist/index.html')
// Each part opens its own page and depends on no other. PARTES=patrulha,toque
// runs only some of them, for example to split the suite into two processes.
const all = ['patrulha', 'npcs', 'manequins', 'camera', 'toque']
const chosen = process.env.PARTES?.split(',') || all
assert(
  chosen.every((name) => all.includes(name)),
  'Partes disponíveis: ' + all.join(', '),
)
const options = {
  headless: true,
  args: [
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
    const errors = []
    const saved = process.env.CAPTURES
    if (chosen.some((name) => name !== 'toque')) await desktop()
    if (chosen.includes('toque')) await touch()
    assert.deepEqual(errors, [])
    async function desktop() {
      const context = await browser.newContext({ viewport: { width: 800, height: 500 } })
      let page
      async function open(name) {
        if (!chosen.includes(name)) return false
        await page?.close()
        page = await context.newPage()
        page.setDefaultTimeout(40000)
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
        })
        await page.goto(url)
        await page.waitForFunction(() => window.isReady(), null, { polling: 100 })
        await run()
        return true
      }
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
      const states = () => page.locator('.life em').allTextContents()
      const locations = () =>
        page.locator('.life').evaluateAll((m) => m.map((x) => x.getBoundingClientRect().left))
      const state = () => page.locator('.life em').first().textContent()
      if (await open('patrulha')) {
        assert.equal(await page.locator('.life').first().getAttribute('data-hp'), '100')
        await snap('initial')
        await page.keyboard.press('n')
        await run(2, 100)
        assert.equal(await page.locator('#armed').getAttribute('aria-pressed'), 'true')
        await snap('armed')
        const initial = await locations()
        await run(8, 130)
        assert((await locations()).some((x, i) => Math.abs(x - initial[i]) > 14))
        await snap('walk')
        await page.mouse.click(463, 297)
        await run(1, 38)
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
      }
      if (await open('npcs')) {
        await page.mouse.click(399, 211)
        await run(1, 38)
        await run(4, 125)
        assert.equal(await read('impact'), 'Cabeça')
        assert.equal(await state(), 'Atordoado')
        await snap('head')
        await page.keyboard.press('6')
        await click('reset')
        await run()
        await page.mouse.click(379, 354)
        await run(1, 38)
        await run(14, 130)
        assert.equal(await state(), 'No chão')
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
        assert.equal(await state(), 'No chão')
        console.log('OK — movimento visível depois de 4,5 s no chão')
        await page.keyboard.press('4')
        await click('reset')
        await run()
        console.log('OK — cabeça, queda com vida e reposição')
        await page.mouse.click(379, 354)
        await run(1, 38)
        assert.equal(await read('impact'), 'Perna')
        await run(3, 100)
        assert.equal(await page.locator('.life').first().getAttribute('data-hp'), '71')
        await snap('leg')
        await run(5, 120)
        await page.mouse.click(397, 251)
        await run(1, 35)
        await run(3, 105)
        await snap('chest')
        await page.keyboard.press('q')
        await run()
        assert.equal(await read('count'), '30')
        await snap('carbine')
        await page.mouse.move(400, 261)
        await page.mouse.down()
        await run(5, 115)
        await page.mouse.up()
        assert(Number(await read('count')) < 29)
        await snap('automatic')
        await click('weapon')
        await run(5, 130)
        assert.equal(await read('count'), '06')
        await snap('shotgun')
        await page.mouse.click(580, 240)
        await run(2, 55)
        assert.equal(await read('count'), '05')
        await click('pause')
        await click('camera')
        await run()
        assert.equal(await page.locator('#camera').getAttribute('aria-pressed'), 'true')
        await page.keyboard.down('w')
        await run(3, 110)
        await page.keyboard.up('w')
        await page.mouse.move(402, 241)
        await page.mouse.down({ button: 'right' })
        await page.mouse.move(435, 240)
        await page.mouse.up({ button: 'right' })
        await run()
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
      }
      if (await open('manequins')) {
        await click('dummies')
        await run()
        await page.mouse.click(400, 250)
        await run()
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
        await click('back')
        await page.keyboard.press('1')
        assert.equal(await page.locator('.rate[aria-pressed=true]').textContent(), '0,1×')
        await click('pause')
        await page.mouse.click(400, 210)
        await run()
        assert.equal(await read('count'), '11')
        assert.equal(await read('impact'), 'Tórax')
        await click('step')
        await click('step')
        await run()
        assert.equal(await read('impact'), 'Cabeça')
        await snap('passo')
        await click('continue')
        await run(2, 130)
        await click('reset')
        await run()
        assert.equal(await read('count'), '12')
        assert.equal(await read('forceVal'), '1,7×')
        await click('settings')
        await click('restore')
        await click('back')
        assert.equal(await read('gravityVal'), '9,8 m/s²')
        console.log('OK — física, pausa, avanço, câmera lenta e reinício')
        await page.keyboard.press('3')
        await page.mouse.click(400, 250)
        await run()
        await run(3, 140)
        await page.mouse.click(272, 239)
        await run()
        await run(3, 140)
        await page.mouse.click(580, 240)
        await run()
        await run(3, 140)
        assert((await read('toast')).includes('3 alvos'))
        assert.equal(await read('count'), '09')
        await snap('quedas')
        console.log('OK — três alvos derrubados')
      }
      if (await open('camera')) {
        // Free movement beyond the old shooting box (z < 2.61) without breaking the camera or HUD.
        await run(2, 60)
        const beforeWalk = await locations()
        await page.keyboard.down('w')
        await run(14, 120)
        await page.keyboard.up('w')
        const afterWalk = await locations()
        assert(afterWalk.some((x, i) => Math.abs(x - beforeWalk[i]) > 20))
        console.log('OK — movimentação livre além da antiga área de tiro')

        // Three labels of standing targets are enough to read the view:
        // they slide together when it turns and spread when it zooms in.
        // A label that leaves the screen is hidden and does not count.
        await page.keyboard.press('t')
        await run(8, 60)
        const home = await locations()
        const moved = (a, b) => {
          const pairs = a.map((x, i) => [x, b[i]]).filter((m) => m[0] && m[1])
          assert(pairs.length > 1, 'Dois alvos precisam continuar na tela: ' + [a, b])
          return pairs.map(([x, y]) => Math.round((x - y) * 10) / 10)
        }
        const width = (a) => Math.max(...a) - Math.min(...a)
        const still = (a, b, limit = 2) => moved(a, b).every((x) => Math.abs(x) < limit)

        // Strafing changes the position and never turns the view back.
        await page.keyboard.down('d')
        await run(6, 60)
        await page.keyboard.up('d')
        await run(10, 60)
        const strafed = await locations()
        assert(
          moved(strafed, home).every((x) => x < -45),
          'Andar de lado não pode girar a câmera: ' + moved(strafed, home),
        )
        await run(10, 60)
        assert(still(await locations(), strafed), 'A câmera precisa parar com o jogador')
        await page.keyboard.press('Home')
        await run(14, 60)
        const centred = await locations()
        const middle = (a) => a.reduce((x, y) => x + y) / a.length
        assert(Math.abs(middle(centred) - middle(home)) < 40, 'Home volta a enquadrar os alvos')

        // Arrow keys turn, with a short ease in and out.
        await page.keyboard.down('ArrowLeft')
        await run(3, 60)
        await page.keyboard.up('ArrowLeft')
        await run(10, 60)
        const turned = await locations()
        assert(
          moved(turned, centred).every((x) => x > 60),
          'As setas giram a câmera: ' + moved(turned, centred),
        )
        await run(6, 60)
        assert(still(await locations(), turned), 'A câmera precisa parar de girar')

        // The free camera gives the same shoulder view back.
        await page.keyboard.press('c')
        await page.keyboard.down('w')
        await run(8, 60)
        await page.keyboard.up('w')
        await run(4, 60)
        assert(!still(await locations(), turned, 12))
        await page.keyboard.press('c')
        await run(10, 60)
        assert(still(await locations(), turned, 4), 'C conserva a visão do ombro')

        // Hold the right button to aim. Moving the mouse now turns the view
        // around a fixed crosshair, and the left button fires at the centre.
        await page.keyboard.press('t')
        await run(8, 60)
        await page.mouse.move(380, 250)
        await page.mouse.down({ button: 'right' })
        await run(12, 60)
        const aimed = await locations()
        assert(width(aimed) > width(home) * 1.2, 'O botão direito aproxima a mira')
        await snap('mira')
        await page.mouse.move(440, 250, { steps: 4 })
        await run(8, 60)
        const swept = await locations()
        assert(
          moved(swept, aimed).every((x) => x < -40),
          'Com a mira, o mouse gira a visão',
        )
        await page.mouse.move(380, 250, { steps: 4 })
        await run(8, 60)
        // The people sway a little while they stand, so compare the average.
        const returned = moved(await locations(), aimed)
        assert(Math.abs(middle(returned)) < 4, 'O caminho de volta devolve a mira: ' + returned)
        await page.mouse.down()
        await page.mouse.up()
        await run(3, 38)
        assert.equal(await read('count'), '11')
        assert.equal(await read('impact'), 'Tórax')
        await page.mouse.up({ button: 'right' })
        await run(14, 60)
        assert(width(await locations()) < width(aimed) * 0.9, 'Soltar o botão afasta a mira')

        // Nothing walks or drifts while the scene is paused.
        await page.keyboard.press('t')
        await run(8, 60)
        await page.keyboard.down('a')
        await run(4, 60)
        await page.keyboard.press('Space')
        await run(2, 60)
        const frozen = await locations()
        await run(12, 60)
        assert.deepEqual(await locations(), frozen, 'A pausa congela o passo e a câmera')
        await page.keyboard.up('a')
        console.log('OK — andar de lado, Home, setas, câmera livre, mira e pausa')
      }
      await context.close()
    }
    async function touch() {
      const mobile = await browser.newPage({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      })
      mobile.on('pageerror', (e) => errors.push(e))
      await mobile.goto(url)
      await mobile.waitForFunction(() => document.querySelector('#loading').style.opacity === '0')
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
      await mobile.waitForFunction(() => document.querySelector('#impact').textContent === 'Tórax')
      assert.equal(await mobile.locator('#count').textContent(), '11')
      // Holding ATIRAR with the carbine fires automatic bursts.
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
      // The finger that holds ATIRAR can also correct the aim.
      const labels = () =>
        mobile
          .locator('.life')
          .evaluateAll((m) => m.map((x) => x.getBoundingClientRect().left + scrollX))
      await mobile.locator('#reset').evaluate((e) => e.click())
      await mobile.waitForTimeout(600)
      const straight = await labels()
      await mobile.evaluate(
        ({ x, y }) => {
          const el = document.getElementById('fireTouch')
          const send = (type, dx) =>
            el.dispatchEvent(
              new PointerEvent(type, {
                pointerId: 78,
                pointerType: 'touch',
                clientX: x + dx,
                clientY: y,
                bubbles: true,
              }),
            )
          send('pointerdown', 0)
          for (let dx = -2; dx >= -8; dx -= 2) send('pointermove', dx)
          send('pointerup', -8)
        },
        { x: fx, y: fy },
      )
      await mobile.waitForFunction(
        (from) => {
          const m = [...document.querySelectorAll('.life')]
          const seen = m.map((x, i) => [x.hidden, x.getBoundingClientRect().left - from[i]])
          const shown = seen.filter(([hidden]) => !hidden)
          return shown.length && shown.every(([, dx]) => dx > 15)
        },
        straight,
        { timeout: 20000 },
      )
      await mobile.locator('#reset').evaluate((e) => e.click())
      await mobile.locator('#armed').tap()
      await mobile.waitForFunction(
        () =>
          document.querySelector('.life em').textContent === 'Patrulha' ||
          document.querySelector('.life em').textContent === 'Vigiando',
      )
      if (saved) await mobile.screenshot({ path: saved + '/mobileArmed.jpg', quality: 92 })
      assert.equal(await mobile.locator('#count').textContent(), '30')
      assert.deepEqual(errors, [])
      await mobile.close()
      console.log(
        'OK — toque em orientação vertical (mira fixa + botão ATIRAR + rajada), sem erros',
      )
    }
  } finally {
    server.close()
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
