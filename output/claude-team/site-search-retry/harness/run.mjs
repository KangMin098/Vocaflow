// output/claude-team/site-search-retry/harness/run.mjs
// 실제 검색 대화상자 + 앱 CSS. 출처 file://. PC 1280/1440.
// 실패 → 다시 검색(키보드) · 진행 중 단추 유지 · 초점 유지 · 중복 누름 무시 → 다시 실패 → Enter 로 다시 → 성공. 새 검색어가 진행 중 재시도를 취소.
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
const hits = { pages: [{ id: 'p1', title: 'Photosynthesis basics', href: '/library', kind: 'page' }], books: [], words: [], videos: [] }
const st = (page) => page.evaluate(() => {
  const btn = document.querySelector('[data-testid="search-retry"]')
  return { error: !!document.querySelector('[data-testid="search-error"]'), button: !!btn, busy: btn?.getAttribute('aria-busy') ?? null,
    focusOnRetry: document.activeElement === btn, focusOnInput: document.activeElement?.tagName === 'INPUT', requests: window.__requests.length, aborted: window.__aborted,
    loading: document.body.textContent.includes('찾는 중'), results: document.body.textContent.includes('Photosynthesis basics'),
    h: btn?.offsetHeight ?? 0, outline: btn ? getComputedStyle(btn).outlineStyle : null }
})
const b = await chromium.launch()
for (const width of [1280, 1440]) {
  const page = await b.newPage({ viewport: { width, height: 900 } })
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(origin)
  await page.evaluate((h) => { window.__script = [{ status: 503, delay: 30 }, { status: 503, delay: 500 }, { status: 200, delay: 30, body: { q: 'photosynthesis', groups: h, partial: [] } }] }, hits)
  await page.click('button[aria-label="검색 (Ctrl+K)"]')
  await page.keyboard.type('photosynthesis')
  await page.waitForSelector('[data-testid="search-retry"]')
  const s0 = await st(page)
  check('states', s0.error && s0.button && s0.busy === null && s0.requests === 1 && !s0.loading, { width, s0 })
  // 키보드: 입력 → Tab → 다시 검색(대화상자 안 Tab 순환)
  let reached = false
  for (let i = 0; i < 10 && !reached; i++) { await page.keyboard.press('Tab'); reached = (await st(page)).focusOnRetry }
  const sf = await st(page)
  check('accessibility', reached && sf.h >= 44 && sf.outline !== 'none', { width, sf })
  await page.screenshot({ path: resolve(out, `pc-${width}-error-focus.png`) })
  // 누름 → 느린 실패: 단추 · 안내 유지, 초점 유지, 진행 중 누름 무시
  await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  const s1 = await st(page)
  await page.keyboard.press('Enter'); await page.keyboard.press('Space'); await page.waitForTimeout(50)
  const s1b = await st(page)
  check('journey_interaction', s1.busy === 'true' && s1.error && s1.focusOnRetry && !s1.loading && s1.requests === 2 && s1b.requests === 2, { width, s1, s1b })
  await page.screenshot({ path: resolve(out, `pc-${width}-retrying.png`) })
  await page.waitForFunction(() => document.querySelector('[data-testid="search-retry"]')?.getAttribute('aria-busy') === null, null, { timeout: 5000 })
  const s2 = await st(page)
  check('states', s2.error && s2.button && s2.focusOnRetry && s2.requests === 2, { width, s2 })
  // 입력칸에서 Enter 로도 다시 → 성공: 결과 · 안내 사라짐
  await page.focus('input#' + (await page.evaluate(() => document.querySelector('input').id)).replace(/:/g, '\\:'))
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.body.textContent.includes('Photosynthesis basics'), null, { timeout: 5000 })
  const s3 = await st(page)
  check('journey_interaction', !s3.error && s3.results && s3.requests === 3, { width, s3 })
  await page.screenshot({ path: resolve(out, `pc-${width}-recovered.png`) })
  // (e) 진행 중 재시도를 새 검색어가 취소 — 늦은 실패가 새 결과를 덮지 않는다
  await page.evaluate((h) => { window.__script = [{ status: 503, delay: 30 }, { status: 503, delay: 800 }, { status: 200, delay: 30, body: { q: 'photosynthesis plant', groups: h, partial: [] } }] }, hits)
  await page.keyboard.type('x'); await page.waitForSelector('[data-testid="search-retry"]')
  await page.click('[data-testid="search-retry"]'); await page.waitForTimeout(250)
  const before = await st(page)
  await page.focus('input'); await page.keyboard.press('Backspace'); await page.keyboard.type(' plant')
  await page.waitForFunction(() => document.body.textContent.includes('Photosynthesis basics'), null, { timeout: 5000 })
  await page.waitForTimeout(900)
  const s4 = await st(page)
  check('states', before.busy === 'true' && s4.aborted >= 1 && !s4.error && s4.results, { width, before, s4 })
  // 자동 재시도 없음
  const r0 = (await st(page)).requests; await page.waitForTimeout(800); const r1 = (await st(page)).requests
  check('states', r0 === r1, { width, r0, r1 })
  const lay = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }))
  check('layout_pc', lay.scrollW <= lay.clientW, { width, lay })
  check('render', errors.length === 0, { width, errors })
  result.widths[width] = { s0, s1, s2, s3, s4 }
  await page.close()
}
await b.close()
result.fail = fail; result.pass = fail.length === 0
writeFileSync(resolve(out, 'run-result.json'), JSON.stringify(result, null, 2))
console.log(result.pass ? 'PASS' : 'FAIL\n' + fail.join('\n'))
process.exit(result.pass ? 0 : 1)
