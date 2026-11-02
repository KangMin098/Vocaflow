// output/claude-team/csat-dissect-advance-focus/harness/run.mjs
// 실제 SessionRunner + ItemScreen + 앱 CSS(globals + tailwind + session.module.css). 출처 file://. PC 1280/1440.
// 키보드로 3문항 세트를 마치며 매 진행 뒤 document.activeElement 가 새 화면 제목인지 잰다. 첫 열기 · 문제지 로드는 초점을 가져가지 않는다.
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
const active = (page) => page.evaluate(() => { const a = document.activeElement; return { tag: a?.tagName ?? null, text: a?.textContent?.trim().replace(/\s+/g, ' ') ?? null, screen: a?.closest('[data-testid]')?.getAttribute('data-testid') ?? null, outline: a ? getComputedStyle(a).outlineStyle : null, h: a?.getBoundingClientRect().height ?? 0 } })
async function tabTo(page, label) {
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    const a = await active(page)
    if (a.text === label) return a
  }
  return null
}
for (const width of [1280, 1440]) {
  const page = await b.newPage({ viewport: { width, height: 900 } })
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(origin)
  await page.waitForSelector('[data-testid="item-screen"]')
  await page.waitForTimeout(400)
  const w = { steps: [] }
  // (c) 첫 열기 · 문제지 로드는 초점을 가져가지 않는다
  const first = await active(page)
  check('states', first.tag === 'BODY', { width, first })
  // 1번 문항 — 키보드로 「내 공식에 넣기」
  const b1 = await tabTo(page, '내 공식에 넣기')
  check('accessibility', !!b1 && b1.outline !== 'none' && b1.h >= 44, { width, b1 })
  await page.screenshot({ path: resolve(out, `pc-${width}-item1-button-focus.png`) })
  const saves0 = await page.evaluate(() => window.__saves)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelector('[data-testid="item-screen"] h1') && document.activeElement?.tagName === 'H1', null, { timeout: 5000 }).catch(() => {})
  const a2 = await active(page); w.steps.push(['item2', a2])
  const seq2 = await page.evaluate(() => document.querySelector('[data-testid="item-screen"]')?.textContent?.includes('42번') || document.body.textContent.includes('42번'))
  check('journey_interaction', a2.tag === 'H1' && a2.screen === 'item-screen' && seq2, { width, a2, seq2 })
  await page.screenshot({ path: resolve(out, `pc-${width}-item2-heading-focus.png`) })
  // 2번 문항 — 마치면 두 문항 비교 화면 제목
  await tabTo(page, '내 공식에 넣기')
  await page.keyboard.press('Enter')
  await page.waitForSelector('[data-testid="pair-comparison"]')
  await page.waitForTimeout(100)
  const a3 = await active(page); w.steps.push(['pair', a3])
  check('journey_interaction', a3.tag === 'H1' && a3.screen === 'pair-comparison', { width, a3 })
  await page.screenshot({ path: resolve(out, `pc-${width}-pair-heading-focus.png`) })
  // 비교 → 3번 문항(문제지를 다시 여는 동안 기다렸다가 제목에 한 번)
  const bp = await tabTo(page, '다른 지문에서 확인하기')
  check('accessibility', !!bp && bp.h >= 44, { width, bp })
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.activeElement?.tagName === 'H1' && document.activeElement.closest('[data-testid="item-screen"]'), null, { timeout: 5000 }).catch(() => {})
  const a4 = await active(page); w.steps.push(['item3', a4])
  check('journey_interaction', a4.tag === 'H1' && a4.screen === 'item-screen', { width, a4 })
  // 3번 문항 — 마치기 → 끝 화면 제목
  await tabTo(page, '오늘의 해부 마치기')
  await page.keyboard.press('Enter')
  await page.waitForSelector('[data-testid="finish"]')
  await page.waitForTimeout(100)
  const a5 = await active(page); w.steps.push(['finish', a5])
  check('journey_interaction', a5.tag === 'H1' && a5.screen === 'finish', { width, a5 })
  await page.screenshot({ path: resolve(out, `pc-${width}-finish-heading-focus.png`) })
  // (d) 두 번 누름 없이 정확히 한 번씩 진행 — 저장 · 완료 3건, 문항 건너뜀 없음
  const rec = await page.evaluate(() => ({ completed: window.__record.completed.length, formulas: window.__record.formulas.length, saves: window.__saves }))
  check('states', rec.completed === 3 && rec.saves > saves0, { width, rec })
  // 다음 Tab 은 끝 화면 안에서 이어진다(문서 처음으로 돌아가지 않는다)
  await page.keyboard.press('Tab')
  const after = await active(page)
  check('accessibility', after.screen === 'finish', { width, after })
  const layout = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth, h1Size: getComputedStyle(document.querySelector('[data-testid="finish"] h1')).fontSize }))
  check('layout_pc', layout.scrollW <= layout.clientW, { width, layout })
  check('readability_hierarchy', layout.h1Size === '30px', { width, layout })
  check('render', errors.length === 0, { width, errors })
  result.widths[width] = w
  await page.close()
}
await b.close()
result.fail = fail; result.pass = fail.length === 0
writeFileSync(resolve(out, 'run-result.json'), JSON.stringify(result, null, 2))
console.log(result.pass ? 'PASS' : 'FAIL\n' + fail.join('\n'))
process.exit(result.pass ? 0 : 1)
