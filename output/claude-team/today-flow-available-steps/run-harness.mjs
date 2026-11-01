// output/claude-team/today-flow-available-steps/run-harness.mjs
// T-0339 — 구운 하네스(baseline | current)를 실제 http://127.0.0.1 서버로 띄우고 Chromium 1280/1440 에서
// 「오늘의 흐름」 수 · 문구 · 잠긴 단계 링크 · 실제 Tab 초점(엄격 규칙) · 44px · 가로 넘침을 잰다. page.route 없음 · Auth/DB 없음.
//   node output/claude-team/today-flow-available-steps/run-harness.mjs <baseline|current> [outDir]
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const MODE = process.argv[2] === 'baseline' ? 'baseline' : 'current'
const OUT = path.resolve(process.argv[3] ?? path.join(HERE, 'evidence'))
const DIR = path.join(HERE, 'harness', MODE)
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const { chromium } = req('@playwright/test')

const server = http.createServer((q, s) => {
  const f = path.join(DIR, q.url === '/' || q.url.startsWith('/?') ? 'index.html' : q.url.split('?')[0].replace(/^\//, ''))
  if (!f.startsWith(DIR) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return }
  s.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript' })
  s.end(fs.readFileSync(f))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const ORIGIN = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch()
fs.mkdirSync(OUT, { recursive: true })

const results = {}
for (const width of [1280, 1440]) {
  for (const scen of ['four_done_one_locked', 'all_locked', 'mixed']) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(`${ORIGIN}/?s=${scen}`)
    await page.waitForFunction(() => window.__ready === true)
    await page.waitForSelector('nav[aria-label="Vocaflow 둘러보기"]')
    const view = await page.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="Vocaflow 둘러보기"]')
      const flow = nav.querySelector('[data-today-flow]')
      const steps = [...nav.querySelectorAll('ol a')].map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim(), h: a.getBoundingClientRect().height }))
      const m = window.__model
      return {
        flow: flow?.textContent ?? null, flowTitle: nav.textContent.includes('오늘의 흐름'), steps,
        model: { phase: m.phase, done: m.done, total: m.total, now: m.now },
        lockedLinkPresent: !!document.querySelector('a[href="/locked-practice"],a[href="/locked-listen"]'),
        remainingLabels: steps.filter((s) => s.text.endsWith('남음')).length,
        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
    // 실제 Tab — 흐름 단계 링크마다 초점 · 엄격 규칙 · 44px
    const focus = []
    for (let i = 0; i < 40 && focus.length < view.steps.length; i++) {
      await page.keyboard.press('Tab')
      const f = await page.evaluate(() => {
        const el = document.activeElement
        if (!el?.closest('nav ol')) return null
        const cs = getComputedStyle(el)
        const r = el.getBoundingClientRect()
        const clear = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
        const outlineOk = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !clear(cs.outlineColor)
        const shadowOk = cs.boxShadow !== 'none' && cs.boxShadow.split(/,(?![^(]*\))/).some((sh) => {
          const nums = (sh.replace(/rgba?\([^)]*\)/, '').match(/-?[\d.]+px/g) ?? []).map(parseFloat)
          const col = /rgba?\([^)]*\)/.exec(sh)?.[0]
          return !clear(col) && ((nums[2] ?? 0) > 0 || (nums[3] ?? 0) > 0)
        })
        return { href: el.getAttribute('href'), w: r.width, h: r.height, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, boxShadow: cs.boxShadow, pass: outlineOk || shadowOk }
      })
      if (f) focus.push(f)
    }
    const shot = path.join(OUT, `pc-${MODE}-${scen}-${width}.png`)
    await page.locator('.hub-reference__today').screenshot({ path: shot })
    results[`${scen}@${width}`] = { ...view, focus, focusAllPass: focus.length === view.steps.length && focus.every((f) => f.pass && Math.round(f.h * 100) / 100 >= 44 && Math.round(f.w * 100) / 100 >= 44), screenshot: path.basename(shot), screenshot_sha256: createHash('sha256').update(fs.readFileSync(shot)).digest('hex'), pageErrors: errors }
    await page.close()
  }
}
await browser.close()
server.close()
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'))
const out = { mode: MODE, origin: 'http://127.0.0.1 (real node http server, ephemeral port)', manifest, results }
fs.writeFileSync(path.join(OUT, `run-${MODE}.json`), JSON.stringify(out, null, 2))
for (const [k, v] of Object.entries(results)) console.log(MODE, k, v.flow, v.model.phase, v.model.now.href, 'steps', v.steps.map((s) => s.href).join(','), 'locked', v.lockedLinkPresent, 'focus', v.focusAllPass, 'ovf', v.overflowX, 'err', v.pageErrors.length)
