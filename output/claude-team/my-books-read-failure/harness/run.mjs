// output/claude-team/my-books-read-failure/harness/run.mjs
// 실제 /my/books 구성 + 앱 CSS(globals.css + tailwind.config). 출처 file://(pathToFileURL). PC 1280/1440.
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
for (const width of [1280, 1440]) {
  const page = await b.newPage({ viewport: { width, height: 900 } })
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(origin + '?mode=fail')
  await page.waitForSelector('[role="alert"]')
  await page.waitForFunction(() => [...document.images].every((i) => i.complete))
  const m = await page.evaluate(() => {
    const alert = document.querySelector('[role="alert"]')
    const btn = [...document.querySelectorAll('button')].find((x) => x.textContent === '다시 불러오기')
    const link = [...document.querySelectorAll('a')].find((x) => x.textContent === 'Library 둘러보기')
    const r = btn.getBoundingClientRect(); const lr = link.getBoundingClientRect()
    const img = alert.querySelector('img')
    return {
      h1: document.querySelector('h1')?.textContent, h1Count: document.querySelectorAll('h1').length,
      title: alert.querySelector('h3')?.textContent, body: alert.querySelector('p')?.textContent,
      statusRole: !!document.querySelector('[role="status"]'), stats: document.body.textContent.includes('총 권수'),
      emptyCta: document.body.textContent.includes('Library에서 책 발견'), btnType: btn.type, btnH: r.height, btnW: r.width, linkH: lr.height, linkHref: link.getAttribute('href'),
      imgSrcEnds: img?.src.split('/').pop(), imgLoaded: img?.naturalWidth > 0,
      btnBg: getComputedStyle(btn).backgroundColor, btnColor: getComputedStyle(btn).color, titleFont: getComputedStyle(alert.querySelector('h3')).fontFamily,
      scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth,
      h1Bottom: document.querySelector('h1').getBoundingClientRect().bottom, alertTop: alert.getBoundingClientRect().top,
      breakKeep: getComputedStyle(alert.querySelector('h3')).wordBreak,
      serifRef: (() => { const d = document.createElement('h3'); d.className = 'font-serif'; document.body.append(d); const f = getComputedStyle(d).fontFamily; d.remove(); return f })(),
    }
  })
  result.widths[width] = m
  check('render', m.h1 === '내 책장' && m.h1Count === 1 && m.title === '내 책장을 불러오지 못했어요' && m.body.includes('추가한 책과 진도 기록은 그대로예요') && m.imgSrcEnds === 'spot-error.webp' && m.imgLoaded && errors.length === 0, { width, m, errors })
  check('states', !m.statusRole && !m.stats && !m.emptyCta, { width, m })
  check('layout_pc', m.scrollW <= m.clientW && m.alertTop >= m.h1Bottom, { width, m })
  check('readability_hierarchy', m.alertTop >= m.h1Bottom && m.breakKeep === 'keep-all', { width, m })
  const tok = await page.evaluate(() => { const d = document.createElement('div'); d.style.backgroundColor = 'var(--p)'; d.style.color = 'var(--on-p)'; document.body.append(d); const c = getComputedStyle(d); const r = [c.backgroundColor, c.color]; d.remove(); return r })
  check('design_system', m.btnBg === tok[0] && m.btnColor === tok[1] && m.titleFont === m.serifRef, { width, m, tok })
  // 키보드 — Tab 으로 다시 불러오기에 닿고 보이는 초점, 44px, Enter/Space 마다 refresh 1회, 읽기 자동 재시도 없음
  let reached = null
  for (let i = 0; i < 20 && !reached; i++) {
    await page.keyboard.press('Tab')
    reached = await page.evaluate(() => { const a = document.activeElement; return a?.textContent === '다시 불러오기' ? { shadow: getComputedStyle(a).boxShadow, outline: getComputedStyle(a).outlineStyle, h: a.getBoundingClientRect().height } : null })
  }
  check('accessibility', !!reached && (reached.shadow !== 'none' || reached.outline !== 'none') && reached.h >= 44 && m.btnType === 'button' && m.linkH >= 44, { width, reached })
  await page.screenshot({ path: resolve(out, `pc-${width}-failure-focus.png`) })
  const before = await page.evaluate(() => ({ refresh: window.__refresh, reads: window.__reads }))
  await page.keyboard.press('Enter'); await page.keyboard.press('Space'); await page.waitForTimeout(100)
  const after = await page.evaluate(() => ({ refresh: window.__refresh, reads: window.__reads }))
  check('journey_interaction', before.refresh === 0 && before.reads === 1 && after.refresh === 2 && after.reads === 1 && m.linkHref === '/library/books', { width, before, after })
  await page.mouse.move(0, 0); await page.evaluate(() => document.activeElement.blur())
  await page.screenshot({ path: resolve(out, `pc-${width}-failure.png`) })
  // visual_regression — 확인된 빈 책장은 그대로(통계 · 빈 책장 · status)
  await page.goto(origin + '?mode=empty'); await page.waitForSelector('[role="status"]')
  const e = await page.evaluate(() => ({ stats: document.body.textContent.includes('총 권수'), cta: document.body.textContent.includes('Library에서 책 발견'), alert: !!document.querySelector('[role="alert"]'), img: document.querySelector('[role="status"] img')?.src.split('/').pop() }))
  check('visual_regression', e.stats && e.cta && !e.alert && e.img === 'spot-empty-shelf.webp', { width, e })
  await page.screenshot({ path: resolve(out, `pc-${width}-empty-unchanged.png`) })
  await page.close()
}
await b.close()
result.fail = fail; result.pass = fail.length === 0
writeFileSync(resolve(out, 'run-result.json'), JSON.stringify(result, null, 2))
console.log(result.pass ? 'PASS' : 'FAIL\n' + fail.join('\n'))
process.exit(result.pass ? 0 : 1)
