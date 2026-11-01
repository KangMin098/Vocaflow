// output/claude-team/echo-trusted-short-sentences/harness/check-http.mjs
// node check-http.mjs — 이미 만든 dist/ 하네스 번들(다시 빌드하지 않음)을 127.0.0.1 HTTP 로 띄워 영향 경로만 PC 1280 · 1440 에서 잰다.
// 실제 EchoMatchPlayer 문장 이동(Tab/Enter/Space)으로 짧은 줄 Go! · I! 이 원래 자리에서 선택되는지 · 엄격한 초점 · 넘침. 바깥 네트워크 차단.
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


const EXPECTED = ['She ran to the door.', 'Go!', 'He stopped and looked back at the long and winding road behind them.', 'I!', 'Then the night was quiet.']
const results = { observed_at: new Date().toISOString(), url, bundle_sha256: bundle, widths: {} }
const browser = await chromium.launch()
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const external = []
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external.push(r.request().url()), r.abort())))
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  const r = {}
  r.sentences = await page.evaluate(() => window.__sentences)
  // 마이크 안내 → 키보드로 허용(대역 — 실제 마이크 없음)
  const grant = page.getByRole('button').first()
  await grant.focus()
  r.grant_label = await grant.textContent()
  await page.keyboard.press('Enter')
  const next = page.getByRole('button', { name: /다음/ })
  const prev = page.getByRole('button', { name: /이전/ })
  await next.waitFor()
  const shown = async () => ({ label: (await page.locator('section p').filter({ hasText: /^문장 \d+ \/ \d+$/ }).first().textContent())?.trim(), text: (await page.locator('p.font-english').first().textContent())?.replace(/^\u201C|\u201D$/g, '') })
  r.walk = [await shown()]
  // Tab 으로 「다음」 까지
  for (let i = 0; i < 60 && !(await next.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
  const focusInfo = (loc) => loc.evaluate((el) => { const s = getComputedStyle(el); return { active: el === document.activeElement, outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineColor: s.outlineColor, boxShadow: s.boxShadow } })
  r.next_focus = await focusInfo(next)
  r.next_focus.judged = visibleFocus(r.next_focus)
  await page.screenshot({ path: resolve(out, `pc-http-${width}-next-focus.png`), fullPage: true })
  for (let k = 0; k < 4; k++) {
    if (!(await next.evaluate((el) => el === document.activeElement))) await next.focus()
    await page.keyboard.press(k % 2 === 0 ? 'Enter' : 'Space')
    r.walk.push(await shown())
    if (k === 0) await page.screenshot({ path: resolve(out, `pc-http-${width}-short-go.png`), fullPage: true })
  }
  await prev.focus()
  r.prev_focus = await focusInfo(prev)
  r.prev_focus.judged = visibleFocus(r.prev_focus)
  await page.keyboard.press('Enter')
  r.after_prev = await shown()
  r.sizes = await page.evaluate(() => [...document.querySelectorAll('footer button')].map((e) => Math.round(e.getBoundingClientRect().height)))
  r.overflow = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth > document.documentElement.clientWidth }))
  r.calls = await page.evaluate(() => window.__calls)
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
  c('assembled ids: legacy T-0..T-2 unchanged, shorts T-s1/T-s3 in place', JSON.stringify(r.sentences.map((s) => s.id)) === JSON.stringify(['T-0', 'T-s1', 'T-1', 'T-s3', 'T-2']))
  c('keyboard walk shows each sentence in order incl. Go!/I!', JSON.stringify(r.walk.map((x) => x.text)) === JSON.stringify(EXPECTED) && r.walk.every((x, i) => x.label === `문장 ${i + 1} / 5`))
  c('Enter on 이전 returns to I!', r.after_prev.text === 'I!')
  c('다음 focused via Tab with visible focus', r.next_focus.active && r.next_focus.judged.visible)
  c('이전 focused with visible focus', r.prev_focus.active && r.prev_focus.judged.visible)
  c('>=44px footer controls', r.sizes.length >= 2 && r.sizes.every((h) => h >= 44))
  c('no overflow', !r.overflow.doc)
  c('no save/record/recording/synthesis/track calls', !r.calls.saveEchoAttempt && !r.calls.recordEchoSound && !r.calls.recordUntilStop && !r.calls.piperSynthesize && !r.calls.playAudioBuffer && !r.calls.track)
  c('no external requests / page errors', r.external_requests.length === 0 && r.page_errors.length === 0)
}
results.checks = checks
results.pass = checks.every((c) => c.ok)
writeFileSync(resolve(out, 'pc-http-results.json'), JSON.stringify(results, null, 2))
console.log(url, JSON.stringify(checks.filter((c) => !c.ok)), 'pass=', results.pass, 'checks=', checks.length)
for (const [w, r] of Object.entries(results.widths)) console.log(w, JSON.stringify(r.walk), JSON.stringify(r.next_focus), JSON.stringify(r.prev_focus), JSON.stringify(r.calls))
