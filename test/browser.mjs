import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 844, height: 390 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() => {
    // Measure the actual audio graph before it reaches the test browser's muted output.
    const original = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        window.analyser = this.context.createAnalyser()
        original.call(this, window.analyser)
      }
      return original.call(this, target, ...args)
    }
  })
  await page.goto(
    process.argv.includes('--dev') ? 'http://127.0.0.1:5173' : pathToFileURL('dist/index.html').href,
  )
  const panel = page.locator('dialog')
  const click = (id) => page.locator('#' + id).click()
  const state = (selector) => page.locator(selector).isVisible()
  const wait = (fn) => page.waitForFunction(fn, null, { timeout: 8000 })
  await click('help')
  assert.ok(await state('#guide'))
  await click('resume')
  await click('sound')
  assert.ok(await state('#sound.muted'))
  await click('sound')
  const session = await page.context().newCDPSession(page)
  const touch = (type, points) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
  const fingers = [
    [775, 320],
    [73, 320],
  ]
  // The first tap releases before the hold to allow motion permission.
  await page.touchscreen.tap(410, 260)
  await wait(() => document.querySelector('#gyro').textContent.includes('オフ'))
  assert.equal(await page.locator('#fire').count(), 0)
  await wait(() => document.querySelector('#fill').style.transform !== 'scaleX(1)')
  await wait(() => {
    const values = new Float32Array(window.analyser.fftSize)
    window.analyser.getFloatTimeDomainData(values)
    return values.some((n) => Math.abs(n) > 0.002)
  })
  await touch('touchStart', fingers)
  fingers[0][0] -= 75
  await touch('touchMove', fingers)
  await wait(() => !!document.querySelector('#jump.active') && !!document.querySelector('#roll.charging'))
  const tilt = (gamma) =>
    page.evaluate((gamma) => {
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 60, gamma }))
    }, gamma)
  await tilt(0)
  await tilt(68)
  await wait(() => document.querySelector('#arrow').style.display === 'block')
  await touch('touchStart', [...fingers, [410, 260]])
  await wait(() => document.querySelector('#notice').textContent.includes('リセット'))
  await wait(() => document.querySelector('#arrow').style.display === 'none')
  await touch('touchEnd', [])
  await click('pause')
  assert.ok(await panel.isVisible())
  await click('restart')
  await wait(() => document.querySelector('#fill').style.transform === 'scaleX(1)')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.mouse.click(200, 400)
  await wait(() => document.querySelector('#fill').style.transform !== 'scaleX(1)')
  await page.keyboard.press('e')
  await wait(() => !!document.querySelector('#roll.charging'))
  await wait(() => document.querySelector('#warning.wave')?.textContent.includes('射撃無効'))
  await wait(() => !!document.querySelector('#jump.leap'))
  await page.keyboard.press('Escape')
  assert.ok(await panel.isVisible())
  await click('resume')
  await panel.waitFor({ timeout: 40000 })
  assert.equal(await page.locator('#heading').textContent(), 'ゲームオーバー')
  await click('resume')
  await wait(() => document.querySelector('#hp').textContent === '100')
  assert.deepEqual(errors, [])
  console.log(
    'PASS: built HTML, auto-fire, swipe roll + jump, audio, gyro events, three-finger reset, pause, keyboard, attack warning, loss and retry',
  )
} catch (error) {
  const page = browser.contexts()[0].pages()[0]
  console.error(
    await page.evaluate(() => [
      typeof DeviceOrientationEvent.requestPermission,
      document.querySelector('#gyro').textContent,
      document.querySelector('#notice').textContent,
    ]),
    error,
  )
  throw error
} finally {
  await browser.close()
}
