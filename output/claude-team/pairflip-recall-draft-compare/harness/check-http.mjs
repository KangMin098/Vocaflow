// output/claude-team/pairflip-recall-draft-compare/harness/check-http.mjs
// node check-http.mjs — 이미 만든 dist/ 하네스 번들(다시 빌드하지 않음)을 127.0.0.1 HTTP 로 띄워 영향 경로만 PC 1280 · 1440 에서 잰다.
// 비교 열기 · Tab/Enter/Space · 초점(activeElement + 보이는 outline/box-shadow) · 레이아웃 · 넘침. 바깥 네트워크는 막는다.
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

const DRAFT = '아끼다 <b>x</b>'
const results = { observed_at: new Date().toISOString(), url, bundle_sha256: bundle, widths: {} }
const browser = await chromium.launch()
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const external = []
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external.push(r.request().url()), r.abort())))
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  await page.waitForSelector('[data-testid="pf-recall-pair"]')
  const r = {}
  const row = page.locator('[data-testid="pf-recall-pair"]').nth(0)
  const input = row.locator('[data-testid="pf-recall-draft"]')
  const btn = row.getByRole('button')
  const focusInfo = (loc) => loc.evaluate((el) => {
    const s = getComputedStyle(el)
    return { active: el === document.activeElement, outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineColor: s.outlineColor, boxShadow: s.boxShadow }
  })
  await page.keyboard.press('Tab')
  for (let i = 0; i < 40 && !(await input.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
  r.input_focus = await focusInfo(input)
  r.input_focus.judged = visibleFocus(r.input_focus)
  await page.keyboard.type(DRAFT)
  await page.keyboard.press('Tab')
  r.button_focus = await focusInfo(btn)
  r.button_focus.judged = visibleFocus(r.button_focus)
  await page.screenshot({ path: resolve(out, `pc-http-${width}-focus.png`), fullPage: true })
  await page.keyboard.press('Enter')
  r.after_enter = {
    expanded: await btn.getAttribute('aria-expanded'),
    mine: await row.locator('[data-testid="pf-recall-mine"]').textContent(),
    registered: await row.locator('dd').nth(1).textContent(),
    escaped: !(await row.locator('[data-testid="pf-recall-compare"]').innerHTML()).includes('<b>'),
  }
  await page.screenshot({ path: resolve(out, `pc-http-${width}-revealed.png`), fullPage: true })
  await page.keyboard.press('Space')
  r.after_space = { expanded: await btn.getAttribute('aria-expanded'), compare: await row.locator('[data-testid="pf-recall-compare"]').count(), draft: await input.inputValue() }
  await page.keyboard.press('Enter')
  r.after_reopen = { expanded: await btn.getAttribute('aria-expanded'), draft: await input.inputValue() }
  r.sizes = await page.evaluate(() => [...document.querySelectorAll('[data-testid="pf-recall-pair"] button, [data-testid="pf-recall-draft"]')].map((e) => Math.round(e.getBoundingClientRect().height)))
  r.overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    rows: [...document.querySelectorAll('[data-testid="pf-recall-pair"] *')].filter((e) => e.tagName !== 'INPUT' && !e.classList.contains('truncate') && e.scrollWidth > e.clientWidth + 1).map((e) => e.outerHTML.slice(0, 80)),
  }))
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
  c('input focused via Tab with visible focus', r.input_focus.active && r.input_focus.judged.visible)
  c('reveal button focused via Tab with visible focus', r.button_focus.active && r.button_focus.judged.visible)
  c('Enter reveals own draft (escaped) + registered meaning', r.after_enter.expanded === 'true' && r.after_enter.mine === DRAFT && r.after_enter.escaped && r.after_enter.registered === '소중히 여기다')
  c('Space hides, draft kept; Enter reopens', r.after_space.expanded === 'false' && r.after_space.compare === 0 && r.after_space.draft === DRAFT && r.after_reopen.expanded === 'true' && r.after_reopen.draft === DRAFT)
  c('>=44px controls', r.sizes.length === 4 && r.sizes.every((h) => h >= 44))
  c('no overflow', !r.overflow.doc && r.overflow.rows.length === 0)
  c('no external requests / page errors', r.external_requests.length === 0 && r.page_errors.length === 0)
}
results.checks = checks
results.pass = checks.every((c) => c.ok)
writeFileSync(resolve(out, 'pc-http-results.json'), JSON.stringify(results, null, 2))
console.log(url, JSON.stringify(checks.filter((c) => !c.ok)), 'pass=', results.pass, 'checks=', checks.length)
for (const [w, r] of Object.entries(results.widths)) console.log(w, JSON.stringify(r.input_focus), JSON.stringify(r.button_focus))
