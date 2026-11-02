// output/claude-team/listen-shuffle-toggle/harness/run.mjs
// 실제 ListenPanel + 앱 CSS. 출처 file://. PC 1280/1440 — 셔플 44x44 · aria-pressed 전환(클릭 · Enter · Space) · 켜짐 고리 · 보이는 초점 · 옆 조작 그대로.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, '..')
const root = resolve(here, '../../../..')
const { chromium } = createRequire(resolve(root, 'node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/package.json'))('playwright')
const origin = pathToFileURL(resolve(here, 'dist', 'index.html')).href
const result = { origin: 'file://', checks: {}, widths: {} }
const fail = []
const check = (n, ok, d) => { (result.checks[n] ??= []).push({ ok, d }); if (!ok) fail.push(`${n}: ${JSON.stringify(d)}`) }
const SEL = 'button[aria-label="셔플"]'
const b = await chromium.launch()
const shuffle = (page) => page.evaluate((sel) => {
  const x = document.querySelector(sel); const c = getComputedStyle(x)
  return { w: x.offsetWidth, h: x.offsetHeight, pressed: x.getAttribute('aria-pressed'), shadow: c.boxShadow, outline: c.outlineStyle, focused: document.activeElement === x, changes: window.__changes }
}, SEL)
const clip = (page) => page.locator(SEL).evaluate((x) => { const r = x.parentElement.getBoundingClientRect(); return { x: r.x - 12, y: r.y - 12, width: r.width + 24, height: r.height + 24 } })
for (const width of [1280, 1440]) {
  const page = await b.newPage({ viewport: { width, height: 900 } })
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(origin)
  await page.waitForSelector(SEL)
  const off = await shuffle(page)
  const sib = await page.evaluate(() => ['이전', '일시정지/재개', '다음', '정지'].map((l) => { const x = document.querySelector(`button[aria-label="${l}"]`); return [l, x.offsetWidth, x.offsetHeight] }))
  check('render', off.w === 44 && off.h === 44 && off.pressed === 'false' && errors.length === 0, { width, off, errors })
  check('layout_pc', sib.every(([, w, h]) => w === 44 && h === 44), { width, sib })
  let reached = false
  for (let i = 0; i < 30 && !reached; i++) { await page.keyboard.press('Tab'); reached = (await shuffle(page)).focused }
  const f = await shuffle(page)
  check('accessibility', reached && (f.outline !== 'none' || f.shadow !== 'none'), { width, f })
  await page.keyboard.press('Enter'); await page.waitForTimeout(80)
  const on = await shuffle(page)
  await page.screenshot({ path: resolve(out, `pc-${width}-shuffle-on-focus.png`), clip: await clip(page) })
  await page.keyboard.press('Space'); await page.waitForTimeout(80)
  const off2 = await shuffle(page)
  await page.click(SEL); await page.waitForTimeout(80)
  await page.evaluate(() => document.activeElement.blur()); await page.mouse.move(0, 0); await page.waitForTimeout(250)
  const onBlur = await shuffle(page)
  await page.screenshot({ path: resolve(out, `pc-${width}-shuffle-on.png`), clip: await clip(page) })
  await page.click(SEL); await page.evaluate(() => document.activeElement.blur()); await page.mouse.move(0, 0); await page.waitForTimeout(250)
  const offBlur = await shuffle(page)
  await page.screenshot({ path: resolve(out, `pc-${width}-shuffle-off.png`), clip: await clip(page) })
  check('journey_interaction', on.pressed === 'true' && off2.pressed === 'false' && onBlur.pressed === 'true' && offBlur.pressed === 'false' && offBlur.changes === 4, { width, on, off2, onBlur, offBlur })
  // 색 아닌 표시: 켜짐(초점 없음)에만 고리(box-shadow)
  check('states', onBlur.shadow !== 'none' && offBlur.shadow === 'none', { width, onBlur, offBlur })
  const lay = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }))
  check('layout_pc', lay.scrollW <= lay.clientW, { width, lay })
  result.widths[width] = { off, sib, on, onBlur, offBlur }
  await page.close()
}
await b.close()
result.fail = fail; result.pass = fail.length === 0
writeFileSync(resolve(out, 'run-result.json'), JSON.stringify(result, null, 2))
console.log(result.pass ? 'PASS' : 'FAIL\n' + fail.join('\n'))
process.exit(result.pass ? 0 : 1)
