// output/claude-team/dashboard-reviewed-words/run-harness.mjs
// T-0348 — 구운 ActivityTrace 하네스를 실제 http://127.0.0.1 서버로 띄우고 Chromium 1280/1440 에서
// 보이는 「단어」 칸 · 낭독 설명(aria-label) · 막대 · 리뷰 수 · 가로 넘침을 잰다. page.route 없음 · Auth/DB 없음.
//   node output/claude-team/dashboard-reviewed-words/run-harness.mjs <baseline|current>
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const MODE = process.argv[2] === 'baseline' ? 'baseline' : 'current'
const OUT = path.join(HERE, 'evidence')
const DIR = path.join(HERE, 'harness', MODE)
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const { chromium } = req('@playwright/test')

const server = http.createServer((q, s) => {
  const f = path.join(DIR, q.url.startsWith('/app.js') ? 'app.js' : 'index.html')
  s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' })
  s.end(fs.readFileSync(f))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const ORIGIN = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch()
fs.mkdirSync(OUT, { recursive: true })
const results = {}
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(ORIGIN)
  await page.waitForFunction(() => window.__ready === true)
  await page.waitForSelector('section[aria-label="학습 흐름 — 지난 28일"]')
  const v = await page.evaluate(() => {
    const sec = document.querySelector('section[aria-label="학습 흐름 — 지난 28일"]')
    const stats = Object.fromEntries([...sec.querySelectorAll('dl > div, dl div')].filter((d) => d.querySelector('dt')).map((d) => [d.querySelector('dt').textContent.trim(), d.querySelector('dd').textContent.trim()]))
    const r = sec.getBoundingClientRect()
    return {
      stats,
      aria: sec.querySelector('[role="img"]').getAttribute('aria-label'),
      bars: sec.querySelectorAll('svg rect[rx="1.5"]').length,
      barTitles: [...sec.querySelectorAll('svg rect title')].map((t) => t.textContent),
      fixture: { distinctExpected: window.__fixture.distinctExpected, uniqueWords28: window.__fixture.uniqueWords28 ?? null, dailyWordSum: window.__fixture.days28.reduce((s, d) => s + d.words, 0), reviews: window.__fixture.days28.reduce((s, d) => s + d.reviews, 0) },
      card: { w: r.width, h: r.height },
      overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth || sec.scrollWidth > sec.clientWidth,
    }
  })
  const shot = path.join(OUT, `pc-${MODE}-${width}.png`)
  await page.locator('section[aria-label="학습 흐름 — 지난 28일"]').screenshot({ path: shot })
  results[width] = { ...v, screenshot: path.basename(shot), screenshot_sha256: createHash('sha256').update(fs.readFileSync(shot)).digest('hex'), pageErrors: errors }
  await page.close()
}
await browser.close()
server.close()
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'))
const out = { mode: MODE, origin: 'http://127.0.0.1 (real node http server, ephemeral port)', manifest, results }
fs.writeFileSync(path.join(OUT, `run-${MODE}.json`), JSON.stringify(out, null, 2))
for (const [w, r] of Object.entries(results)) console.log(MODE, w, JSON.stringify(r.stats), '|', r.aria, '| bars', r.bars, 'fixture', JSON.stringify(r.fixture), 'ovf', r.overflowX, 'err', r.pageErrors.length)
