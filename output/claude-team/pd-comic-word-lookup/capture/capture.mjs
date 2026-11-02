// output/claude-team/pd-comic-word-lookup/capture/capture.mjs
// T-0500 Chromium check of the real PdModernReader (bundle.js) under app-compiled CSS, PC 1280/1440.
// Usage: node capture.mjs <label>   (fixed | base — base bundle built from the unmodified reader)
// Cases per width (lookup answers injected before load via window.__lookup):
//   F  rpc {error}      → failure line + 다시 찾기 (44px, visible focus), no 「사전에 없는」; Enter → refetch once → meaning
//   R  rejection        → failure line
//   N  {data:null}      → 「사전에 없는 단어예요」 unchanged, no failure line
//   M  meaning          → meaning shown
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const label = process.argv[2] ?? 'fixed'
const here = 'D:/workspace/vocaflow-pd-word-lookup/output/claude-team/pd-comic-word-lookup/capture'
const require = createRequire('D:/workspace/vocaflow-pd-word-lookup/apps/web/package.json')
const { chromium } = require('@playwright/test')

const css = readFileSync(`${here}/app.css`, 'utf8')
const js = readFileSync(`${here}/bundle.js`, 'utf8')
writeFileSync(`${here}/page.html`, `<!doctype html><html lang="ko" data-skin="tines" data-theme="light"><head><meta charset="utf-8"><style>${css}</style></head><body class="bg-bg2"><div id="root"></div><script>${js}</script></body></html>`)

const MEANING = { data: [{ resolved_word: 'harbor', meaning_ko: '항구' }], error: null }
const browser = await chromium.launch()
async function open(width, answers) {
  const p = await browser.newPage({ viewport: { width, height: 900 } })
  await p.addInitScript((a) => { window.__lookup = a }, answers)
  await p.goto(`file:///${here}/page.html`)
  await p.click('button.pd-word:has-text("harbor")')
  await p.waitForTimeout(250)
  return p
}
const sheet = (p) => p.evaluate(() => {
  const d = document.querySelector('[role=dialog]')
  return { text: d?.textContent ?? '', failed: !!document.querySelector('[data-testid=pd-word-lookup-failed]'), calls: window.__calls.slice() }
})

const results = []
for (const width of [1280, 1440]) {
  const r = { width }
  // F
  let p = await open(width, [{ data: null, error: { message: 'timeout' } }, MEANING])
  r.F = await sheet(p)
  const btn = await p.$('[data-testid=pd-word-lookup-retry]')
  if (btn) {
    for (let i = 0; i < 8; i++) {
      if (await p.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'pd-word-lookup-retry')) break
      await p.keyboard.press('Tab')
    }
    r.F.retryFocus = await p.evaluate(() => {
      const a = document.activeElement; const cs = getComputedStyle(a)
      return { focused: a.getAttribute('data-testid'), h: Math.round(a.getBoundingClientRect().height), outline: `${cs.outlineStyle} ${cs.outlineWidth}`, focusVisible: a.matches(':focus-visible') }
    })
    await p.screenshot({ path: `${here}/${label}-failed-${width}.png` })
    await p.keyboard.press('Enter')
    await p.waitForTimeout(250)
    r.F.afterRetry = await sheet(p)
  }
  r.F.overflow = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  await p.close()
  // R
  p = await open(width, ['reject']); r.R = await sheet(p); await p.close()
  // N
  p = await open(width, [{ data: null, error: null }]); r.N = await sheet(p); await p.close()
  // M
  p = await open(width, [MEANING]); r.M = await sheet(p); await p.close()

  const NONE = '사전에 없는 단어예요'
  r.pass = r.F.failed && !r.F.text.includes(NONE) && r.F.retryFocus?.h >= 44 && r.F.retryFocus?.focusVisible && !/^none/.test(r.F.retryFocus?.outline ?? 'none') &&
    r.F.afterRetry?.text.includes('항구') && r.F.afterRetry?.calls.length === 2 && !r.F.overflow &&
    r.R.failed && !r.R.text.includes(NONE) &&
    !r.N.failed && r.N.text.includes(NONE) &&
    !r.M.failed && r.M.text.includes('항구')
  results.push(r)
}
await browser.close()
const ok = results.every((r) => r.pass)
writeFileSync(`${here}/capture-${label}.json`, JSON.stringify({ task: 'T-0500', label, results, pass: ok }, null, 2) + '\n')
console.log(JSON.stringify(results.map((r) => ({ w: r.width, pass: r.pass, F: r.F.failed, focus: r.F.retryFocus, retry: r.F.afterRetry?.calls, R: r.R.failed, N: r.N.failed, M: r.M.text.includes('항구') }))))
process.exit(ok ? 0 : 1)
