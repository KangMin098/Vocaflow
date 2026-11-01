// output/claude-team/spellforge-visible-input/harness/check-http.mjs
// node check-http.mjs <baseline|after> — 실제 SpellForge 번들을 127.0.0.1 HTTP 로 띄워 PC 1280 · 1440 에서 실제 키보드로 잰다. 넘친 입력 표시 · 숨은 정답 확인 단추 Tab · 보이는 초점. 바깥 네트워크 차단.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { dirname, extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(here, '..')
const req = createRequire(resolve(here, '../../../../apps/web/package.json'))
const { chromium } = req('@playwright/test')

const V = process.argv[2] ?? 'after'
const FILES = { '/index.html': 'index.html', [`/dist/${V}.js`]: `dist/${V}.js`, '/dist/app.css': 'dist/app.css' }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' }
const bundle = Object.fromEntries(Object.entries(FILES).map(([u, f]) => [u, createHash('sha256').update(readFileSync(resolve(here, f))).digest('hex')]))
const server = createServer((rq, rs) => {
  const f = FILES[(rq.url ?? '/').split('?')[0] === '/' ? '/index.html' : (rq.url ?? '').split('?')[0]]
  if (!f) { rs.writeHead(404).end(); return }
  rs.writeHead(200, { 'content-type': TYPES[extname(f)] }).end(readFileSync(resolve(here, f)))
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const origin = `http://127.0.0.1:${server.address().port}`
const url = `${origin}/index.html?b=${V}`

// 보이는 초점: outline(투명 아님 · 폭>0) 또는 box-shadow 중 투명 아닌 층의 blur 또는 spread > 0
function visibleFocus(s) {
  const transparent = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
  const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 && !transparent(s.outlineColor)
  const layers = s.boxShadow === 'none' ? [] : s.boxShadow.split(/,(?![^(]*\))/).map((l) => l.trim())
  const shadow = layers.some((l) => {
    const color = (l.match(/rgba?\([^)]*\)/) ?? [''])[0]
    const nums = l.replace(/rgba?\([^)]*\)/, '').replace('inset', '').trim().split(/\s+/).map(parseFloat)
    return !transparent(color) && ((nums[2] ?? 0) > 0 || (nums[3] ?? 0) > 0)
  })
  return { outline, shadow, visible: outline || shadow }
}

const results = { variant: V, observed_at: new Date().toISOString(), url, bundle_sha256: bundle, widths: {} }
const browser = await chromium.launch()
const focusInfo = (page) => page.evaluate(() => {
  const el = document.activeElement
  const s = getComputedStyle(el)
  let op = 1
  for (let n = el; n && n !== document.documentElement; n = n.parentElement) op *= parseFloat(getComputedStyle(n).opacity)
  const r = el.getBoundingClientRect()
  return { tag: el.tagName, text: (el.textContent ?? '').trim().slice(0, 20), aria: el.getAttribute('aria-label'), opacity: op, ariaHidden: el.closest('[aria-hidden="true"]') !== null, height: Math.round(r.height), outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineColor: s.outlineColor, boxShadow: s.boxShadow }
})
// 슬롯 영역에 보이는 글자(입력 칸 형제 div 의 글자 칸들)
const slotText = (page) => page.evaluate(() => [...document.querySelectorAll('[aria-label^="글자 "], [aria-label^="넘친 글자 "]')].map((e) => ({ label: e.getAttribute('aria-label'), text: e.textContent, cls: e.className.includes('slot-error') ? 'error' : e.className.includes('slot-correct') ? 'correct' : 'neutral', visible: e.getBoundingClientRect().width > 0 })))
const open = async (width, mode) => {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const external = []
  const errors = []
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external.push(r.request().url()), r.abort())))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.addInitScript((m) => localStorage.setItem('spellforge:mode', m), mode)
  await page.goto(url)
  await page.waitForSelector('input[aria-label="단어 입력"]')
  return { page, external, errors }
}
for (const width of [1280, 1440]) {
  const r = {}
  // A) delayed: 실제 키보드로 목표(cat)보다 긴 "catxy" 입력 — 모든 글자가 보이는가 · 제출 전 정오 신호 없음
  {
    const { page, external, errors } = await open(width, 'delayed')
    await page.locator('input[aria-label="단어 입력"]').focus()
    await page.keyboard.type('catxy')
    r.delayed_value = await page.locator('input[aria-label="단어 입력"]').inputValue()
    r.delayed_slots = await slotText(page)
    r.delayed_visible_chars = r.delayed_slots.filter((s) => s.visible).map((s) => s.text).join('')
    await page.screenshot({ path: resolve(out, `${V}-${width}-delayed-overflow.png`), fullPage: true })
    // 타이핑 칸의 Tab 은 힌트라(SpellForge 설계) 칸을 떠난 자리(브라우저 순차 탐색 시작점 = 칸)에서 실제 Tab 으로 앞으로
    await page.evaluate(() => document.activeElement.blur())
    const seq = []
    for (let i = 0; i < 15; i++) {
      await page.keyboard.press('Tab')
      await page.waitForTimeout(400)
      const f = await focusInfo(page)
      seq.push(f)
      if (f.text.startsWith('정답 확인')) break
    }
    r.delayed_confirm_focus = seq.at(-1)
    r.delayed_confirm_focus.judged = visibleFocus(r.delayed_confirm_focus)
    await page.screenshot({ path: resolve(out, `${V}-${width}-delayed-confirm-focus.png`), fullPage: true })
    r.delayed_external = external.length
    r.delayed_errors = errors
    await page.close()
  }
  // B) realtime: 오답 "cbtxy" 입력(성공 없음) — 넘친 글자 표시 · 실제 Tab 이 보이지 않는 단추에 서는가
  {
    const { page, external, errors } = await open(width, 'realtime')
    await page.locator('input[aria-label="단어 입력"]').focus()
    await page.keyboard.type('cbtxy')
    r.realtime_value = await page.locator('input[aria-label="단어 입력"]').inputValue()
    r.realtime_slots = await slotText(page)
    r.realtime_visible_chars = r.realtime_slots.filter((s) => s.visible).map((s) => s.text).join('')
    r.confirm_dom = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.startsWith('정답 확인')); return b ? { present: true, disabled: b.disabled, tabIndex: b.tabIndex, ariaHidden: b.closest('[aria-hidden="true"]') !== null } : { present: false } })
    // 칸 뒤쪽 조작부 전부를 칸을 떠난 자리에서 실제 Tab 으로 문서 끝까지 훑는다
    await page.evaluate(() => document.activeElement.blur())
    const seq = []
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab')
      await page.waitForTimeout(300)
      const f = await focusInfo(page)
      seq.push(f)
      if (f.tag === 'INPUT' || f.tag === 'BODY') break
    }
    r.realtime_tab_seq = seq.map((f) => ({ tag: f.tag, text: f.text, aria: f.aria, opacity: f.opacity, ariaHidden: f.ariaHidden, height: f.height, visible_focus: visibleFocus(f).visible }))
    r.realtime_invisible_stops = r.realtime_tab_seq.filter((f) => f.tag !== 'BODY' && f.tag !== 'INPUT' && (f.opacity < 0.5 || f.ariaHidden))
    r.realtime_confirm_stops = r.realtime_tab_seq.filter((f) => f.text.startsWith('정답 확인')).length
    await page.screenshot({ path: resolve(out, `${V}-${width}-realtime-overflow.png`), fullPage: true })
    r.overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    r.realtime_external = external.length
    r.realtime_errors = errors
    await page.close()
  }
  results.widths[width] = r
}
await browser.close()
server.close()

const checks = []
for (const [w, r] of Object.entries(results.widths)) {
  const c = (name, ok) => checks.push({ width: Number(w), name, ok: Boolean(ok) })
  c('S1 delayed: input value kept untruncated', r.delayed_value === 'catxy')
  c('S1 delayed: every typed char visible incl. overflow', r.delayed_visible_chars === 'catxy')
  c('S1 delayed: no pre-submit correctness on any slot', r.delayed_slots.every((s) => s.cls === 'neutral'))
  c('S1 realtime: every typed char visible incl. overflow', r.realtime_value === 'cbtxy' && r.realtime_visible_chars === 'cbtxy')
  c('S1 realtime: overflow chars carry no correctness signal', r.realtime_slots.filter((s) => (s.label ?? '').startsWith('넘친')).length === 2 && r.realtime_slots.filter((s) => (s.label ?? '').startsWith('넘친')).every((s) => s.cls === 'neutral'))
  c('S2 realtime: hidden Confirm never a Tab stop / not announced', r.realtime_confirm_stops === 0 && r.realtime_invisible_stops.length === 0 && (!r.confirm_dom.present || r.confirm_dom.ariaHidden))
  c('S2 delayed: visible Confirm strict visible focus', r.delayed_confirm_focus.text.startsWith('정답 확인') && r.delayed_confirm_focus.opacity > 0.9 && r.delayed_confirm_focus.judged.visible)
  c('no overflow / external requests / page errors', !r.overflow && r.delayed_external === 0 && r.realtime_external === 0 && r.delayed_errors.length === 0 && r.realtime_errors.length === 0)
}
results.checks = checks
results.pass = checks.every((c) => c.ok)
writeFileSync(resolve(out, `${V}-results.json`), JSON.stringify(results, null, 2))
console.log(V, url, JSON.stringify(checks.filter((c) => !c.ok).map((c) => `${c.width} ${c.name}`)), 'pass=', results.pass, `${checks.filter((c) => c.ok).length}/${checks.length}`)
