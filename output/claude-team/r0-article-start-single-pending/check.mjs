// output/claude-team/r0-article-start-single-pending/check.mjs — PC 1280/1440 normal+featured: focus ring · 44px · pending Enter · navigation counts (HTTP 127.0.0.1, external requests aborted)
import http from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
const dir = process.argv[2]
const html = readFileSync(dir + 'harness.html')
const srv = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) }).listen(4329, '127.0.0.1')
const url = 'http://127.0.0.1:4329/'
const b = await chromium.launch()
const res = []
let external = 0
for (const featured of [false, true]) for (const w of [1280, 1440]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } })
  await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
  await p.goto(url + `?featured=${featured}&w=${w}`)
  await p.waitForFunction(() => window.__ready)
  await p.evaluate((f) => window.__mount({ article: { id: 'A', source_url: 'https://example.org/a' }, featured: f }), featured)
  await p.keyboard.press('Tab')
  const focus = await p.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return { tag: e.tagName, href: e.getAttribute('href'), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow, w: r.width, h: r.height } })
  const ow = parseFloat(focus.outline.split(' ')[1])
  const outlineOk = focus.outline.split(' ')[0] !== 'none' && ow > 0 && !/rgba\(0, 0, 0, 0\)|transparent/.test(focus.outline)
  const shadowOk = /rgb[^)]*\)\s+0px 0px 0px [1-9]/.test(focus.shadow) || /\d+px \d+px [1-9]/.test(focus.shadow)
  const name = `${featured ? 'featured' : 'normal'}-${w}`
  await p.screenshot({ path: dir + name + '-focus.png' })
  for (let i = 0; i < 3; i++) await p.keyboard.press('Enter')
  await p.waitForTimeout(50)
  const pending = await p.evaluate(() => ({ calls: window.__calls.length, pushes: window.__pushes.length, native: window.__native.length, ariaDisabled: document.querySelector('article > a').getAttribute('aria-disabled'), focusedStill: document.activeElement === document.querySelector('article > a') }))
  await p.screenshot({ path: dir + name + '-pending.png' })
  await p.evaluate(() => window.__calls[0].resolve({ ok: true, textId: 'T1' }))
  await p.waitForTimeout(50)
  const settled = await p.evaluate(() => ({ calls: window.__calls.length, pushes: [...window.__pushes], ariaDisabled: document.querySelector('article > a').getAttribute('aria-disabled') }))
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  const orig = await p.evaluate(() => { const r = document.querySelector('a[aria-label="원문 보기"]').getBoundingClientRect(); return { w: r.width, h: r.height } })
  res.push({ url, featured, width: w, focus, focusVisible: focus.tag === 'A' && focus.href === '/library/scripts/A' && (outlineOk || shadowOk), cardSize: [focus.w, focus.h], originalLink44: orig.w >= 44 && orig.h >= 44, pending, settled, overflow, screenshots: [name + '-focus.png', name + '-pending.png'] })
  await p.close()
}
await b.close(); srv.close()
const ok = external === 0 && res.every((r) => r.focusVisible && r.originalLink44 && r.pending.calls === 1 && r.pending.pushes === 0 && r.pending.native === 0 && r.pending.ariaDisabled === 'true' && r.settled.pushes.length === 1 && r.settled.ariaDisabled === null && !r.overflow)
writeFileSync(dir + 'result.json', JSON.stringify({ ok, external, res }, null, 2))
console.log(JSON.stringify({ ok, external, res: res.map((r) => [r.featured, r.width, r.focusVisible, r.focus.shadow.slice(0, 60), r.cardSize, r.pending, r.settled.pushes]) }))
