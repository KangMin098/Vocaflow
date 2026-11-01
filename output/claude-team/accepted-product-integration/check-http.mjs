// output/claude-team/accepted-product-integration/check-http.mjs
// node check-http.mjs — dist/ 하네스를 127.0.0.1 HTTP 로 띄워 세 컴포넌트를 PC 1280 · 1440 에서 잰다. 바깥 네트워크는 막는다.
// 격리 컴포넌트 스모크다. 실제 인증 제품 E2E · 사용성 검증이 아니다.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { dirname, extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../../..')
const req = createRequire(resolve(root, 'apps/web/package.json'))
const { chromium } = req('@playwright/test')
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root }).toString().trim()

const FILES = { '/index.html': 'index.html', '/dist/app.js': 'dist/app.js', '/dist/app.css': 'dist/app.css', '/dist/tw.css': 'dist/tw.css' }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' }
const bundle = Object.fromEntries(Object.entries(FILES).map(([u, f]) => [u, createHash('sha256').update(readFileSync(resolve(here, f))).digest('hex')]))
const server = createServer((rq, rs) => {
  const p = (rq.url ?? '/').split('?')[0]
  const f = FILES[p === '/' ? '/index.html' : p]
  if (!f) { rs.writeHead(404).end(); return }
  rs.writeHead(200, { 'content-type': TYPES[extname(f)] }).end(readFileSync(resolve(here, f)))
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const origin = `http://127.0.0.1:${server.address().port}`

// 보이는 초점: outline(투명 아님 · 폭>0) 또는 투명 아닌 box-shadow 층의 blur 또는 spread > 0
const focusOf = () => {
  const el = document.activeElement
  const s = getComputedStyle(el)
  const clear = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
  const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 && !clear(s.outlineColor)
  const layers = s.boxShadow === 'none' ? [] : s.boxShadow.split(/,(?![^(]*\))/).map((l) => l.trim())
  const shadow = layers.some((l) => {
    const color = (l.match(/rgba?\([^)]*\)/) ?? [''])[0]
    const n = l.replace(/rgba?\([^)]*\)/, '').replace('inset', '').trim().split(/\s+/).map(parseFloat)
    return !clear(color) && ((n[2] ?? 0) > 0 || (n[3] ?? 0) > 0)
  })
  return { tag: el.tagName, label: el.getAttribute('aria-label'), testid: el.getAttribute('data-testid'), text: (el.textContent ?? '').trim().slice(0, 30), outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`, boxShadow: s.boxShadow, visible: outline || shadow }
}
const overflowOf = () => document.documentElement.scrollWidth - document.documentElement.clientWidth

const SPECS = {
  dcp: {
    ready: 'text=들어갈 위치를 고르세요',
    isTarget: (f) => f.label === '1번째 위치에 삽입',
    async act(p) {
      await p.getByRole('button', { name: '3번째 위치에 삽입' }).click()
      const pv = p.locator('[data-testid="dcp-insert-preview"]')
      const parts = await pv.locator('[data-part]').evaluateAll((els) => els.map((e) => e.getAttribute('data-part')))
      return { parts, ok: (await pv.count()) === 1 && JSON.stringify(parts) === '["before","inserted","after"]' }
    },
  },
  pairflip: {
    ready: '[data-testid="pf-recall-pair"]',
    isTarget: (f) => f.testid === 'pf-recall-draft',
    async act(p) {
      const row = p.locator('[data-testid="pf-recall-pair"]').nth(0)
      await row.locator('[data-testid="pf-recall-draft"]').fill('아끼다')
      await row.getByRole('button').click()
      const text = await row.locator('[data-testid="pf-recall-compare"]').innerText()
      const mine = await row.locator('[data-testid="pf-recall-mine"]').textContent()
      return { mine, text: text.slice(0, 120), ok: text.includes('내가 적은 뜻') && text.includes('등록된 뜻') && mine === '아끼다' && text.includes('소중히 여기다') }
    },
  },
  claim: {
    ready: 'ol[aria-label="최근 기록"]',
    isTarget: (f) => f.tag === 'SELECT' || f.tag === 'BUTTON' || f.tag === 'A',
    async act(p) {
      const items = await p.$$eval('ol[aria-label="최근 기록"] li', (ls) => ls.map((l) => l.textContent))
      return { items, ok: items.length === 3 && items[0].startsWith('찾음') && items[1].startsWith('놓침') && items[2].startsWith('판정 없음') }
    },
  },
}

const results = { candidate_sha: sha, observed_at: new Date().toISOString(), origin, scope: 'isolated component smoke over real 127.0.0.1 HTTP; Auth/grade/record/supabase/router doubled; NOT real Auth/DB E2E or usability', bundle_sha256: bundle, widths: {} }
const browser = await chromium.launch()
for (const width of [1280, 1440]) {
  const w = (results.widths[width] = {})
  for (const [name, spec] of Object.entries(SPECS)) {
    const url = `${origin}/index.html?c=${name}`
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const external = []
    const errors = []
    await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external.push(r.request().url()), r.abort())))
    page.on('pageerror', (e) => errors.push(String(e)))
    const r = { url }
    try {
      await page.goto(url)
      await page.waitForSelector(spec.ready, { timeout: 10000 })
      let f = null
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press('Tab')
        f = await page.evaluate(focusOf)
        if (spec.isTarget(f)) break
      }
      r.focus = f
      r.focus_ok = spec.isTarget(f) && f.visible
      r.action = await spec.act(page)
      r.overflow_px = await page.evaluate(overflowOf)
      await page.screenshot({ path: resolve(here, `${name}-${width}.png`), fullPage: true })
    } catch (e) {
      r.error = String(e?.stack ?? e).slice(0, 600)
    }
    r.page_errors = errors
    r.external_requests = external
    r.pass = !r.error && r.focus_ok && r.action?.ok && r.overflow_px <= 0 && errors.length === 0 && external.length === 0
    w[name] = r
    await page.close()
  }
}
await browser.close()
server.close()
const all = Object.values(results.widths).flatMap((w) => Object.values(w))
results.counts = Object.fromEntries(Object.entries(results.widths).map(([k, w]) => [k, { pass: Object.values(w).filter((r) => r.pass).length, total: Object.values(w).length, page_errors: Object.values(w).reduce((a, r) => a + r.page_errors.length, 0), external_requests: Object.values(w).reduce((a, r) => a + r.external_requests.length, 0) }]))
results.pass = all.every((r) => r.pass)
writeFileSync(resolve(here, 'smoke-results.json'), JSON.stringify(results, null, 2))
console.log(JSON.stringify(results.counts), 'pass=', results.pass)
for (const [k, w] of Object.entries(results.widths)) for (const [n, r] of Object.entries(w)) if (!r.pass) console.log('FAIL', k, n, JSON.stringify(r).slice(0, 900))
process.exit(results.pass ? 0 : 1)
