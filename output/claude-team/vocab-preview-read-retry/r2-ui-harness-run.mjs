// T-0490 R2 UI proof — real modal on 8f1c2711 source + app CSS, file:// origin, PC 1280/1440.
// Sequence: open A → read fails → 다시 불러오기 → A words → close → open B (B words) → close → reopen SAME A object:
//   capture 「A title + loading」 then 「A words」 (B words must never appear under A). Measure focus ring, 44px targets, overflow, page errors, external requests.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const out = 'D:/workspace/vocaflow-vocab-preview-retry/output/claude-team/vocab-preview-read-retry'
const { chromium } = createRequire('D:/workspace/Vocaflow-main-serving/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/package.json')('playwright')
const origin = pathToFileURL(resolve(here, 'dist', 'index.html')).href
const row = (w, m) => ({ word: w, meaning_ko: m, part_of_speech: 'n', cefr_level: 'A2', korean_learner_note: null })
const fail = { data: null, error: { message: 'synthetic transient' } }
const AW = [row('harbor', '항구'), row('lantern', '등불'), row('anchor', '닻')]
const BW = [row('meadow', '초원'), row('acorn', '도토리'), row('fern', '고사리')]
const result = { origin: 'file://', source: '8f1c2711 (worktree HEAD, unmodified)', checks: {}, widths: {} }
const failures = []
const check = (n, ok, d) => { (result.checks[n] ??= []).push({ ok, d }); if (!ok) failures.push(`${n}: ${JSON.stringify(d)}`) }
const view = (page) => page.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]')
  const t = dlg?.textContent ?? ''
  return { open: !!dlg, title: (dlg?.querySelector('h1,h2')?.textContent ?? '').trim(), loading: t.includes('단어를 불러오는 중'),
    aWords: ['harbor', 'lantern', 'anchor'].filter((w) => t.includes(w)).length, bWords: ['meadow', 'acorn', 'fern'].filter((w) => t.includes(w)).length,
    error: !!dlg?.querySelector('[data-testid="vocab-preview-read-error"]'), reads: window.__reads }
})
const measure = (page) => page.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]')
  // 실제 누를 수 있는 영역 — 박스가 44 미만이면 ::after 확장으로 중심 ±21.5px(44x44) 네 모서리 안쪽이 그 단추를 맞히는지 elementFromPoint 로 잰다
  const hit = (e) => { const r = e.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; return [[-21.5, -21.5], [21.5, -21.5], [-21.5, 21.5], [21.5, 21.5]].every(([dx, dy]) => { const t = document.elementFromPoint(cx + dx, cy + dy); return t === e || e.contains(t) }) }
  const targets = [...dlg.querySelectorAll('button, a[href]')].filter((e) => e.offsetParent !== null).map((e) => ({ label: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24), h: e.offsetHeight, w: e.offsetWidth, hit44: e.offsetHeight >= 44 || hit(e) }))
  return { targets, small: targets.filter((t) => !t.hit44), scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }
})
const b = await chromium.launch()
for (const width of [1280, 1440]) {
  const page = await b.newPage({ viewport: { width, height: 900 } })
  const errors = []; const external = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) external.push(r.url()) })
  await page.goto(origin)
  await page.evaluate((s) => { window.__reads = 0; window.__script = s }, [
    fail,                                              // A: chapter probe fails
    { data: [], error: null }, { data: AW, error: null }, // A retry → words
    { data: [], error: null }, { data: BW, error: null }, // B
    { data: [], error: null, delay: 1500 }, { data: AW, error: null }, // A reopen (slow → loading captured)
  ])
  await page.evaluate(() => window.__open('A'))
  await page.waitForSelector('[data-testid="vocab-preview-retry"]')
  await page.waitForTimeout(1200) // dialog open transition
  await page.click('[data-testid="vocab-preview-retry"]')
  await page.waitForFunction(() => document.querySelector('[role="dialog"]')?.textContent.includes('harbor'), null, { timeout: 5000 })
  const a1 = await view(page)
  await page.evaluate(() => window.__open(null)); await page.waitForTimeout(400)
  await page.evaluate(() => window.__open('B'))
  await page.waitForFunction(() => document.querySelector('[role="dialog"]')?.textContent.includes('meadow'), null, { timeout: 5000 })
  const b1 = await view(page)
  await page.evaluate(() => window.__open(null)); await page.waitForTimeout(400)
  // reopen the SAME A object — must be a fresh entry: A title + loading, never B words
  await page.evaluate(() => window.__open('A'))
  await page.waitForTimeout(1200)
  const loading = await view(page)
  const mLoading = await measure(page)
  await page.screenshot({ path: resolve(out, `r2-ui-pc-${width}-reopen-a-loading.png`) })
  await page.waitForFunction(() => document.querySelector('[role="dialog"]')?.textContent.includes('harbor'), null, { timeout: 5000 })
  await page.waitForTimeout(150)
  const done = await view(page)
  // keyboard focus inside the dialog: Tab until a visible ring
  let ring = null
  for (let i = 0; i < 12 && !ring; i++) {
    await page.keyboard.press('Tab')
    ring = await page.evaluate(() => { const a = document.activeElement; if (!a || !a.closest('[role="dialog"]')) return null; const c = getComputedStyle(a); return (c.outlineStyle !== 'none' && c.outlineWidth !== '0px') || c.boxShadow !== 'none' ? { label: (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 24), outline: c.outlineStyle + ' ' + c.outlineWidth, shadow: c.boxShadow !== 'none', h: a.offsetHeight } : null })
  }
  const mDone = await measure(page)
  await page.screenshot({ path: resolve(out, `r2-ui-pc-${width}-reopen-a-words.png`) })
  check('sequence_a_retry_then_b', a1.aWords === 3 && a1.bWords === 0 && b1.bWords === 3 && b1.aWords === 0, { width, a1, b1 })
  check('reopen_a_loading_under_a_title', loading.open && loading.loading && loading.title.includes('세트 A') && loading.bWords === 0 && !loading.error, { width, loading })
  check('reopen_a_then_a_words', done.aWords === 3 && done.bWords === 0 && done.title.includes('세트 A') && !done.loading, { width, done })
  check('visible_focus', !!ring, { width, ring })
  check('targets_44', mLoading.small.length === 0 && mDone.small.length === 0, { width, smallLoading: mLoading.small, smallDone: mDone.small })
  check('no_overflow', mLoading.scrollW <= mLoading.clientW && mDone.scrollW <= mDone.clientW, { width, loading: [mLoading.scrollW, mLoading.clientW], done: [mDone.scrollW, mDone.clientW] })
  check('zero_page_errors', errors.length === 0, { width, errors })
  check('no_external_requests', external.length === 0, { width, external })
  result.widths[width] = { a1, b1, loading, done, ring, targetsDone: mDone.targets }
  await page.close()
}
await b.close()
result.fail = failures; result.pass = failures.length === 0
writeFileSync(resolve(out, 'r2-ui-run-result.json'), JSON.stringify(result, null, 2))
console.log(result.pass ? 'PASS' : 'FAIL\n' + failures.join('\n'))
process.exit(result.pass ? 0 : 1)
