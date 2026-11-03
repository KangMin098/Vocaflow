// output/claude-team/vocab-preview-read-retry/harness/run.mjs
// 실제 VocabSetPreviewModal + 앱 CSS. 출처 file://(pathToFileURL). PC 1280/1440.
// 첫 읽기 실패 → 안내 + 다시 불러오기 → (키보드) 재시도 중 단추 유지 · 초점 유지 · 중복 누름 무시 → 다시 실패 → 다시 → 성공(단어 · 안내 사라짐).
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
const b = await chromium.launch()
const state = (page) => page.evaluate(() => {
  const err = document.querySelector('[data-testid="vocab-preview-read-error"]')
  const btn = document.querySelector('[data-testid="vocab-preview-retry"]')
  const a = document.activeElement
  return {
    error: err?.querySelector('[role="alert"]')?.textContent ?? null, button: !!btn, busy: btn?.getAttribute('aria-busy') ?? null,
    focusOnRetry: a === btn, reads: window.__reads, words: [...document.querySelectorAll('li')].map((l) => l.textContent).filter((t) => /harbor|lantern|meadow/.test(t)).length,
    loading: document.body.textContent.includes('단어를 불러오는 중'), h: btn?.offsetHeight ?? 0, // 레이아웃 높이(열림 전환의 scale 영향 없음)
    outline: btn ? getComputedStyle(btn).outlineStyle : null, shadow: btn ? getComputedStyle(btn).boxShadow : null,
  }
})
for (const width of [1280, 1440]) {
  const page = await b.newPage({ viewport: { width, height: 900 } })
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(origin)
  await page.waitForSelector('[data-testid="vocab-preview-retry"]', { timeout: 10000 })
  await page.waitForTimeout(1200) // 대화상자 열림 전환이 끝난 뒤 잰다
  const s0 = await state(page)
  check('states', s0.error === '단어를 불러오지 못했어요' && s0.button && s0.busy === null && s0.reads === 1 && !s0.loading, { width, s0 })
  // 키보드로 다시 불러오기에 닿기(대화상자 안 초점 가둠)
  let reached = false
  for (let i = 0; i < 30 && !reached; i++) { await page.keyboard.press('Tab'); reached = (await state(page)).focusOnRetry }
  const sf = await state(page)
  check('accessibility', reached && sf.h >= 44 && (sf.outline !== 'none' || sf.shadow !== 'none'), { width, sf })
  await page.screenshot({ path: resolve(out, `pc-${width}-failure-focus.png`) })
  // 누름 → 재시도 중(느린 실패): 안내 · 단추 유지, 초점 유지, 다시 누름 무시
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
  const s1 = await state(page)
  await page.keyboard.press('Enter'); await page.keyboard.press('Space')
  await page.waitForTimeout(50)
  const s1b = await state(page)
  check('journey_interaction', s1.busy === 'true' && s1.button && s1.focusOnRetry && s1.error !== null && !s1.loading && s1b.reads === s1.reads, { width, s1, s1b })
  await page.screenshot({ path: resolve(out, `pc-${width}-retrying.png`) })
  // 다시 실패 → 안내 · 단추 그대로, 초점 그대로, busy 해제
  await page.waitForFunction(() => document.querySelector('[data-testid="vocab-preview-retry"]')?.getAttribute('aria-busy') === null, null, { timeout: 5000 })
  const s2 = await state(page)
  check('states', s2.error === '단어를 불러오지 못했어요' && s2.button && s2.focusOnRetry && s2.reads === 3, { width, s2 })
  // 다시 → 성공: 단어 · 안내 사라짐
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !document.querySelector('[data-testid="vocab-preview-read-error"]'), null, { timeout: 5000 })
  await page.waitForTimeout(100)
  const s3 = await state(page)
  check('journey_interaction', s3.error === null && !s3.button && s3.words === 3 && s3.reads === 5, { width, s3 })
  await page.screenshot({ path: resolve(out, `pc-${width}-recovered.png`) })
  // 자동 재시도 없음 — 1초 더 기다려도 읽기 수 그대로
  await page.waitForTimeout(1000)
  const s4 = await state(page)
  check('states', s4.reads === 5, { width, s4 })
  const lay = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }))
  check('layout_pc', lay.scrollW <= lay.clientW, { width, lay })
  check('render', errors.length === 0, { width, errors })
  result.widths[width] = { s0, s1, s2, s3 }
  await page.close()
}
await b.close()
result.fail = fail; result.pass = fail.length === 0
writeFileSync(resolve(out, 'run-result.json'), JSON.stringify(result, null, 2))
console.log(result.pass ? 'PASS' : 'FAIL\n' + fail.join('\n'))
process.exit(result.pass ? 0 : 1)
