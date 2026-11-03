// output/claude-team/settings-segment-keyboard/harness/run.mjs
// 실제 SettingsPage + 앱 CSS. 출처 file://(pathToFileURL). PC 1280/1440 키보드 검사.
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
const active = (page) => page.evaluate(() => {
  const a = document.activeElement
  const g = a?.closest('[role="radiogroup"]')
  return { group: g?.getAttribute('aria-label') ?? null, label: a?.textContent?.trim() ?? null, role: a?.getAttribute('role'), checked: a?.getAttribute('aria-checked'),
    shadow: a ? getComputedStyle(a).boxShadow : null, outline: a ? getComputedStyle(a).outlineStyle : null, h: a?.getBoundingClientRect().height ?? 0 }
})
const groupState = (page, name) => page.evaluate((n) => {
  const g = document.querySelector(`[role="radiogroup"][aria-label="${n}"]`)
  return [...g.querySelectorAll('[role="radio"]')].map((r) => ({ label: r.textContent.trim(), checked: r.getAttribute('aria-checked'), tab: r.tabIndex, h: r.getBoundingClientRect().height, type: r.type }))
}, name)
const badge = (page) => page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((s) => s.textContent.trim()).find((t) => t === '저장됨' || t.includes('저장할 수 없어요')) ?? null)

for (const width of [1280, 1440]) {
  const page = await b.newPage({ viewport: { width, height: 900 } })
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(origin)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.waitForSelector('[role="radiogroup"][aria-label="테마"]')
  const w = {}
  for (const name of ['능동적 회상 대기 시간', '테마']) {
    const s = await groupState(page, name)
    w[name] = s
    check('render', s.length === 3 && s.filter((r) => r.tab === 0).length === 1 && s.every((r) => r.type === 'submit' ? false : true) && errors.length === 0, { width, name, s, errors })
    check('layout_pc', s.every((r) => r.h >= 44), { width, name, s })
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
  check('layout_pc', overflow, { width, overflow })

  // Tab 순회 — 각 그룹에 정확히 한 번 멈춘다
  const stops = []
  for (let i = 0; i < 60; i++) { await page.keyboard.press('Tab'); const a = await active(page); if (a.group) stops.push(a.group); if (a.group === '테마') break }
  const recallStops = stops.filter((g) => g === '능동적 회상 대기 시간').length
  const themeStops = stops.filter((g) => g === '테마').length
  check('accessibility', recallStops === 1 && themeStops === 1, { width, stops })

  // 테마 그룹 안: 초점 표시 · 44px
  const t0 = await active(page)
  check('accessibility', t0.group === '테마' && t0.role === 'radio' && (t0.shadow !== 'none' || t0.outline !== 'none') && t0.h >= 44, { width, t0 })
  await page.screenshot({ path: resolve(out, `pc-${width}-theme-focus.png`), clip: await page.locator('[role="radiogroup"][aria-label="테마"]').evaluate((g) => { const r = g.closest('div.flex')?.parentElement?.getBoundingClientRect() ?? g.getBoundingClientRect(); return { x: Math.max(0, r.x - 16), y: Math.max(0, r.y - 16), width: Math.min(r.width + 32, 1400), height: r.height + 32 } }) })

  // ArrowRight — 초점·선택 함께 이동, 저장 배지
  await page.keyboard.press('ArrowRight')
  const t1 = await active(page); const b1 = await badge(page)
  const stored1 = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))))
  // End · Home · ArrowLeft(감싸기)
  await page.keyboard.press('End'); const tEnd = await active(page)
  await page.keyboard.press('Home'); const tHome = await active(page)
  await page.keyboard.press('ArrowLeft'); const tWrap = await active(page)
  const sAfter = await groupState(page, '테마')
  // 기본 테마는 System(선택 = 탭 정지) → → 는 끝에서 돌아 Light, End=System, Home=Light, ← 는 처음에서 돌아 System
  check('journey_interaction', t0.label === 'System' && t0.checked === 'true' && t1.label === 'Light' && t1.checked === 'true' && tEnd.label === 'System' && tEnd.checked === 'true' && tHome.label === 'Light' && tHome.checked === 'true' && tWrap.label === 'System' && tWrap.checked === 'true' && sAfter.filter((r) => r.tab === 0).length === 1 && sAfter.find((r) => r.tab === 0).label === 'System', { width, t1, tEnd, tHome, tWrap, sAfter })
  check('states', b1 === '저장됨' && stored1.includes('"vocaflow-theme":"light"'), { width, b1, stored1 })
  await page.waitForTimeout(150)
  await page.screenshot({ path: resolve(out, `pc-${width}-theme-arrow-saved.png`) })

  // Shift+Tab 한 번에 그룹을 떠난다
  await page.keyboard.press('Shift+Tab'); const back = await active(page)
  check('accessibility', back.group !== '테마', { width, back })

  // 회상 대기 그룹: Shift+Tab 으로 들어와 ArrowLeft(감싸기) — 선택된 Normal 에서 Short
  for (let i = 0; i < 40; i++) { const a = await active(page); if (a.group === '능동적 회상 대기 시간') break; await page.keyboard.press('Shift+Tab') }
  const r0 = await active(page)
  await page.keyboard.press('ArrowLeft'); const r1 = await active(page)
  check('journey_interaction', r0.group === '능동적 회상 대기 시간' && r0.checked === 'true' && r1.checked === 'true' && r1.label !== r0.label, { width, r0, r1 })

  // 클릭 동작 그대로
  await page.locator('[role="radiogroup"][aria-label="테마"] [role="radio"]', { hasText: 'Light' }).click()
  const sClick = await groupState(page, '테마')
  check('visual_regression', sClick.find((r) => r.label === 'Light').checked === 'true' && sClick.find((r) => r.label === 'Light').tab === 0, { width, sClick })

  // design_system — 선택 항목은 기존 토큰 그대로(bg · t1), 비선택은 t2
  const ds = await page.evaluate(() => {
    const g = document.querySelector('[role="radiogroup"][aria-label="테마"]')
    const tok = (v) => { const d = document.createElement('div'); d.style.color = `var(${v})`; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c }
    const [on, off] = [g.querySelector('[aria-checked="true"]'), g.querySelector('[aria-checked="false"]')]
    return { onColor: getComputedStyle(on).color, offColor: getComputedStyle(off).color, t1: tok('--t1'), t2: tok('--t2'), font: getComputedStyle(on).fontSize }
  })
  // 기준 커밋(e4c65896) 같은 화면의 계산 스타일과 같아야 한다 — 모양은 바꾸지 않았다
  const basePage = await b.newPage({ viewport: { width, height: 900 } })
  await basePage.goto(pathToFileURL(resolve(here, 'dist-base', 'index.html')).href)
  await basePage.evaluate(() => localStorage.clear()); await basePage.reload()
  await basePage.waitForSelector('[role="radiogroup"][aria-label="테마"]')
  await basePage.locator('[role="radiogroup"][aria-label="테마"] [role="radio"]', { hasText: 'Light' }).click()
  // 같은 상태로 맞춘다(현재 화면은 회상 대기를 키보드로 Short 로 바꿨다) · 전환이 끝난 뒤 잰다
  await basePage.locator('[role="radiogroup"][aria-label="능동적 회상 대기 시간"] [role="radio"]', { hasText: 'Short' }).click()
  await basePage.mouse.move(0, 0); await page.mouse.move(0, 0); await basePage.evaluate(() => document.activeElement?.blur()); await page.evaluate(() => document.activeElement?.blur())
  await basePage.waitForTimeout(600); await page.waitForTimeout(600)
  const styleOf = (pg) => pg.evaluate(() => [...document.querySelectorAll('[role="radiogroup"] [role="radio"]')].map((r) => { const c = getComputedStyle(r); const b = r.getBoundingClientRect(); return [r.textContent.trim(), r.getAttribute('aria-checked'), c.color, c.backgroundColor, c.fontSize, c.fontWeight, c.borderRadius, Math.round(b.width), Math.round(b.height)].join('|') }))
  const [cur, base] = [await styleOf(page), await styleOf(basePage)]
  const baseGroupShot = await basePage.locator('[role="radiogroup"][aria-label="테마"]').screenshot()
  await page.evaluate(() => document.activeElement?.blur())
  const curGroupShot = await page.locator('[role="radiogroup"][aria-label="테마"]').screenshot()
  await basePage.close()
  check('design_system', JSON.stringify(cur) === JSON.stringify(base) && ds.font === '12px', { width, cur, base })
  check('visual_regression', curGroupShot.equals(baseGroupShot), { width, pixelIdentical: curGroupShot.equals(baseGroupShot) })
  check('readability_hierarchy', ds.font === '12px' && ds.onColor !== '' && cur.length === 6, { width, ds })
  await page.mouse.move(0, 0)
  await page.screenshot({ path: resolve(out, `pc-${width}-full.png`), fullPage: true })
  result.widths[width] = w
  await page.close()
}
await b.close()
result.fail = fail; result.pass = fail.length === 0
writeFileSync(resolve(out, 'run-result.json'), JSON.stringify(result, null, 2))
console.log(result.pass ? 'PASS' : 'FAIL\n' + fail.join('\n'))
process.exit(result.pass ? 0 : 1)
