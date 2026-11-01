// output/claude-team/wordvault-single-rating/run-harness.mjs
// T-0325 — 구운 하네스(baseline | current)를 실제 http://127.0.0.1 서버로 띄우고 Chromium 으로 실제 입력을 넣어
// 평가 한 번의 의도가 몇 번의 apply/cache/enqueue 로 바뀌는지 센다. page.route 가짜 origin 없음 · 실제 Auth/DB 없음.
//   node output/claude-team/wordvault-single-rating/run-harness.mjs <baseline|current>
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const MODE = process.argv[2] === 'baseline' ? 'baseline' : 'current'
const DIR = path.join(process.env.T0325_HARNESS_DIR ? path.resolve(process.env.T0325_HARNESS_DIR) : path.join(HERE, 'harness'), MODE)
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const { chromium } = req('@playwright/test')

const server = http.createServer((q, s) => {
  const f = path.join(DIR, q.url === '/' ? 'index.html' : q.url.split('?')[0].replace(/^\//, ''))
  if (!f.startsWith(DIR) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return }
  s.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript' })
  s.end(fs.readFileSync(f))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const URL_ = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch()

const ops = (rec, op) => rec.filter((e) => e.op === op)
const summary = (rec) => ({
  applyReview: ops(rec, 'applyReview').length,
  cacheCard: ops(rec, 'cacheCard').length,
  enqueue: ops(rec, 'enqueue').map((e) => `${e.word}@${e.at}`),
  enqueueWords: ops(rec, 'enqueue').map((e) => e.word),
  onExit: ops(rec, 'onExit').length,
  flush: ops(rec, 'flush').length,
})

async function open(width = 1280) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(URL_)
  await page.waitForFunction(() => window.__ready === true)
  await page.waitForSelector('text=harbor')
  return { page, errors }
}
async function revealAll(page) {
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')
  await page.getByRole('button', { name: /Fair/ }).waitFor()
}
const rec = (page) => page.evaluate(() => window.__rec)
const clear = (page) => page.evaluate(() => { window.__rec.length = 0 })
const ratingButton = (page, label) => page.locator('button', { hasText: label }).first()

const scenarios = {
  // 같은 task 안에서 같은 평가 단추를 두 번 누른다(재렌더 전에 두 번째 click 이 닿는다).
  async same_task_double_click(page) {
    await revealAll(page); await clear(page)
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('Fair')); b.click(); b.click() })
  },
  // 같은 task 안에서 click 과 숫자 키가 겹친다.
  async same_task_click_and_key(page) {
    await revealAll(page); await clear(page)
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('Easy'))
      b.click(); window.dispatchEvent(new KeyboardEvent('keydown', { key: '4', code: 'Digit4', bubbles: true }))
    })
  },
  // 같은 task 안에서 숫자 키가 두 번(두 번째는 자동 반복) 들어온다.
  async same_task_key_repeat(page) {
    await revealAll(page); await clear(page)
    await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3', bubbles: true }))
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3', bubbles: true, repeat: true }))
    })
  },
  // 실제 키보드: 누른 채 자동 반복(별개 task) — 다음 단어가 아직 가려져 있으므로 추가 평가가 없어야 한다.
  async native_key_hold_repeat(page) {
    await revealAll(page); await clear(page)
    await page.keyboard.down('3'); await page.keyboard.down('3'); await page.keyboard.down('3'); await page.keyboard.up('3')
  },
  // 실제 마우스 더블클릭(별개 task 두 번).
  async native_dblclick(page) {
    await revealAll(page); await clear(page)
    await ratingButton(page, 'Hard').dblclick()
  },
  // 앞 단어의 onClick 을 붙잡아 두었다가, 다음 단어로 넘어간 뒤 다시 부른다.
  async retained_previous_callback(page) {
    await revealAll(page)
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('Fair'))
      const k = Object.keys(b).find((x) => x.startsWith('__reactProps$')); window.__retained = b[k].onClick
    })
    await clear(page)
    await ratingButton(page, 'Fair').click()
    await page.waitForSelector('text=lantern')
    await page.evaluate(() => window.__retained())
  },
  // 붙잡은 콜백을 계정 전환(A→B) 뒤에 부른다 — 기존 인증 경계가 막아야 한다.
  async account_changed_retained(page) {
    await revealAll(page)
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('Fair'))
      const k = Object.keys(b).find((x) => x.startsWith('__reactProps$')); window.__retained = b[k].onClick
    })
    await clear(page)
    await page.evaluate(() => window.__switchAccount('viewer-b'))
    await page.waitForTimeout(50)
    await page.evaluate(() => { try { window.__retained() } catch (e) { window.__rec.push({ op: 'error', m: String(e) }) } })
    await page.keyboard.press('3')
  },
  // 정상 흐름: 세 단어를 키보드로 하나씩 공개 · 평가 — 단어마다 정확히 한 번, 마지막에 완료 · flush 한 번.
  async legit_three_words(page) {
    await clear(page)
    for (const [w, k] of [['harbor', '2'], ['lantern', '4'], ['meadow', '5']]) {
      await page.waitForSelector(`text=${w}`)
      await revealAll(page)
      await page.keyboard.press(k)
    }
    await page.waitForSelector('[data-exit]')
  },
  // 마지막 단어에서 같은 task 이중 click — 완료 · flush 가 한 번이어야 한다.
  async last_word_double_click(page) {
    for (const k of ['2', '4']) { await revealAll(page); await page.keyboard.press(k) }
    await page.waitForSelector('text=meadow')
    await revealAll(page); await clear(page)
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('Perfect')); b.click(); b.click() })
  },
}

const results = {}
for (const [name, run] of Object.entries(scenarios)) {
  const { page, errors } = await open()
  await run(page)
  await page.waitForTimeout(80)
  results[name] = { ...summary(await rec(page)), pageErrors: errors }
  await page.close()
}

// PC 1280 / 1440 — 실제 Tab 초점 · 44px · 진행 · 공개 · 평가
const pc = {}
for (const width of [1280, 1440]) {
  const { page, errors } = await open(width)
  await revealAll(page)
  const progressBefore = await page.evaluate(() => [...document.querySelectorAll('[style*="width"]')].map((e) => e.style.width).find((v) => v.endsWith('%')) ?? null)
  // 평가 단추에 실제 Tab 으로 도달
  let focused = null
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab')
    focused = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '')
    if (/Again/.test(focused)) break
  }
  const focus = await page.evaluate(() => {
    const el = document.activeElement
    const cs = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    const transparent = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
    const outlineOk = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
    const shadowOk = cs.boxShadow !== 'none' && !transparent(cs.boxShadow) && /(\d+(\.\d+)?)px\s+(\d+(\.\d+)?)px\s+(\d*[1-9]\d*(\.\d+)?)px|\s(\d*[1-9]\d*(\.\d+)?)px\s*$/.test(cs.boxShadow)
    return { tag: el.tagName, text: el.textContent?.trim(), w: r.width, h: r.height, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, boxShadow: cs.boxShadow, outlineOk, shadowOk }
  })
  await clear(page)
  await page.keyboard.press('Enter') // 초점된 Again 단추의 기본 동작 = click 1회
  await page.waitForSelector('text=lantern')
  const afterEnter = summary(await rec(page))
  const progressAfter = await page.evaluate(() => [...document.querySelectorAll('[style*="width"]')].map((e) => e.style.width).find((v) => v.endsWith('%')) ?? null)
  const hiddenAgain = (await page.locator('button', { hasText: 'Fair' }).count()) === 0
  // 이중 입력 스트레스: 공개 후 같은 task 에 click×3 + 키×2
  await revealAll(page); await clear(page)
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('Fair'))
    b.click(); b.click(); window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3' })); b.click()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3', repeat: true }))
  })
  await page.waitForTimeout(80)
  const stress = summary(await rec(page))
  const shot = path.join(process.env.T0325_RUN_OUT ? path.dirname(path.resolve(process.env.T0325_RUN_OUT)) : path.join(HERE, 'harness', MODE), `pc-${MODE}-${width}.png`)
  await page.screenshot({ path: shot })
  pc[width] = { focus, focusPass: focus.text?.includes('Again') && (focus.outlineOk || focus.shadowOk), size44: focus.w >= 44 && focus.h >= 44, progressBefore, progressAfter, hiddenAgain, afterEnter, stress, screenshot: path.basename(shot), screenshot_sha256: createHash('sha256').update(fs.readFileSync(shot)).digest('hex'), pageErrors: errors }
  await page.close()
}

await browser.close()
server.close()
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'))
const out = { mode: MODE, url_origin: 'http://127.0.0.1 (real node http server)', manifest, results, pc, at: new Date().toISOString() }
const file = process.env.T0325_RUN_OUT ? path.resolve(process.env.T0325_RUN_OUT) : path.join(HERE, `run-${MODE}.json`)
fs.writeFileSync(file, JSON.stringify(out, null, 2))
console.log(JSON.stringify(out, null, 1))
