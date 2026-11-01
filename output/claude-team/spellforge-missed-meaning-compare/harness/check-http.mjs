// output/claude-team/spellforge-missed-meaning-compare/harness/check-http.mjs
// node check-http.mjs — 이미 만든 dist/ 하네스 번들을 127.0.0.1 HTTP 로 띄워 PC 1280 · 1440 에서 잰다(다시 빌드하지 않음).
// 실제 Tab/Enter · IME · 초점(activeElement + 보이는 outline/box-shadow) · 신원 교체 · 낡은 닫기 · 권한 상실 · 재입력 배타 · 넘침. 바깥 네트워크는 막는다.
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

const FILES = { '/index.html': 'index.html', '/dist/app.js': 'dist/app.js', '/dist/app.css': 'dist/app.css' }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' }
const bundle = Object.fromEntries(Object.entries(FILES).map(([u, f]) => [u, createHash('sha256').update(readFileSync(resolve(here, f))).digest('hex')]))
const server = createServer((rq, rs) => {
  const f = FILES[(rq.url ?? '/').split('?')[0] === '/' ? '/index.html' : (rq.url ?? '').split('?')[0]]
  if (!f) { rs.writeHead(404).end(); return }
  rs.writeHead(200, { 'content-type': TYPES[extname(f)] }).end(readFileSync(resolve(here, f)))
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const origin = `http://127.0.0.1:${server.address().port}`
const url = `${origin}/index.html`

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

const DRAFT = '회복 <b>x</b> & 탄력'
const results = { observed_at: new Date().toISOString(), url, bundle_sha256: bundle, widths: {} }
const browser = await chromium.launch()
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const cdp = await page.context().newCDPSession(page)
  const external = []
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external.push(r.request().url()), r.abort())))
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  await page.waitForSelector('[data-testid="sf-miss"]')
  const r = {}
  const rows = page.locator('[data-testid="sf-miss"]')
  const row0 = rows.nth(0)
  const row1 = rows.nth(1)
  const tid = (loc, t) => loc.locator(`[data-testid="${t}"]`)
  const h = (name) => page.evaluate((n) => window.__h[n](), name)
  const focusInfo = () => page.evaluate(() => {
    const el = document.activeElement
    const s = getComputedStyle(el)
    return { testid: el.getAttribute('data-testid'), text: (el.textContent ?? '').trim().slice(0, 30), outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineColor: s.outlineColor, boxShadow: s.boxShadow }
  })
  const judged = async (expectTid, rowIdx) => {
    const f = await focusInfo()
    const inRow = await rows.nth(rowIdx).evaluate((li) => li.contains(document.activeElement))
    const v = visibleFocus(f)
    return { ...f, inRow, expected: expectTid, judged: v, ok: f.testid === expectTid && inRow && v.visible }
  }
  // 저장된 React 핸들러(낡은 콜백)를 꺼내 둔다
  const keepHandler = (loc, name, prop) => loc.evaluate((el, [n, p]) => { const k = Object.keys(el).find((x) => x.startsWith('__reactProps')); window[n] = el[k][p] }, [name, prop])

  r.openers = await page.locator('[data-testid="sf-miss-meaning-open"]').count()
  r.blank_row_opener = await tid(rows.nth(2), 'sf-miss-meaning-open').count()
  // 1) 실제 Tab 으로 첫 행의 여는 단추까지 — 읽기 순서: 철자 확인 → 다시 써보기 → 뜻 떠올리기
  const order = []
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab')
    const f = await focusInfo()
    order.push(f.testid ?? f.text)
    if (f.testid === 'sf-miss-meaning-open') break
  }
  r.tab_order = order
  r.opener_focus = await judged('sf-miss-meaning-open', 0)
  await page.keyboard.press('Enter')
  r.after_open = {
    draft_focus: await judged('sf-miss-meaning-draft', 0),
    word: await tid(row0, 'sf-miss-meaning-word').textContent(),
    retype: await tid(row0, 'sf-miss-retype').count(),
    first_error: await row0.getByText('resilent').count(),
    old_meaning_visible: await row0.getByText('어려움이나').count(),
    other_row_normal: await tid(row1, 'sf-miss-meaning-open').count(),
  }
  // 2) IME 조합 중 Enter 는 견주지 않는다 · 조합 확정 글자 보존
  await cdp.send('Input.imeSetComposition', { text: '회복', selectionStart: 2, selectionEnd: 2 })
  await tid(row0, 'sf-miss-meaning-draft').dispatchEvent('keydown', { key: 'Enter', isComposing: true, keyCode: 229 })
  r.ime_enter_result = await tid(row0, 'sf-miss-meaning-result').count()
  await cdp.send('Input.insertText', { text: '회복' })
  await page.keyboard.type(' <b>x</b> & 탄력')
  r.ime_value = await tid(row0, 'sf-miss-meaning-draft').inputValue()
  await page.screenshot({ path: resolve(out, `pc-http-${width}-draft.png`), fullPage: true })
  // 3) Tab → 견주기 단추 · Enter
  await page.keyboard.press('Tab')
  r.reveal_focus = await judged('sf-miss-meaning-reveal', 0)
  await page.keyboard.press('Enter')
  r.revealed = {
    own: await tid(row0, 'sf-miss-meaning-own').textContent(),
    registered: await tid(row0, 'sf-miss-meaning-registered').textContent(),
    escaped: !(await tid(row0, 'sf-miss-meaning-result').innerHTML()).includes('<b>'),
    grade_words: await row0.getByText(/맞아요|틀렸|같아요|달라요/).count(),
  }
  await page.screenshot({ path: resolve(out, `pc-http-${width}-revealed.png`), fullPage: true })
  // 4) 같은 원천 다시 그리기 · 값이 같은 사본 → 초안 · 견주기 유지
  await h('rerenderSame')
  await h('copyMisses')
  r.same_source = { draft: await tid(row0, 'sf-miss-meaning-draft').inputValue(), result: await tid(row0, 'sf-miss-meaning-result').count() }
  // 5) Tab → 닫기 · Enter → 일반 행 복귀 + 여는 단추로 초점
  await page.keyboard.press('Tab')
  r.close_focus = await judged('sf-miss-meaning-close', 0)
  await page.keyboard.press('Enter')
  r.after_close = { meaning: await tid(row0, 'sf-miss-meaning').count(), retype_open: await tid(row0, 'sf-miss-retype-open').count(), first_error_hidden: (await row0.getByText('resilent').count()) === 0, focus: await judged('sf-miss-meaning-open', 0) }
  await page.screenshot({ path: resolve(out, `pc-http-${width}-closed-focus.png`), fullPage: true })
  // 6) 빈 초안 견주기 → 「쓰지 않음」
  await tid(row1, 'sf-miss-meaning-open').click()
  await page.keyboard.press('Enter')
  r.empty = { own: await tid(row1, 'sf-miss-meaning-own').textContent(), registered: await tid(row1, 'sf-miss-meaning-registered').textContent() }
  await tid(row1, 'sf-miss-meaning-close').click()
  // 7) 재입력과 배타 — 다시 써보기를 연 채 뜻 떠올리기를 열면 재입력 영역이 사라지고, 닫으면 접힌 재입력으로
  await tid(row0, 'sf-miss-retype-open').click()
  await tid(row0, 'sf-miss-retype-input').fill('resilant')
  await tid(row0, 'sf-miss-meaning-open').click()
  r.exclusive_open = { retype: await tid(row0, 'sf-miss-retype').count(), meaning: await tid(row0, 'sf-miss-meaning').count() }
  await tid(row0, 'sf-miss-meaning-close').click()
  r.exclusive_close = { retype_input: await tid(row0, 'sf-miss-retype-input').count(), meaning: await tid(row0, 'sf-miss-meaning').count() }
  // 8) 낡은 닫기 A 는 새 신원 B 의 초안을 버리지 못한다 · 낡은 견주기도 무력
  await tid(row0, 'sf-miss-meaning-open').click()
  await page.keyboard.type('A 초안')
  await keepHandler(tid(row0, 'sf-miss-meaning-close'), '__oldClose', 'onClick')
  await keepHandler(tid(row0, 'sf-miss-meaning-reveal'), '__oldReveal', 'onClick')
  await h('reviseFirst')
  r.identity_change_first_paint = { meaning: await tid(row0, 'sf-miss-meaning').count(), opener: await tid(row0, 'sf-miss-meaning-open').count() }
  await tid(row0, 'sf-miss-meaning-open').click()
  r.new_identity_draft_empty = (await tid(row0, 'sf-miss-meaning-draft').inputValue()) === ''
  await page.keyboard.type('B 초안')
  await page.evaluate(() => { window.__oldReveal(); window.__oldClose() })
  await page.waitForTimeout(50)
  r.stale = { meaning: await tid(row0, 'sf-miss-meaning').count(), draft: await tid(row0, 'sf-miss-meaning-draft').inputValue(), result: await tid(row0, 'sf-miss-meaning-result').count(), focus: (await focusInfo()).testid }
  // 9) 권한 상실 뒤 조작은 아무것도 못 한다(보이기 · 고치기 · 닫기 · 초점)
  await keepHandler(tid(row0, 'sf-miss-meaning-close'), '__bClose', 'onClick')
  await page.evaluate(() => window.__h.revoke())
  await tid(row0, 'sf-miss-meaning-reveal').click()
  await tid(row0, 'sf-miss-meaning-draft').press('x')
  await page.evaluate(() => window.__bClose())
  await page.waitForTimeout(50)
  r.revoked = { result: await tid(row0, 'sf-miss-meaning-result').count(), draft: await tid(row0, 'sf-miss-meaning-draft').count() ? await tid(row0, 'sf-miss-meaning-draft').inputValue() : null, still_open: await tid(row0, 'sf-miss-meaning').count(), focus: (await focusInfo()).testid }
  await h('restore')
  r.restored_same = { draft: await tid(row0, 'sf-miss-meaning-draft').inputValue() }
  // 10) 새 세션 키 → 첫 화면부터 닫힘 · 옛 닫기 무력
  await h('newKey')
  await page.evaluate(() => window.__bClose())
  r.new_key = { meaning: await page.locator('[data-testid="sf-miss-meaning"]').count(), openers: await page.locator('[data-testid="sf-miss-meaning-open"]').count() }
  // 11) T-0335 보정 — 지켜본 권한 · 신원 전이 뒤 되돌아와도 자동으로 다시 열리지 않는다 · 초점도 안 옮긴다
  await h('keyA')
  await tid(row1, 'sf-miss-meaning-open').click()
  await page.keyboard.type('C 초안')
  await h('availOff')
  r.avail_off = { meaning: await page.locator('[data-testid="sf-miss-meaning"]').count() }
  await h('availOn')
  await page.waitForTimeout(50)
  r.avail_restored = { meaning: await page.locator('[data-testid="sf-miss-meaning"]').count(), openers: await page.locator('[data-testid="sf-miss-meaning-open"]').count(), focus: (await focusInfo()).testid }
  await tid(row1, 'sf-miss-meaning-open').click()
  r.reopen_after_restore_empty = (await tid(row1, 'sf-miss-meaning-draft').inputValue()) === ''
  await page.keyboard.type('D 초안')
  await keepHandler(tid(row1, 'sf-miss-meaning-close'), '__aClose', 'onClick')
  await h('newKey')
  await h('keyA')
  await page.evaluate(() => window.__aClose())
  await page.waitForTimeout(50)
  r.aba = { meaning: await page.locator('[data-testid="sf-miss-meaning"]').count(), openers: await page.locator('[data-testid="sf-miss-meaning-open"]').count(), focus: (await focusInfo()).testid }
  await page.screenshot({ path: resolve(out, `pc-http-${width}-aba-closed.png`), fullPage: true })
  // 크기 · 넘침(열고 견준 상태)
  await tid(row0, 'sf-miss-meaning-open').click()
  await tid(row0, 'sf-miss-meaning-reveal').click()
  r.sizes = await page.evaluate(() => [...document.querySelectorAll('[data-testid="sf-miss"] button, [data-testid="sf-miss"] input, [data-testid="sf-miss"] a')].map((e) => [e.getAttribute('data-testid'), Math.round(e.getBoundingClientRect().height)]))
  r.overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    rows: [...document.querySelectorAll('[data-testid="sf-miss"] *')].filter((e) => e.tagName !== 'INPUT' && e.scrollWidth > e.clientWidth + 1).map((e) => e.outerHTML.slice(0, 80)),
  }))
  r.scores = await page.evaluate(() => window.__scores.length)
  r.external_requests = external
  r.page_errors = errors
  results.widths[width] = r
  await page.close()
}
await browser.close()
server.close()

const checks = []
for (const [w, r] of Object.entries(results.widths)) {
  const c = (name, ok) => checks.push({ width: Number(w), name, ok: Boolean(ok) })
  c('opener only on rows with capability + meaning (2 of 3)', r.openers === 2 && r.blank_row_opener === 0)
  c('Tab order retype opener -> meaning opener, opener visible focus', r.tab_order.at(-2) === 'sf-miss-retype-open' && r.opener_focus.ok)
  c('open replaces meaning/first error/retype; English word; draft focused visibly', r.after_open.draft_focus.ok && r.after_open.word === 'resilient' && r.after_open.retype === 0 && r.after_open.first_error === 0 && r.after_open.old_meaning_visible === 0 && r.after_open.other_row_normal === 1)
  c('IME composing Enter does not reveal; composed text kept', r.ime_enter_result === 0 && r.ime_value === DRAFT)
  c('reveal visible focus; Enter shows escaped draft + registered meaning, no grade', r.reveal_focus.ok && r.revealed.own === DRAFT && r.revealed.escaped && r.revealed.registered.startsWith('어려움이나') && r.revealed.grade_words === 0)
  c('same-source rerender/copies retain draft + reveal', r.same_source.draft === DRAFT && r.same_source.result === 1)
  c('close restores normal row and focuses opener visibly', r.close_focus.ok && r.after_close.meaning === 0 && r.after_close.retype_open === 1 && r.after_close.first_error_hidden && r.after_close.focus.ok)
  c('empty draft shows 쓰지 않음', r.empty.own === '쓰지 않음' && r.empty.registered === '소중히 여기다')
  c('mutually exclusive with retype', r.exclusive_open.retype === 0 && r.exclusive_open.meaning === 1 && r.exclusive_close.retype_input === 0 && r.exclusive_close.meaning === 0)
  c('identity change resets before first paint; new draft empty', r.identity_change_first_paint.meaning === 0 && r.identity_change_first_paint.opener === 1 && r.new_identity_draft_empty)
  c('stale close/reveal A inert on B', r.stale.meaning === 1 && r.stale.draft === 'B 초안' && r.stale.result === 0 && r.stale.focus === 'sf-miss-meaning-draft')
  c('revoked capability: no reveal/edit/close/focus move', r.revoked.result === 0 && r.revoked.draft === 'B 초안' && r.revoked.still_open === 1 && r.revoked.focus === 'sf-miss-meaning-draft' && r.restored_same.draft === 'B 초안')
  c('new session key closes; old close inert', r.new_key.meaning === 0 && r.new_key.openers === 2)
  c('availability off->on: stays closed, no focus move, deliberate reopen starts empty', r.avail_off.meaning === 0 && r.avail_restored.meaning === 0 && r.avail_restored.openers === 2 && r.avail_restored.focus !== 'sf-miss-meaning-open' && r.avail_restored.focus !== 'sf-miss-meaning-draft' && r.reopen_after_restore_empty)
  c('A->B->A: stays closed; stale A close moves no focus', r.aba.meaning === 0 && r.aba.openers === 2 && r.aba.focus !== 'sf-miss-meaning-open' && r.aba.focus !== 'sf-miss-meaning-draft')
  c('>=44px controls', r.sizes.length >= 5 && r.sizes.every(([, x]) => x >= 44))
  c('no overflow', !r.overflow.doc && r.overflow.rows.length === 0)
  c('score callback once, 0 extra', r.scores === 1)
  c('no external requests / page errors', r.external_requests.length === 0 && r.page_errors.length === 0)
}
results.checks = checks
results.pass = checks.every((c) => c.ok)
writeFileSync(resolve(out, 'pc-http-results.json'), JSON.stringify(results, null, 2))
console.log(url, JSON.stringify(checks.filter((c) => !c.ok)), 'pass=', results.pass, 'checks=', checks.length)
