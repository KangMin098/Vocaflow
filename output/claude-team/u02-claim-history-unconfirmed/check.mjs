// output/claude-team/u02-claim-history-unconfirmed/check.mjs — PC 1280/1440 harness check (static HTTP, all non-local requests blocked)
import http from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
const dir = process.argv[2]
const srv = http.createServer((q, s) => { try { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(readFileSync(dir + q.url.split('?')[0])) } catch { s.writeHead(404); s.end() } }).listen(4327, '127.0.0.1')
const b = await chromium.launch()
const res = []
let blocked = 0
for (const page of ['mixed.html', 'replacement.html']) for (const w of [1280, 1440]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } })
  await p.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1:4327/') ? r.continue() : (blocked++, r.abort())))
  const url = `http://127.0.0.1:4327/${page}`
  await p.goto(url)
  const items = await p.$$eval('ol[aria-label="최근 기록"] li', (ls) => ls.map((l) => ({ text: l.textContent, hit: l.getAttribute('data-hit'), grade: l.getAttribute('data-grade'), border: getComputedStyle(l).borderStyle, overflow: l.scrollWidth > l.clientWidth })))
  const docOverflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  await p.keyboard.press('Tab')
  const focus = await p.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return { tag: e.tagName, text: e.textContent.trim().slice(0, 30), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow } })
  const ow = parseFloat(focus.outline.split(' ')[1]); const visible = (focus.outline.split(' ')[0] !== 'none' && ow > 0 && !/rgba\(0, 0, 0, 0\)|transparent/.test(focus.outline)) || /\d+px \d+px [1-9]/.test(focus.shadow) || /0px 0px 0px [1-9]/.test(focus.shadow)
  const shot = `${page.replace('.html', '')}-${w}.png`
  await p.screenshot({ path: dir + shot, fullPage: true })
  res.push({ url, width: w, items, docOverflow, focus, focusVisible: visible && focus.tag === 'SELECT', shot })
  await p.close()
}
await b.close(); srv.close()
writeFileSync(dir + 'result.json', JSON.stringify({ blocked, res }, null, 2))
console.log(JSON.stringify({ blocked, res }, null, 1))
