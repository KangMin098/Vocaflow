// output/claude-team/dictation-one-missed-retry/harness/run.mjs
// 실제 DictationResultsClient + 앱 CSS(globals.css + tailwind.config) 로 PC 1280/1440 측정. 결과 run-result.json · 스크린숏.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, '..')
const root = resolve(here, '../../../..')
const req = createRequire(resolve(root, 'node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/package.json'))
const { chromium } = req('playwright')
const BUNDLED = 'She opened the door. Then she waited, quietly.'
const q = '?sessionId=session-a&from=' + encodeURIComponent('/text/t-9?mode=read&unit=2#s3')
const url = (dist) => pathToFileURL(resolve(here, dist, 'index.html')).href + q
const EXPECT_NAV = '/dictate/setup?retry=missed&from=%2Ftext%2Ft-9%3Fmode%3Dread%26unit%3D2%23s3'
const result = { checks: {}, widths: {} }
const fail = []
const check = (name, ok, detail) => { (result.checks[name] ??= []).push({ ok, detail }); if (!ok) fail.push(`${name}: ${JSON.stringify(detail)}`) }

const browser = await chromium.launch()
async function open(width, dist = 'dist') {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url(dist))
  await page.waitForSelector('[data-testid="attempt-row"]', { timeout: 10000 })
  return { page, errors }
}
const state = (page) => page.evaluate(() => ({ nav: window.__nav, env: window.__readRetry('actor-a'), envB: window.__readRetry('actor-b'), writes: window.__writes }))

for (const width of [1280, 1440]) {
  const w = {}
  // render · design_system · layout
  {
    const { page, errors } = await open(width)
    const rows = await page.$$eval('[data-testid="attempt-row"]', (rs) => rs.map((r) => ({ text: r.querySelector('p')?.textContent, retry: !!r.querySelector('[data-testid="attempt-retry-one"]') })))
    check('render', rows.length === 3 && !rows[0].retry && rows[1].retry && rows[2].retry && rows[1].text === BUNDLED && errors.length === 0, { width, rows, errors })
    const btn = await page.$eval('[data-testid="attempt-retry-one"]', (b) => {
      const r = b.getBoundingClientRect(); const cs = getComputedStyle(b)
      const sib = b.parentElement.querySelector('[data-testid="attempt-feedback-toggle"]').getBoundingClientRect()
      return { h: r.height, w: r.width, label: b.getAttribute('aria-label'), text: b.textContent.trim(), font: cs.fontFamily, size: cs.fontSize, weight: cs.fontWeight,
        border: cs.borderTopColor, bg: cs.backgroundColor, color: cs.color, radius: cs.borderTopLeftRadius, sibH: sib.height, sameLine: Math.abs(sib.top - r.top) < 2 }
    })
    const tokens = await page.evaluate(() => { const s = getComputedStyle(document.documentElement); const c = (v) => { const d = document.createElement('div'); d.style.color = s.getPropertyValue(v); document.body.append(d); const x = getComputedStyle(d).color; d.remove(); return x }; return { p: c('--p'), pLight: c('--p-light'), onPTint: c('--on-p-tint') } })
    w.button = btn; w.tokens = tokens
    check('design_system', btn.border === tokens.p && btn.bg === tokens.pLight && btn.color === tokens.onPTint && btn.size === '12px' && btn.sibH === btn.h, { width, btn, tokens })
    const layout = await page.evaluate(() => {
      const de = document.documentElement
      const over = [...document.querySelectorAll('[data-testid="attempt-row"] *')].filter((e) => { const r = e.getBoundingClientRect(); const row = e.closest('[data-testid="attempt-row"]').getBoundingClientRect(); return r.right > row.right + 0.5 || r.left < row.left - 0.5 }).length
      return { scrollW: de.scrollWidth, clientW: de.clientWidth, overflowInRows: over }
    })
    w.layout = layout
    check('layout_pc', layout.scrollW <= layout.clientW && layout.overflowInRows === 0 && btn.sameLine, { width, layout, sameLine: btn.sameLine })
    // readability_hierarchy — 행 동작은 정답 문장 아래 · 정확도 숫자보다 작고, 기존 보조 동작과 같은 크기 체계
    const hier = await page.$$eval('[data-testid="attempt-row"]', (rs) => { const r = rs[1]; const t = r.querySelector('p').getBoundingClientRect(); const b = r.querySelector('[data-testid="attempt-retry-one"]').getBoundingClientRect(); return { textBottom: t.bottom, btnTop: b.top, textSize: getComputedStyle(r.querySelector('p')).fontSize } })
    check('readability_hierarchy', hier.btnTop >= hier.textBottom && parseFloat(hier.textSize) > 12, { width, hier })
    await page.locator('section', { has: page.getByText('문항별 결과') }).screenshot({ path: resolve(out, `pc-${width}-rows.png`) })
    await page.screenshot({ path: resolve(out, `pc-${width}-full.png`), fullPage: true })
    await page.close()
  }
  // accessibility — Tab 으로 행 동작에 닿고 보이는 초점 · 44px · Enter 1회 넘김 · Space/다른 동작 반복은 추가 넘김 없음
  {
    const { page } = await open(width)
    let reached = null
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab')
      reached = await page.evaluate(() => { const a = document.activeElement; return a?.dataset?.testid === 'attempt-retry-one' ? { label: a.getAttribute('aria-label'), shadow: getComputedStyle(a).boxShadow, h: a.getBoundingClientRect().height } : null })
      if (reached) { w.tabPresses = i + 1; break }
    }
    check('accessibility', !!reached && reached.label === '2번 문항만 다시 받아쓰기' && reached.shadow !== 'none' && reached.h >= 44, { width, reached })
    if (reached) await page.locator(':focus').screenshot({ path: resolve(out, `pc-${width}-focus.png`) }).catch(() => {})
    await page.locator('section', { has: page.getByText('문항별 결과') }).screenshot({ path: resolve(out, `pc-${width}-focus-row.png`) })
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await page.keyboard.press('Enter')
    await page.locator('[data-testid="attempt-retry-one"]').nth(1).click()
    await page.locator('[data-testid="dictation-retry-missed"]').click()
    const s = await state(page)
    w.keyboardJourney = s
    check('journey_interaction', s.nav.length === 1 && s.nav[0] === EXPECT_NAV && JSON.stringify(s.env?.items) === JSON.stringify([BUNDLED]) && s.envB === null && s.writes.join() === 'read', { width, s })
    await page.close()
  }
  // journey — 건너뛴 3번만 고르면 2번이 섞이지 않는다 / 전체 다시는 그대로(2개)
  {
    const { page } = await open(width)
    await page.locator('[data-testid="attempt-retry-one"]').nth(1).click()
    const s = await state(page)
    check('journey_interaction', s.nav.length === 1 && JSON.stringify(s.env?.items) === JSON.stringify(['Birds sang loudly.']), { width, s })
    await page.close()
    const p2 = await open(width)
    const cnt = await p2.page.getAttribute('[data-testid="dictation-retry-missed"]', 'data-missed-count')
    await p2.page.click('[data-testid="dictation-retry-missed"]')
    const s2 = await state(p2.page)
    check('journey_interaction', cnt === '2' && s2.nav.length === 1 && JSON.stringify(s2.env?.items) === JSON.stringify([BUNDLED, 'Birds sang loudly.']), { width, cnt, s2 })
    await p2.page.close()
  }
  // states — 저장 실패: 그 행에 정직한 상태 · 이동 0 · 봉투 0 → 명시 재시도 성공 1회 / 계정 A→B 뒤 옛 동작 무효
  {
    const { page } = await open(width)
    await page.evaluate(() => { window.__failStorage = true })
    await page.locator('[data-testid="attempt-retry-one"]').first().click()
    const st = await page.$$eval('[data-testid="attempt-retry-one-status"]', (ss) => ss.map((x) => ({ text: x.textContent, role: x.getAttribute('role'), id: x.id, rowIdx: [...document.querySelectorAll('[data-testid="attempt-row"]')].indexOf(x.closest('[data-testid="attempt-row"]')) })))
    const describedBy = await page.locator('[data-testid="attempt-retry-one"]').first().getAttribute('aria-describedby')
    const allStatus = await page.$('[data-testid="dictation-retry-missed-status"]')
    const s0 = await state(page)
    check('states', st.length === 1 && st[0].rowIdx === 1 && st[0].role === 'status' && describedBy === st[0].id && !allStatus && s0.nav.length === 0 && s0.env === null && !st[0].text.includes('저장했'), { width, st, describedBy, s0 })
    await page.locator('section', { has: page.getByText('문항별 결과') }).screenshot({ path: resolve(out, `pc-${width}-failure.png`) })
    await page.evaluate(() => { window.__failStorage = false })
    await page.locator('[data-testid="attempt-retry-one"]').first().click()
    const s1 = await state(page)
    check('states', s1.nav.length === 1 && JSON.stringify(s1.env?.items) === JSON.stringify([BUNDLED]), { width, s1 })
    await page.close()
    const a = await open(width)
    await a.page.evaluate(() => { window.__user = 'actor-b'; window.__authCb?.('SIGNED_IN', { user: { id: 'actor-b' } }) })
    await a.page.waitForTimeout(200)
    const after = await a.page.evaluate(() => ({ buttons: document.querySelectorAll('[data-testid="attempt-retry-one"]').length, failed: !!document.querySelector('[data-testid="results-read-failed"]'), nav: window.__nav, envA: window.__readRetry('actor-a'), envB: window.__readRetry('actor-b') }))
    check('states', after.buttons === 0 && after.nav.length === 0 && after.envA === null && after.envB === null, { width, after })
    await a.page.close()
  }
  // visual_regression — 행 목록 밖(히어로 · 요약 · CTA)은 기준 커밋과 픽셀이 같다
  {
    const cur = await open(width); const base = await open(width, 'dist-base')
    const shot = async (p, sel) => p.locator(sel).first().screenshot()
    const pairs = { hero: 'header', cta: '[data-testid="dictation-retry-missed"]' }
    const same = {}
    for (const [k, sel] of Object.entries(pairs)) same[k] = (await shot(cur.page, sel)).equals(await shot(base.page, sel))
    const baseRows = await base.page.$$eval('[data-testid="attempt-retry-one"]', (b) => b.length)
    await base.page.locator('section', { has: base.page.getByText('문항별 결과') }).screenshot({ path: resolve(out, `pc-${width}-base-rows.png`) })
    check('visual_regression', same.hero && same.cta && baseRows === 0, { width, same, baseRows })
    await cur.page.close(); await base.page.close()
  }
  result.widths[width] = w
}
await browser.close()
result.fail = fail
result.pass = fail.length === 0
writeFileSync(resolve(out, 'run-result.json'), JSON.stringify(result, null, 2))
console.log(result.pass ? 'PASS' : 'FAIL\n' + fail.join('\n'))
process.exit(result.pass ? 0 : 1)
