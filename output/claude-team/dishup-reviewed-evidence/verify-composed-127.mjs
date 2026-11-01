// output/claude-team/dishup-reviewed-evidence/verify-composed-127.mjs
// T-0323 on main c71852183 (T-0327 bridge) merge aae3547cf: composed DcpPlayer post-grade comparison over a real 127.0.0.1 static server. Doubles only.
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const { chromium } = createRequire(resolve(here, '../../../apps/web/package.json'))('@playwright/test')
const receipts = JSON.parse(readFileSync(resolve(here, 'receipts.json'), 'utf8'))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const server = createServer((q, s) => { const p = new URL(q.url, 'http://x').pathname; const f = resolve(here, 'dist', p === '/' ? 'index.html' : p.slice(1)); try { s.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }); s.end(readFileSync(f)) } catch { s.writeHead(404); s.end() } })
await new Promise(r => server.listen(0, '127.0.0.1', r))
const ORIGIN = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch()
const results = []
let failures = 0
for (const width of [1280, 1440]) for (let i = 0; i < receipts.length; i++) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const foreign = []
  page.on('request', q => { if (!q.url().startsWith(ORIGIN)) foreign.push(q.url()) })
  await page.addInitScript(() => {
    const c = { fetch: 0, xhr: 0, beacon: 0, storage: 0 }; window.__io = c
    const f = window.fetch; window.fetch = (...a) => { c.fetch++; return f(...a) }
    const o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (...a) { c.xhr++; return o.apply(this, a) }
    navigator.sendBeacon = () => { c.beacon++; return true }
    const s = Storage.prototype.setItem; Storage.prototype.setItem = function (...a) { c.storage++; return s.apply(this, a) }
  })
  const r = receipts[i]
  const row = { width, type: r.item.type, item: r.item.id, checks: [] }
  const check = (name, ok, detail) => { row.checks.push({ name, ok, detail }); if (!ok) failures++ }
  await page.goto(`${ORIGIN}/?i=${i}&mode=composed`)
  await page.locator('button', { hasText: r.item.payload.choices[0] }).first().focus(); await page.keyboard.press('Enter')
  const submit = page.getByRole('button', { name: /제출/ }).first(); await submit.focus(); await page.keyboard.press('Enter')
  await page.waitForTimeout(400)
  const list = await page.getByTestId('meaning-evidence-list').getByRole('button').count()
  row.candidates = list
  check('evidence candidates after grade', list > 0, { list })
  const before = await page.getByTestId('meaning-reviewed-evidence').count()
  check('no comparison before pick', before === 0, { before })
  if (list) { const first = page.getByTestId('meaning-evidence-list').getByRole('button').first(); await first.focus(); await page.keyboard.press('Enter') }
  const sections = await page.getByTestId('meaning-reviewed-evidence').count()
  row.sections = sections
  check('comparison section rendered', sections === 1, { sections })
  if (sections) {
    const quotes = r.reviewedEvidence.quotes
    const toggle = page.getByTestId('meaning-reviewed-toggle')
    check('toggle present after pick', await toggle.count() === 1, null)
    if (await toggle.count()) {
      check('collapsed by default', (await toggle.getAttribute('aria-expanded')) === 'false', null)
      await toggle.focus(); await page.keyboard.press('Enter')
      check('support 1 exact', (await page.getByTestId('meaning-reviewed-quote').textContent()) === quotes[0], quotes[0])
      const second = page.getByRole('group', { name: '근거 예시 선택' }).getByRole('button').nth(1)
      await second.focus(); await page.keyboard.press('Space')
      check('support 2 exact', (await page.getByTestId('meaning-reviewed-quote').textContent()) === quotes[1], quotes[1])
      const h = await page.evaluate(() => document.activeElement.getBoundingClientRect().height)
      check('focus >=44', h >= 44, { h })
    }
  }
  const small = await page.evaluate(() => [...document.querySelectorAll('button')].map(b => b.getBoundingClientRect().height).filter(h => h > 0 && h < 44).length)
  check('buttons >=44', small === 0, { small })
  check('no overflow', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), null)
  const io = await page.evaluate(() => ({ ...window.__io, ...window.__calls }))
  check('grade once, extra calls 0', io.grade === 1 && io.cause === 0 && io.fetch === 0 && io.xhr === 0 && io.beacon === 0 && io.storage === 0 && !io.defaultGrade && !io.defaultCause && foreign.length === 0, { ...io, foreign })
  await page.screenshot({ path: resolve(here, `composed-127-rev-aae3547cf-${width}-${r.item.type}.png`), fullPage: true })
  results.push(row); await page.close()
}
await browser.close(); server.close()
writeFileSync(resolve(here, 'composed-127-rev-aae3547cf-results.json'), JSON.stringify({ observed_at: new Date().toISOString(), origin: ORIGIN, failures, results }, null, 2))
console.log(JSON.stringify(results.map(r => ({ w: r.width, t: r.type, sections: r.sections, candidates: r.candidates, fail: r.checks.filter(c => !c.ok).map(c => c.name) }))))
console.log('FAILURES', failures)
process.exit(failures ? 1 : 0)
