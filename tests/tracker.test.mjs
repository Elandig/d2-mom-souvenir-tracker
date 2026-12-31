import { after, before, test } from 'node:test'
import { readdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { monitorPhoto } from './photo.mjs'
import catalogue from '../src/catalogue.json' with { type: 'json' }
import missing from './fixtures/missing.json' with { type: 'json' }

const ids = catalogue.items.map((item) => item.id)
const screenshot = 'tests/fixtures/game.png'
let server, browser

before(async () => {
  server = await preview({ base: '/d2-mom-souvenir-tracker/', preview: { host: '127.0.0.1' } })
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL })
})
after(async () => {
  await browser?.close()
  await server?.close()
})

async function openTracker(t) {
  const page = await browser.newPage()
  t.after(() => page.close())
  page.setDefaultTimeout(10000)
  await page.goto(server.resolvedUrls.local[0])
  return page
}

async function saveScan(page, absent) {
  await page.getByText('Save progress').click()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('midway-of-madness.souvenirs.v1')))
  assert.deepEqual(saved.collected.sort(), ids.filter((id) => !absent.includes(id)).sort())
}

test('scan the original screenshot, reload progress and rank heroes', async (t) => {
  const page = await openTracker(t)
  await page.locator('input[type=file]:not([capture])').setInputFiles(screenshot)
  await page.getByText('Matches the visible progress counter').waitFor()
  await page.getByRole('button', { name: 'Review all' }).click()
  await page.locator('.review .art').first().hover()
  const tooltip = page.getByRole('tooltip')
  await tooltip.getByText('Collected', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await tooltip.waitFor({ state: 'detached' })
  assert.equal(await page.getByRole('dialog').isVisible(), true)
  await saveScan(page, missing)
  await page.reload()
  await page.locator('progress[value="130"]').waitFor()
  assert.deepEqual(await page.locator('.stat b').allTextContents(), ['72', '58', '2'])
  const rows = page.locator('.hero-row')
  assert.equal(await rows.count(), 29)
  assert.match(await rows.first().textContent(), /Dazzle/)
  assert.equal(await rows.first().locator('.available b').textContent(), '4')
  await rows.first().locator('.row').click()
  await page.getByRole('button', { name: "Paragon's Hammer", exact: true }).click()
  assert.equal(await rows.first().locator('.available b').textContent(), '3')
})

test('scan low-resolution monitor photos without placing corners', async (t) => {
  const page = await openTracker(t)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/game.png', (route) => route.fulfill({ path: screenshot }))
  const shots = [
    {
      width: 576,
      height: 1280,
      scale: 0.47,
      pitch: 0.2,
      yaw: 0,
      roll: 0,
      blur: 0.55,
      quality: 0.64,
      tint: 48,
    },
    {
      width: 800,
      height: 1550,
      scale: 0.52,
      pitch: 0.18,
      yaw: -0.06,
      roll: 0.12,
      blur: 0.89,
      quality: 0.53,
      tint: 57,
    },
  ]
  for (const shot of shots) {
    const jpeg = await page.evaluate(monitorPhoto, shot)
    const picker = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Use camera' }).click()
    const camera = await picker
    assert.equal(await camera.element().getAttribute('capture'), 'environment')
    await camera.setFiles({
      name: 'monitor.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from(jpeg, 'base64'),
    })
    await page.locator('.results, .calibration').waitFor()
    assert.equal(await page.locator('.calibration').count(), 0)
    assert.equal(await page.getByLabel('Grid size').inputValue(), '184')
    assert.equal(await page.getByLabel('Collected count').inputValue(), '130')
    await saveScan(page, missing)
    assert.equal(await page.locator('progress').getAttribute('max'), '184')
  }
})

async function uploadGrid(page, absent, extra = false) {
  const grid = await page.evaluate(
    async ({ ids, absent, extra }) => {
      const atlas = new Image()
      atlas.src = 'souvenirs.png'
      await atlas.decode()
      const portrait = new Image()
      portrait.src = 'heroes.png'
      await portrait.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 869
      canvas.height = 1177
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#18202a'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      const order = extra ? [...ids, 'new-item'] : [...ids]
      order.sort().sort((a, b) => Number(absent.includes(a)) - Number(absent.includes(b)))
      for (const [i, id] of order.entries()) {
        const index = ids.indexOf(id)
        const x = 41 + (i % 12) * 67
        const y = 132 + Math.floor(i / 12) * 67
        ctx.save()
        ctx.beginPath()
        ctx.arc(x, y, 27, 0, Math.PI * 2)
        ctx.lineWidth = 3
        ctx.strokeStyle = absent.includes(id) ? '#747475' : '#c29d50'
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(x, y, 20, 0, Math.PI * 2)
        ctx.clip()
        if (absent.includes(id)) ctx.filter = 'grayscale(1) brightness(.66)'
        if (index < 0) {
          const size = portrait.height / 8
          ctx.drawImage(portrait, (portrait.width / 4 - size) / 2, 0, size, size, x - 20, y - 20, 40, 40)
        } else
          ctx.drawImage(atlas, (index % 16) * 32, Math.floor(index / 16) * 32, 32, 32, x - 20, y - 20, 40, 40)
        ctx.restore()
      }
      return canvas.toDataURL().split(',')[1]
    },
    { ids, absent, extra },
  )
  await page.locator('input[type=file]:not([capture])').setInputFiles({
    name: 'grid.png',
    mimeType: 'image/png',
    buffer: Buffer.from(grid, 'base64'),
  })
}

test('recognize the 129-item regression grid', async (t) => {
  const page = await openTracker(t)
  const absent = [...missing, 'double-bubble']
  await uploadGrid(page, absent)
  await saveScan(page, absent)
  assert.deepEqual(await page.locator('.stat b').allTextContents(), ['71', '58', '2'])
})

test('track a new souvenir as it moves from missing to collected', async (t) => {
  const page = await openTracker(t)
  await uploadGrid(page, [...missing, 'new-item'], true)
  await page.getByText('Unrecognized items: 1.', { exact: false }).waitFor()
  assert.equal(await page.getByLabel('Grid size').inputValue(), '185')
  await saveScan(page, missing)
  await page.getByRole('button', { name: 'Edit Unrecognized item 1' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Lucky Charm')
  await page.getByLabel('Available from').selectOption('Dazzle')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.reload()
  const item = page.getByRole('button', { name: /Lucky Charm Missing/ })
  await item.waitFor()
  assert.equal(await page.locator('.available b').first().textContent(), '5')
  await uploadGrid(page, missing, true)
  await page.getByText('Save progress').click()
  assert.equal(await page.locator('.card').count(), 1)
  assert.match(await page.locator('.card').textContent(), /Lucky Charm.*Collected.*Dazzle/)
  assert.equal(await page.locator('progress').getAttribute('value'), '131')
  assert.equal(await page.locator('progress').getAttribute('max'), '185')
})

test('describe a souvenir while hovering its icon', async (t) => {
  const page = await openTracker(t)
  const tooltip = page.getByRole('tooltip')
  const row = page.locator('.hero-row', { hasText: 'Lina' })
  await row.locator('.missing-icons').getByRole('img', { name: 'Brightest Core' }).hover()
  await tooltip.waitFor()
  const text = await tooltip.textContent()
  assert.match(text, /Brightest Core/)
  assert.doesNotMatch(text, /Missing|Collected/)
  assert.match(text, /Light Strike Array lands, it shoots out 7 fireballs/)
  assert.match(text, /Exclusive to Lina/)
  assert.equal(await tooltip.locator('.number').textContent(), '7')
  const box = await tooltip.boundingBox()
  const { width, height } = page.viewportSize()
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height)
  await page.mouse.move(0, 0)
  await tooltip.waitFor({ state: 'detached' })

  await page.getByRole('button', { name: 'Shared souvenirs', exact: true }).click()
  await page.getByRole('button', { name: "Yurnero's Katana" }).getByRole('img').hover()
  await tooltip.waitFor()
  assert.match(await tooltip.textContent(), /Main pool/)
  await page.keyboard.press('Escape')
  await tooltip.waitFor({ state: 'detached' })
})

test('detect browser language and keep progress when switching languages', async (t) => {
  const page = await browser.newPage({ locale: 'zh-CN' })
  t.after(() => page.close())
  page.setDefaultTimeout(10000)
  const root = server.resolvedUrls.local[0]
  await page.goto(root, { waitUntil: 'commit' })
  await page.waitForURL(root + 'zh-hans/')
  const search = page.getByRole('searchbox')
  for (const name of ['斧王', 'Axe']) {
    await search.fill(name)
    await page.locator('.hero-row .row').getByText('斧王', { exact: true }).waitFor()
  }
  await page.locator('.hero-row .row').getByText('斧王', { exact: true }).click()
  await page.locator('.choice').first().click()
  await page.selectOption('.language', 'ru')
  await page.waitForURL(root + 'ru/')
  await page.goto(root, { waitUntil: 'commit' })
  await page.waitForURL(root + 'ru/')
  await page.locator('progress[value="1"]').waitFor()
  assert.equal(await page.locator('h1').innerText(), 'Соберите все сувениры')
  assert.equal(await page.title(), 'Трекер сувениров «Балагана безумия» в Dota 2')
})

test('supplemental descriptions keep the game values after catalogue updates', async () => {
  const folder = new URL('../src/descriptions/', import.meta.url)
  const values = (text) =>
    Array.from(text.matchAll(/\d+(?:[.,]\d+)?|[%％]/g), ([v]) =>
      /[%％]/.test(v) ? '%' : Number(v.replace(',', '.')),
    ).sort()
  for (const file of await readdir(folder)) {
    const translations = JSON.parse(await readFile(new URL(file, folder), 'utf8'))
    const game = JSON.parse(await readFile(new URL('../game/' + file, folder), 'utf8'))
    for (const { id, description } of catalogue.items) {
      if (!game.items[id]?.description) {
        assert.deepEqual(values(translations[id]), values(description), file + ': ' + id)
      }
    }
  }
})
