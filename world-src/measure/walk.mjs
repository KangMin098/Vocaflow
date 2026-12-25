// world-src/measure/walk.mjs
// G0-6 측정 걷기 — 개발 화면 /dev/play-world 를 PC Chrome 으로 열어
//   ① 3D·2.5D 에서 같은 끌기(진짜 포인터)를 하고 판정·문장이 같은지 본다
//   ② 60초 동안 끌기를 되풀이하며 화면 아래 측정 줄(프레임 시간·그리기 호출·삼각형·내려받은 KB)을 모은다
// 숫자는 PC Chrome 숫자다 — 패드 숫자가 아니다.
//   node world-src/measure/walk.mjs [--url http://localhost:3107/dev/play-world] [--secs 60]
// 브라우저를 띄우는 동안 D:/workspace/.play-browser.lock 을 잡는다(최대 20분 · 끝나면 놓는다).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.join(HERE, '../..')
const require = createRequire(path.join(REPO, 'apps/web/package.json'))
const { chromium } = require('@playwright/test')

const arg = (k, d) => {
  const i = process.argv.indexOf(k)
  return i > 0 ? process.argv[i + 1] : d
}
const URL_ = arg('--url', 'http://localhost:3107/dev/play-world')
const SECS = Number(arg('--secs', '60'))
const LOCK = 'D:/workspace/.play-browser.lock'
const OUT = path.join(REPO, 'world-src/build/measure')
const SHOTS = path.join(REPO, 'docs/vocaflow-2.0/play-world')
const HOLD_MS = 20 * 60 * 1000

function takeLock() {
  const me = { owner: 'play-world G0-6 walk', pid: process.pid, at: new Date().toISOString(), until: new Date(Date.now() + HOLD_MS).toISOString() }
  try {
    fs.writeFileSync(LOCK, JSON.stringify(me), { flag: 'wx' })
    return me
  } catch {
    const cur = JSON.parse(fs.readFileSync(LOCK, 'utf8') || '{}')
    if (cur.until && Date.parse(cur.until) < Date.now()) {
      // 기한이 지난 잠금만 넘겨받는다
      fs.writeFileSync(LOCK, JSON.stringify({ ...me, took_expired: cur }))
      return me
    }
    throw new Error(`브라우저 잠금이 다른 작업에 있다: ${JSON.stringify(cur)}`)
  }
}
function dropLock(me) {
  try {
    const cur = JSON.parse(fs.readFileSync(LOCK, 'utf8'))
    if (cur.pid === me.pid) fs.unlinkSync(LOCK)
  } catch {}
}

const parseMeasure = (t) => {
  const m = t.match(/frame ([\d.]+) ms \(([\d.]+) fps\) · draw calls (\d+) · triangles (\d+) · geometries (\d+) · textures (\d+) · downloaded (\d+) KB/)
  return m ? { frameMs: +m[1], fps: +m[2], calls: +m[3], triangles: +m[4], geometries: +m[5], textures: +m[6], kb: +m[7] } : null
}
const pct = (a, p) => {
  const s = [...a].sort((x, y) => x - y)
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]
}

async function drag(page, from, to, steps = 14) {
  await page.mouse.move(from[0], from[1])
  await page.mouse.down()
  await page.mouse.move(to[0], to[1], { steps })
  await page.mouse.up()
  await page.waitForTimeout(250)
}

async function said(page) {
  return (await page.locator('p[aria-live="polite"]').innerText()).trim()
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true })
  fs.mkdirSync(SHOTS, { recursive: true })
  const me = takeLock()
  let browser
  const out = { url: URL_, label: 'PC Chrome — NOT pad numbers', at: new Date().toISOString() }
  try {
    try {
      browser = await chromium.launch({ channel: 'chrome', headless: false })
      out.browser = 'Google Chrome (installed), headed'
    } catch {
      browser = await chromium.launch({ headless: false })
      out.browser = 'Playwright Chromium, headed'
    }
    const page = await browser.newPage({ viewport: { width: 1180, height: 820 } })
    out.viewport = '1180x820 (패드 가로 기준 크기 · 기기는 PC)'
    out.version = browser.version()
    const t0 = Date.now()
    await page.goto(URL_, { waitUntil: 'load' })
    await page.waitForFunction(() => window.__playWorld3d?.ready === true, null, { timeout: 120000 })
    out.first_ready_ms = Date.now() - t0
    const bundle = await page.evaluate(() => fetch('/kids/world/scenes/island1.my-room/scene.bundle.json').then((r) => r.json()))
    await page.waitForTimeout(2500)
    const measure = page.locator('[data-testid="measure"]')
    out.idle_3d = parseMeasure(await measure.innerText())
    await page.screenshot({ path: path.join(SHOTS, 'g0-6-3d.png') })

    // ---- 같은 끌기를 두 표현에서 ----
    const moves = [
      ['cup', 'box.in'],
      ['hat', 'pip.head'],
      ['cup', 'pip.hands'],
      ['hat', 'bed.under'],
      ['cup', 'desk.on'],
    ]
    const lift = [0, 0, 0.02]
    const add = (a, b) => a.map((v, i) => v + b[i])
    const where = {}
    const posOf = (id) => where[id] ?? bundle.start[id]
    const results = { '3d': [], '25d': [] }

    for (const [id, slot] of moves) {
      const r = bundle.resolved[slot][id]
      const from = await page.evaluate((p) => window.__playWorld3d.screenOf(p), add(posOf(id), lift))
      const to = await page.evaluate((p) => window.__playWorld3d.screenOf(p), [r.pick[0], r.pick[1], bundle.floor_z])
      await drag(page, from, to)
      where[id] = r.pos
      results['3d'].push({ id, slot, said: await said(page) })
    }
    await page.getByRole('button', { name: 'Reset' }).click()
    await page.getByRole('tab', { name: '2.5D pieces' }).click()
    await page.waitForTimeout(800)
    await page.screenshot({ path: path.join(SHOTS, 'g0-6-25d.png') })
    const box = await page.locator('[data-testid="world-25d"]').boundingBox()
    const scale = box.width / bundle.camera.size[0]
    const scr = {}
    for (const [id, slot] of moves) {
      const r = bundle.resolved[slot][id]
      const cur = scr[id] ?? bundle.start_screen[id].screen
      const img = await page.locator(`img[alt="${id}"]`).boundingBox()
      const from = [img.x + img.width / 2, img.y + img.height / 2]
      const to = [from[0] + (r.screen[0] - cur[0]) * scale, from[1] + (r.screen[1] - cur[1]) * scale]
      await drag(page, from, to)
      scr[id] = r.screen
      results['25d'].push({ id, slot, said: await said(page) })
    }
    out.same_drags = results
    out.same_judgment = results['3d'].every((x, i) => x.said === results['25d'][i].said && x.said === bundle.scene.narrate.moved.replace('{thing}', x.id).replace('{phrase}', bundle.scene.slots[x.slot].phrase))
    out.tasks_done_25d = await page.locator('[aria-label="done"]').count()

    // ---- 60초 걷기(3D) ----
    await page.getByRole('button', { name: 'Reset' }).click()
    await page.getByRole('tab', { name: 'Realtime 3D' }).click()
    await page.waitForFunction(() => window.__playWorld3d?.ready === true, null, { timeout: 60000 })
    await page.waitForTimeout(1500)
    const samples = []
    const loop = [
      ['cup', 'box.in'],
      ['cup', 'pip.hands'],
      ['hat', 'pip.head'],
      ['cup', 'desk.on'],
      ['hat', 'bed.on'],
      ['cup', 'bed.under'],
    ]
    const w2 = {}
    const end = Date.now() + SECS * 1000
    let i = 0
    let drops = 0
    while (Date.now() < end) {
      const [id, slot] = loop[i++ % loop.length]
      const r = bundle.resolved[slot]?.[id]
      if (r) {
        const from = await page.evaluate((p) => window.__playWorld3d.screenOf(p), add(w2[id] ?? bundle.start[id], lift))
        const to = await page.evaluate((p) => window.__playWorld3d.screenOf(p), [r.pick[0], r.pick[1], bundle.floor_z])
        await drag(page, from, to, 20)
        const s = await said(page)
        if (s.endsWith(bundle.scene.slots[slot].phrase + '.')) {
          w2[id] = r.pos
          drops++
        }
      }
      const m = parseMeasure(await measure.innerText())
      if (m) samples.push(m)
      await page.waitForTimeout(400)
    }
    const fm = samples.map((s) => s.frameMs)
    out.walk_3d = {
      secs: SECS,
      drops,
      samples: samples.length,
      frame_ms: { median: pct(fm, 50), p95: pct(fm, 95), max: Math.max(...fm) },
      draw_calls_max: Math.max(...samples.map((s) => s.calls)),
      triangles_max: Math.max(...samples.map((s) => s.triangles)),
      textures: samples.at(-1)?.textures,
      geometries: samples.at(-1)?.geometries,
      downloaded_kb: samples.at(-1)?.kb,
    }
    const heap = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? null)
    out.js_heap_mb = heap ? +(heap / 1048576).toFixed(1) : null
    fs.writeFileSync(path.join(OUT, 'pc-chrome.json'), JSON.stringify(out, null, 1))
    console.log('RESULT ' + JSON.stringify(out))
  } finally {
    await browser?.close()
    dropLock(me)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
