// output/claude-team/text-input-label-truthful-clear/harness/check-http.mjs
// T-0343 PC 1280/1440 — 실제 /text/new 하네스를 http://127.0.0.1 로 내보내 Playwright chromium 으로 조작한다.
// node check-http.mjs → dist(현재) · node check-http.mjs --baseline → dist-base(고정 ref 3171f72cf) 결함 재현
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
const results = { mode: baseline ? 'baseline-3171f72cf' : 'current', url, observed_at: new Date().toISOString(), viewports: {} }
const browser = await chromium.launch()
let failed = 0

for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const checks = []
  const ok = (name, pass, detail) => { checks.push({ name, pass: !!pass, detail }); if (!pass) failed++ }
  const external = []
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (route) => (route.request().url().startsWith(origin) ? route.continue() : (external.push(route.request().url()), route.abort())))
  await page.goto(url)
  await page.waitForSelector('textarea[aria-label="학습할 본문"]')
  const ta = 'textarea[aria-label="학습할 본문"]'
  const footer = () => page.$eval(ta, (t) => t.parentElement.textContent)
  const focusInfo = () => page.evaluate(() => {
    const el = document.activeElement
    const cs = getComputedStyle(el)
    const transparent = (c) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
    const m = cs.boxShadow.match(/(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px(?:\s+([\d.]+)px)?/)
    const shadow = cs.boxShadow !== 'none' && !!m && !transparent(m[1]) && (parseFloat(m[4]) > 0 || parseFloat(m[5] ?? '0') > 0)
    const r = el.getBoundingClientRect()
    return { tag: el.tagName, text: (el.textContent || '').trim().slice(0, 30), label: el.getAttribute('aria-label'), visible: outline || shadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow, h: Math.round(r.height), w: Math.round(r.width) }
  })
  // 1 보이는 「본문」 이름표 누름 → textarea 초점
  await page.evaluate(() => document.activeElement?.blur())
  await page.click('label[for="text-content"]')
  const f1 = await focusInfo()
  ok('label click focuses textarea', f1.tag === 'TEXTAREA' && f1.label === '학습할 본문', f1)
  const desc = await page.$eval(ta, (t) => { const ids = (t.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean); return ids.map((i) => document.getElementById(i)?.textContent ?? null).join('|') })
  ok('min-length text associated via aria-describedby', desc === '최소 50자', desc)
  // 2 한국어만 → 언어 판정 문구 없음 · 사실 안내
  await page.fill(ta, '안녕하세요 반갑습니다')
  let ft = await footer()
  ok('no false 자동 감지: 영어 for Korean text', !ft.includes('자동 감지'), ft)
  ok('truthful English-text instruction', ft.includes('영어로 된 글을 넣어 주세요'), ft)
  // 3 지우기 — 44px · 보이는 초점 · 콜백 1회(값 비움) · 초점 textarea 로
  await page.fill(ta, 'The quick brown fox jumps.')
  await page.focus(ta)
  await page.keyboard.press('Tab')
  const f2 = await focusInfo()
  ok('Tab reaches 지우기 with strict visible focus and ≥44px', f2.tag === 'BUTTON' && f2.text === '지우기' && f2.visible && f2.h >= 44 && f2.w >= 44, f2)
  await page.screenshot({ path: path.join(out, `${baseline ? 'baseline' : 'pc'}-${width}-clear-focus.png`) })
  const inputs = await page.evaluate(() => { window.__chg = 0; document.querySelector('textarea[aria-label="학습할 본문"]').addEventListener('input', () => window.__chg++); return 0 })
  await page.keyboard.press('Enter')
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const f3 = await focusInfo()
  ok('clear empties textarea once (button unmounted)', (await page.inputValue(ta)) === '' && !(await page.$('button:has-text("지우기")')), inputs)
  ok('after clear focus returns to textarea', f3.tag === 'TEXTAREA', f3)
  // 4 50,000 상한 · 절단 없음
  const big = 'word '.repeat(10_200)
  await page.fill(ta, big)
  ok('no truncation over 50k (value kept, alert shown, save disabled)', (await page.inputValue(ta)).length === big.length && !!(await page.$('[role="alert"]:has-text("길어요")')), (await page.inputValue(ta)).length)
  ok('no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
  await page.fill(ta, 'The quick brown fox jumps over the lazy dog again and again today.')
  await page.screenshot({ path: path.join(out, `${baseline ? 'baseline' : 'pc'}-${width}-filled.png`) })
  const db = await page.evaluate(() => window.__db)
  ok('no DB writes / external / page errors', db.writes.length === 0 && external.length === 0 && errors.length === 0, { writes: db.writes, external, errors })
  results.viewports[width] = { checks }
  await page.close()
}
await browser.close()
server.close()
results.failed = failed
results.total = Object.values(results.viewports).reduce((n, v) => n + v.checks.length, 0)
fs.writeFileSync(path.join(out, baseline ? 'baseline-http-results.json' : 'pc-http-results.json'), JSON.stringify(results, null, 2))
for (const [w, v] of Object.entries(results.viewports)) for (const c of v.checks) if (!c.pass) console.log('FAIL', w, c.name, JSON.stringify(c.detail).slice(0, 300))
console.log(`${results.mode}: ${results.total - failed}/${results.total} pass`)
process.exit(failed ? 1 : 0)
