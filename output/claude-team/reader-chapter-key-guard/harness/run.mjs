// output/claude-team/reader-chapter-key-guard/harness/run.mjs
// 실제 BookContentReader + WordLookupPopover + 앱 CSS. 출처 file://. PC 1280/1440.
// 맨 → 는 장을 넘긴다 · 뜻 창 안 초점에서 → 는 장 · 창 · 초점 유지 · Shift/Ctrl/Meta + ← 와 길게 누름(반복)은 넘기지 않는다.
// (Alt+← 는 브라우저 뒤로 가기라 하네스 문서를 떠나므로 실제 키로 누르지 않고 단위 시험(a)이 덮는다.)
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
const chapterNow = (page) => page.evaluate(() => (document.body.textContent.match(/Chapter (\d) opens/) ?? [])[1] ?? null)
const st = (page) => page.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]'); const a = document.activeElement
  return { dialog: !!dlg, focusInDialog: !!(dlg && a && dlg.contains(a)), focusTag: a?.tagName ?? null, reads: window.__chapterReads.length }
})
const b = await chromium.launch()
for (const width of [1280, 1440]) {
  const page = await b.newPage({ viewport: { width, height: 900 } })
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(origin)
  await page.waitForFunction(() => document.body.textContent.includes('Chapter 1 opens'))
  const c0 = await chapterNow(page)
  // (d) 맨 → (본문 · body 초점) 는 장을 넘긴다
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.press('ArrowRight')
  await page.waitForFunction(() => document.body.textContent.includes('Chapter 2 opens'), null, { timeout: 5000 }).catch(() => {})
  const c1 = await chapterNow(page)
  check('journey_interaction', c0 === '1' && c1 === '2', { width, c0, c1 })
  // (e) 낱말을 눌러 뜻 창 → 창 안 단추에 초점 → → 를 눌러도 장 · 창 · 초점 유지
  const hasWord = await page.$('[data-word]')
  check('render', !!hasWord && errors.length === 0, { width, hasWord: !!hasWord, errors })
  await page.locator('[data-word]').nth(3).click()
  await page.waitForSelector('[role="dialog"]')
  await page.waitForTimeout(150)
  let inDlg = (await st(page)).focusInDialog
  for (let i = 0; i < 6 && !inDlg; i++) { await page.keyboard.press('Tab'); inDlg = (await st(page)).focusInDialog }
  const before = await st(page)
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(250)
  const after = await st(page)
  const c2 = await chapterNow(page)
  check('accessibility', before.focusInDialog && after.dialog && after.focusInDialog && c2 === '2' && after.reads === before.reads, { width, before, after, c2 })
  await page.screenshot({ path: resolve(out, `pc-${width}-lookup-arrow-kept.png`) })
  // 창 닫기 → 수정 키 + 화살표는 넘기지 않는다
  await page.keyboard.press('Escape'); await page.waitForTimeout(100)
  await page.evaluate(() => document.activeElement?.blur())
  for (const k of ['Shift+ArrowLeft', 'Control+ArrowLeft', 'Meta+ArrowLeft', 'Shift+ArrowRight', 'Control+ArrowRight']) await page.keyboard.press(k)
  await page.waitForTimeout(200)
  const c3 = await chapterNow(page)
  // 길게 누름(반복) — 반복 이벤트는 넘기지 않는다(첫 누름 1회만)
  await page.evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', repeat: true, bubbles: true })))
  await page.waitForTimeout(200)
  const c4 = await chapterNow(page)
  check('states', c3 === '2' && c4 === '2', { width, c3, c4 })
  // 맨 ← 는 여전히 넘긴다
  await page.keyboard.press('ArrowLeft')
  await page.waitForFunction(() => document.body.textContent.includes('Chapter 1 opens'), null, { timeout: 5000 }).catch(() => {})
  const c5 = await chapterNow(page)
  check('journey_interaction', c5 === '1', { width, c5 })
  await page.screenshot({ path: resolve(out, `pc-${width}-reader.png`) })
  const lay = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }))
  check('layout_pc', lay.scrollW <= lay.clientW, { width, lay })
  result.widths[width] = { c0, c1, before, after, c2, c3, c4, c5 }
  await page.close()
}
await b.close()
result.fail = fail; result.pass = fail.length === 0
writeFileSync(resolve(out, 'run-result.json'), JSON.stringify(result, null, 2))
console.log(result.pass ? 'PASS' : 'FAIL\n' + fail.join('\n'))
process.exit(result.pass ? 0 : 1)
