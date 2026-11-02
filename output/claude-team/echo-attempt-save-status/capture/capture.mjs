// output/claude-team/echo-attempt-save-status/capture/capture.mjs
// T-0438 PC capture: real ScoreCard + AttemptSaveNotice markup (markup.test.tsx) under app-compiled CSS (app.css from globals.css + tailwind.config.ts).
// Measures keyboard focus on 다시 저장, 44px target, visible ring, Enter/Space activation, Tab onward to 다음 (non-blocking), disabled while retrying.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const here = 'D:/workspace/vocaflow-echo-save/output/claude-team/echo-attempt-save-status/capture'
const require = createRequire('D:/workspace/vocaflow-echo-save/apps/web/package.json')
const { chromium } = require('@playwright/test')

const css = readFileSync(`${here}/app.css`, 'utf8')
const markup = readFileSync(`${here}/markup.html`, 'utf8')
const page = `<!doctype html><html lang="ko" data-skin="tines" data-theme="light"><head><meta charset="utf-8"><style>${css}</style></head>
<body class="bg-[var(--bg)]"><main data-learner-pc-color="tines">${markup}</main>
<script>window.__retry=0;document.querySelector('#scored [data-testid=echo-save-retry]').addEventListener('click',()=>{window.__retry++})</script></body></html>`
writeFileSync(`${here}/page.html`, page)

const browser = await chromium.launch()
const results = []
for (const width of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width, height: 800 } })
  await p.goto('file:///' + `${here}/page.html`)
  await p.focus('body')
  let tabs = 0
  while (tabs < 10) {
    await p.keyboard.press('Tab'); tabs++
    if (await p.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'echo-save-retry')) break
  }
  const m = await p.evaluate(() => {
    const b = document.activeElement
    const r = b.getBoundingClientRect()
    const cs = getComputedStyle(b)
    return { focused: b.getAttribute('data-testid'), text: b.textContent, h: r.height, w: r.width, boxShadow: cs.boxShadow, scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }
  })
  await p.screenshot({ path: `${here}/scored-${width}.png`, fullPage: true })
  await p.keyboard.press('Enter')
  await p.keyboard.press('Space')
  const activations = await p.evaluate(() => window.__retry)
  await p.keyboard.press('Tab')
  const next = await p.evaluate(() => document.activeElement?.id)
  const retrying = await p.evaluate(() => { const b = document.querySelector('#retrying [data-testid=echo-save-retry]'); return { disabled: b.disabled, text: b.textContent } })
  const pass = m.focused === 'echo-save-retry' && m.h >= 44 && /rgb/.test(m.boxShadow) && m.boxShadow !== 'none' && activations === 2 && next === 'next' && retrying.disabled && m.scrollW <= m.clientW
  results.push({ width, tabs, ...m, activations, tabAfterRetry: next, retrying, pass })
  await p.close()
}
await browser.close()
const ok = results.every((r) => r.pass)
writeFileSync(`${here}/capture.json`, JSON.stringify({ task: 'T-0438', results, pass: ok }, null, 2) + '\n')
console.log(JSON.stringify(results))
process.exit(ok ? 0 : 1)
