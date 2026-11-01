// output/claude-team/reader-keyboard-wordpicker/harness/check-http.mjs
// T-0331 PC 1280/1440 — 실제 Reader 페이지 하네스를 http://127.0.0.1 정적 서버로 내보내고 Playwright chromium 으로 키보드 조작한다.
// node check-http.mjs            → dist(현재 코드) 전체 검사
// node check-http.mjs --baseline → dist-base(고정 ref ef7f79cec) 키보드 공백 · 기존 누름 경로 재현
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.resolve(here, '..')
const web = path.resolve(here, '../../../../apps/web')
const { chromium } = createRequire(path.join(web, 'package.json'))('@playwright/test')
const baseline = process.argv.includes('--baseline')
const dist = path.join(here, baseline ? 'dist-base' : 'dist')
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }
const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html')
  if (!file.startsWith(dist) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = `http://127.0.0.1:${server.address().port}`
const url = `${origin}/index.html`
const results = { mode: baseline ? 'baseline-ef7f79cec' : 'current', url, observed_at: new Date().toISOString(), viewports: {} }
const browser = await chromium.launch()
let failed = 0

const LONG = 'antidisestablishmentarianism-inspired'
const EXPECTED = ['The', 'well-known', 'keeper', 'didn’t', 'lose', 'the', 'at', 'night', 'said', "keeper's", 'door', 'was', 'open', 'Then', LONG, 'walked', 'home']

for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const checks = []
  const ok = (name, pass, detail) => { checks.push({ name, pass: !!pass, detail }); if (!pass) failed++ }
  const external = []
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (route) => {
    if (route.request().url().startsWith(origin)) return route.continue()
    external.push(route.request().url()); return route.abort()
  })
  await page.addInitScript(() => {
    window.__io = { storage: 0, tts: 0 }
    const s = Storage.prototype.setItem; Storage.prototype.setItem = function (...a) { window.__io.storage++; return s.apply(this, a) }
    if (window.speechSynthesis) { const sp = window.speechSynthesis.speak.bind(window.speechSynthesis); window.speechSynthesis.speak = (u) => { window.__io.tts++; return sp(u) } }
    document.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault() }, true)
  })
  await page.goto(url)
  await page.waitForSelector('[data-lookup]')
  await page.waitForTimeout(300)

  const lookups = () => page.evaluate(() => window.__db.rpc.filter((r) => r.fn === 'lookup_word_meaning').map((r) => r.args.p_surface))
  const io = () => page.evaluate(() => ({ ...window.__io, writes: window.__db.writes.length }))
  const dialog = () => page.$('[role="dialog"][aria-label$=" 뜻"]')
  const focusInfo = () => page.evaluate(() => {
    const el = document.activeElement
    const cs = getComputedStyle(el)
    const transparent = (c) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
    const m = cs.boxShadow.match(/(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px(?:\s+([\d.]+)px)?/)
    const shadow = cs.boxShadow !== 'none' && !!m && !transparent(m[1]) && (parseFloat(m[4]) > 0 || parseFloat(m[5] ?? '0') > 0)
    const r = el.getBoundingClientRect()
    return { tag: el.tagName, text: (el.textContent || '').trim().slice(0, 40), role: el.getAttribute('role'), label: el.getAttribute('aria-label'), visible: outline || shadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow, h: Math.round(r.height), w: Math.round(r.width) }
  })
  const strictFocus = async (name, match, min44 = true) => {
    const f = await focusInfo()
    ok(name, match(f) && f.visible && (!min44 || f.h >= 44), f)
    return f
  }
  const isToggle = (f) => f.tag === 'BUTTON' && f.text === '본문 낱말 뜻 찾기'
  const isMeaning = (f) => f.tag === 'BUTTON' && f.text === '뜻 보기'
  const tabTo = async (match, max = 60) => {
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab')
      if (match(await focusInfo())) return i + 1
    }
    return -1
  }
  const raf = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

  // 공통 — 본문 낱말에 tabindex 를 주지 않는다 · 문장 듣기 단추 3
  ok('prose lookup spans never tabbable', await page.$$eval('[data-lookup]', (n) => n.every((e) => !e.hasAttribute('tabindex'))))
  ok('sentence play buttons unchanged (3)', (await page.$$('button[aria-label^="문장 "]')).length === 3)

  if (baseline) {
    // 키보드로 닿는 모든 조작 중 평범한 낱말 사전으로 가는 것이 없다
    await page.evaluate(() => document.activeElement?.blur())
    const seen = []
    for (let i = 0; i < 60; i++) { await page.keyboard.press('Tab'); seen.push(await focusInfo()) }
    ok('BASELINE gap: no keyboard control reaches ordinary-word dictionary', !seen.some((f) => isToggle(f) || isMeaning(f)) && (await lookups()).length === 0, seen.map((f) => f.label ?? f.text).slice(0, 20))
    // 기존 누름 경로는 동작한다
    await page.click('[data-lookup="keeper"]')
    await page.waitForSelector('[role="dialog"][aria-label="keeper 뜻"]')
    ok('BASELINE pointer lookup works (1 rpc)', JSON.stringify(await lookups()) === JSON.stringify(['keeper']))
    await page.screenshot({ path: path.join(out, `baseline-${width}-pointer.png`) })
  } else {
    await page.screenshot({ path: path.join(out, `pc-${width}-collapsed.png`) })
    // 1 Tab → 접힌 단추(44px · 보이는 초점)
    await page.evaluate(() => document.activeElement?.blur())
    const steps = await tabTo(isToggle)
    ok('Tab reaches collapsed toggle', steps > 0, steps)
    await strictFocus('toggle focus visible + 44px', isToggle)
    ok('toggle collapsed aria-expanded=false', (await page.getAttribute('[data-reader-word-picker] > button', 'aria-expanded')) === 'false')
    // R2 — 접힘 → 펼침 → 접힘: 각 단계의 실제 계산 가시성 · 접힌 동안 Tab 이 select · 뜻 보기에 닿지 않는다
    const panelVis = () => page.evaluate(() => {
      const root = document.querySelector('[data-reader-word-picker]')
      const vis = (el) => { if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && el.offsetParent !== null }
      const sel = root.querySelector('select'); const btn = [...root.querySelectorAll('button')].find((b) => b.textContent.trim() === '뜻 보기')
      return { select: vis(sel), meaning: vis(btn), selectInDom: !!sel, meaningInDom: !!btn, expanded: root.querySelector(':scope > button').getAttribute('aria-expanded') }
    })
    const tabSkipsPanel = async () => {
      const seen = []
      for (let i = 0; i < 3; i++) { await page.keyboard.press('Tab'); seen.push(await focusInfo()) }
      return { pass: !seen.some((f) => f.tag === 'SELECT' || isMeaning(f)), seen: seen.map((f) => f.tag + ':' + (f.label ?? f.text)) }
    }
    const c1 = await panelVis()
    ok('R2 collapsed(initial): select/meaning not visible', c1.expanded === 'false' && !c1.select && !c1.meaning, c1)
    await page.screenshot({ path: path.join(out, `pc-${width}-r2-collapsed.png`) })
    const t1 = await tabSkipsPanel()
    ok('R2 collapsed(initial): Tab cannot reach select/meaning', t1.pass, t1.seen)
    await page.focus('[data-reader-word-picker] > button'); await page.keyboard.press('Enter')
    const e1 = await panelVis()
    ok('R2 expanded: select/meaning visible', e1.expanded === 'true' && e1.select && e1.meaning, e1)
    await page.screenshot({ path: path.join(out, `pc-${width}-r2-expanded.png`) })
    await page.keyboard.press('Enter')
    const c2 = await panelVis()
    ok('R2 re-collapsed: select/meaning not visible', c2.expanded === 'false' && !c2.select && !c2.meaning, c2)
    await strictFocus('R2 re-collapsed: focus stays on toggle', isToggle)
    const t2 = await tabSkipsPanel()
    ok('R2 re-collapsed: Tab cannot reach select/meaning', t2.pass, t2.seen)
    await page.focus('[data-reader-word-picker] > button')
    const io0 = await io()
    // 2 펼치기 · 고르기 → 조회 0
    await page.keyboard.press('Enter')
    ok('expanded aria-expanded=true', (await page.getAttribute('[data-reader-word-picker] > button', 'aria-expanded')) === 'true')
    await page.keyboard.press('Tab')
    await strictFocus('Tab reaches labelled select', (f) => f.tag === 'SELECT')
    const sel = await page.$eval('[data-reader-word-picker] select', (s) => ({ opts: [...s.options].map((o) => o.value), label: s.labels?.[0]?.textContent, w: s.getBoundingClientRect().width }))
    ok('options = ordinary surfaces, first-reading order, exact dedupe', JSON.stringify(sel.opts) === JSON.stringify(EXPECTED), sel.opts)
    ok('excludes tracked/support words', !sel.opts.includes('lantern') && !sel.opts.includes('Monsieur') && !sel.opts.includes('Gatsby'))
    ok('select has visible label', sel.label === '본문 낱말', sel.label)
    ok('long word option: select width capped ≤260', sel.w <= 260, sel.w)
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown')
    ok('keyboard selection moved to didn’t', (await page.$eval('[data-reader-word-picker] select', (s) => s.value)) === 'didn’t')
    const io1 = await io()
    ok('expand/select: 0 lookup/TTS/storage/write', (await lookups()).length === 0 && io1.storage === io0.storage && io1.tts === io0.tts && io1.writes === 0, { io0, io1 })
    ok('no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    await page.screenshot({ path: path.join(out, `pc-${width}-expanded.png`) })

    // 3 「뜻 보기」 → 기존 조회 1회 · 누른 단추 기준 · 비모달 초점
    await page.keyboard.press('Tab')
    await strictFocus('Tab reaches meaning button', isMeaning)
    const btnRect = await page.$eval('[data-reader-word-picker] button:has-text("뜻 보기")', (b) => b.getBoundingClientRect().toJSON())
    const y0 = await page.evaluate(() => scrollY)
    await page.keyboard.press('Enter')
    await page.waitForSelector('[role="dialog"][aria-label="didn’t 뜻"]')
    await raf()
    ok('explicit meaning: exactly 1 lookup with surface', JSON.stringify(await lookups()) === JSON.stringify(['didn’t']), await lookups())
    const dlg = await page.$eval('[role="dialog"][aria-label$=" 뜻"]', (d) => ({ nonmodal: d.getAttribute('data-word-lookup'), r: d.getBoundingClientRect().toJSON(), text: d.textContent }))
    ok('popup is existing WordLookupPopover nonmodal', dlg.nonmodal === 'nonmodal')
    ok('popup anchored at activated button', Math.abs(dlg.r.left - Math.max(8, btnRect.left)) < 2 && (dlg.r.top >= btnRect.bottom - 1 || dlg.r.bottom <= btnRect.top + 1), { btnRect, dlg: dlg.r })
    ok('popup shows double meaning', dlg.text.includes('didn’t 뜻(이중)') || dlg.text.includes('뜻(이중)'), dlg.text.slice(0, 80))
    await strictFocus('focus moved into popup (visible ring)', (f) => f.role === 'dialog', false)
    await page.screenshot({ path: path.join(out, `pc-${width}-popup.png`) })
    // 4 Esc → 연 단추로 복귀(스크롤 없음)
    await page.keyboard.press('Escape')
    await raf()
    ok('Esc closes popup', !(await dialog()))
    await strictFocus('Esc restores focus to meaning button', isMeaning)
    ok('Esc restore without scroll', (await page.evaluate(() => scrollY)) === y0)
    // 5 닫기 단추 → 복귀
    await page.keyboard.press('Enter'); await page.waitForSelector('[role="dialog"][aria-label$=" 뜻"]'); await raf()
    const closeSel = '[role="dialog"][aria-label$=" 뜻"] button[aria-label*="닫기"]'
    ok('close button exists', !!(await page.$(closeSel)))
    await page.focus(closeSel); await page.keyboard.press('Enter'); await raf()
    ok('button close closes popup', !(await dialog()))
    await strictFocus('button close restores focus to meaning button', isMeaning)
    // 6 Tab 이탈 → 닫히고 사용자가 옮긴 곳에 둔다
    await page.keyboard.press('Enter'); await page.waitForSelector('[role="dialog"][aria-label$=" 뜻"]'); await raf()
    // 창 안 조작(발음 듣기 등)으로 옮기는 Tab 은 닫지 않는다 — 창 밖으로 나갈 때까지 Tab
    let insideTabs = 0
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab'); await raf()
      if (!(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"][aria-label$=" 뜻"]')))) break
      insideTabs++
    }
    ok('Tab inside popup keeps it open', insideTabs >= 1, insideTabs)
    const afterTab = await focusInfo()
    ok('Tab departure closes and keeps user focus (not opener)', !(await dialog()) && !isMeaning(afterTab), afterTab)
    // 7 바깥 누름 → 닫히고 초점 강제 안 함
    await page.focus('[data-reader-word-picker] button:has-text("뜻 보기")'); await page.keyboard.press('Enter'); await page.waitForSelector('[role="dialog"][aria-label$=" 뜻"]'); await raf()
    await page.mouse.click(width - 20, 880); await raf()
    ok('outside click closes, focus not forced to opener', !(await dialog()) && !isMeaning(await focusInfo()))
    // 8 스크롤 → 닫히고 복귀 없음
    await page.focus('[data-reader-word-picker] button:has-text("뜻 보기")'); await page.keyboard.press('Enter'); await page.waitForSelector('[role="dialog"][aria-label$=" 뜻"]'); await raf()
    await page.evaluate(() => window.dispatchEvent(new Event('scroll'))); await raf()
    ok('scroll closes, no focus return', !(await dialog()) && !isMeaning(await focusInfo()))
    // 9 다른 길(본문 누름)로 열면 키보드 opener 를 버린다 · 기존 누름 = 비모달 아님
    await page.focus('[data-reader-word-picker] button:has-text("뜻 보기")'); await page.keyboard.press('Enter'); await page.waitForSelector('[role="dialog"][aria-label$=" 뜻"]'); await raf()
    await page.click('[data-lookup="door"]')
    await page.waitForSelector('[role="dialog"][aria-label="door 뜻"]'); await raf()
    ok('pointer path popup is legacy (not nonmodal)', (await page.$eval('[role="dialog"][aria-label$=" 뜻"]', (d) => d.getAttribute('data-word-lookup'))) === null)
    await page.keyboard.press('Escape'); await raf()
    ok('after pointer path, Esc does not return to keyboard opener', !(await dialog()) && !isMeaning(await focusInfo()))
    // 10 지원 토큰(대체 경로) → opener 버림 · 지원 gloss 그대로
    await page.focus('[data-reader-word-picker] button:has-text("뜻 보기")'); await page.keyboard.press('Enter'); await page.waitForSelector('[role="dialog"][data-word-lookup]'); await raf()
    await page.click('[data-support]'); await raf()
    ok('support tap replaces keyboard popup', !(await page.$('[data-word-lookup="nonmodal"]')))
    await page.keyboard.press('Escape'); await raf()
    ok('after support path, focus not returned to opener', !isMeaning(await focusInfo()))

    // 11 같은 범위 재렌더 → 펼침 · 고른 낱말 유지
    await page.selectOption('[data-reader-word-picker] select', 'door')
    await page.evaluate(() => window.__setMaterial('T1', 'A')); await raf()
    ok('same-scope rerender preserves expanded + selection', (await page.getAttribute('[data-reader-word-picker] > button', 'aria-expanded')) === 'true' && (await page.$eval('[data-reader-word-picker] select', (s) => s.value)) === 'door')
    // 12 열린 키보드 창 + 글 id 변경 → 창 · 고르기 · opener 즉시 버림
    await page.focus('[data-reader-word-picker] button:has-text("뜻 보기")'); await page.keyboard.press('Enter'); await page.waitForSelector('[data-word-lookup="nonmodal"]')
    const before = (await lookups()).length
    await page.evaluate(() => window.__setMaterial('T2', 'A')); await raf()
    ok('textId change: popup gone, picker collapsed/reset', !(await dialog()) && (await page.getAttribute('[data-reader-word-picker] > button', 'aria-expanded')) === 'false' && !(await page.$('[data-reader-word-picker] select')) && (await (async () => { await page.click('[data-reader-word-picker] > button'); const v = await page.$eval('[data-reader-word-picker] select', (s) => s.value); await page.click('[data-reader-word-picker] > button'); return v })()) === 'The')
    ok('textId change: no extra lookup', (await lookups()).length === before)
    // 13 같은 id · 본문 변경 → 새 자료 목록
    await page.evaluate(() => window.__setMaterial('T2', 'B')); await raf()
    await page.click('[data-reader-word-picker] > button')
    ok('body change: options from new paragraphs', JSON.stringify(await page.$$eval('[data-reader-word-picker] option', (o) => o.map((x) => x.value))) === JSON.stringify(['A', 'quiet', 'river', 'runs', 'north']))
    // 14 Esc 직후 같은 틱에 자료 변경 → 늦은 초점 복귀가 새 자료로 가지 않는다
    await page.focus('[data-reader-word-picker] button:has-text("뜻 보기")'); await page.keyboard.press('Enter'); await page.waitForSelector('[data-word-lookup="nonmodal"]'); await raf()
    await page.evaluate(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.__setMaterial('T3', 'A') })
    await raf()
    ok('delayed focus return does not focus new material', !isMeaning(await focusInfo()) && !(await dialog()))
    // 15 사전 실패 · 로딩 = 기존 피드백
    await page.evaluate(() => { window.__lookupMode = 'fail' })
    await page.click('[data-reader-word-picker] > button')
    await page.focus('[data-reader-word-picker] button:has-text("뜻 보기")'); await page.keyboard.press('Enter'); await page.waitForSelector('[data-word-lookup="nonmodal"]'); await page.waitForTimeout(200)
    const failTxt = await page.$eval('[role="dialog"][aria-label$=" 뜻"]', (d) => ({ busy: d.getAttribute('aria-busy'), t: d.textContent }))
    ok('failure: existing feedback, not busy, no meaning', failTxt.busy === 'false' && !failTxt.t.includes('뜻(이중)'), failTxt.t.slice(0, 80))
    await page.keyboard.press('Escape'); await raf()
    await page.evaluate(() => { window.__lookupMode = 'slow' })
    await page.focus('[data-reader-word-picker] button:has-text("뜻 보기")'); await page.keyboard.press('Enter'); await page.waitForSelector('[data-word-lookup="nonmodal"]')
    ok('loading: existing aria-busy=true', (await page.getAttribute('[role="dialog"][aria-label$=" 뜻"]', 'aria-busy')) === 'true')
    await page.keyboard.press('Escape'); await raf()
    // 16 학습 대상만 있는 자료 → 빈 단추 없음
    await page.evaluate(() => window.__setMaterial('T4', 'T')); await raf()
    ok('only tracked/support material: no picker', !(await page.$('[data-reader-word-picker]')))
    // 17 T-0209 근거 문장 · 듣기 단추 회귀는 vitest(reading-universe-anchor) — 여기선 본문 문단 배치 그대로
  }

  const ioEnd = await io()
  ok('no DB writes / external requests / page errors', ioEnd.writes === 0 && external.length === 0 && errors.length === 0, { ioEnd, external, errors })
  results.viewports[width] = { checks }
  await page.close()
}
await browser.close()
server.close()
results.failed = failed
results.total = Object.values(results.viewports).reduce((n, v) => n + v.checks.length, 0)
fs.writeFileSync(path.join(out, baseline ? 'baseline-http-results.json' : 'pc-http-results.json'), JSON.stringify(results, null, 2))
for (const [w, v] of Object.entries(results.viewports)) for (const c of v.checks) if (!c.pass) console.log('FAIL', w, c.name, JSON.stringify(c.detail))
console.log(`${results.mode}: ${results.total - failed}/${results.total} pass`)
process.exit(failed ? 1 : 0)
