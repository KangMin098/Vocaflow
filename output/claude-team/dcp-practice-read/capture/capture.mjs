// output/claude-team/dcp-practice-read/capture/capture.mjs
// T-0475 PC capture: real /practice/dcp SSR markup (unavailable) under app-compiled CSS (globals.css + tailwind.config.ts).
// Measures keyboard order (back link → reload → back CTA), 44px targets, visible focus ring, role=alert, no horizontal overflow.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const here = 'D:/workspace/vocaflow-dcp-practice-read/output/claude-team/dcp-practice-read/capture'
const require = createRequire('D:/workspace/vocaflow-dcp-practice-read/apps/web/package.json')
const { chromium } = require('@playwright/test')

const css = readFileSync(`${here}/app.css`, 'utf8')
const markup = readFileSync(`${here}/markup.html`, 'utf8')
writeFileSync(`${here}/page.html`, `<!doctype html><html lang="ko" data-skin="tines" data-theme="light"><head><meta charset="utf-8"><style>${css}</style></head><body>${markup}</body></html>`)

const browser = await chromium.launch()
const results = []
for (const width of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width, height: 800 } })
  await p.goto('file:///' + `${here}/page.html`)
  const stops = []
  for (let i = 0; i < 3; i++) {
    await p.keyboard.press('Tab')
    stops.push(await p.evaluate(() => {
      const a = document.activeElement
      const r = a.getBoundingClientRect()
      return { text: a.textContent.trim(), href: a.getAttribute('href'), h: Math.round(r.height), ring: getComputedStyle(a).boxShadow }
    }))
    if (i === 1) await p.screenshot({ path: `${here}/unavailable-${width}.png`, fullPage: true })
  }
  const page = await p.evaluate(() => ({
    alert: document.querySelector('[role=alert]')?.textContent?.includes('잠긴 게 아니에요') ?? false,
    locked: document.body.textContent.includes('무르익으면'),
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }))
  const reload = stops[1]
  const pass = page.alert && !page.locked && reload.text === '다시 불러오기' && reload.href === '/practice/dcp?from=%2Fpractice' &&
    stops.every((s) => s.h >= 44) && reload.ring !== 'none' && /rgb|color\(/.test(reload.ring) && page.scrollW <= page.clientW
  results.push({ width, stops, ...page, pass })
  await p.close()
}
await browser.close()
const ok = results.every((r) => r.pass)
writeFileSync(`${here}/capture.json`, JSON.stringify({ task: 'T-0475', results, pass: ok }, null, 2) + '\n')
console.log(JSON.stringify(results.map((r) => ({ width: r.width, pass: r.pass, stops: r.stops.map((s) => s.text + ':' + s.h) }))))
process.exit(ok ? 0 : 1)
