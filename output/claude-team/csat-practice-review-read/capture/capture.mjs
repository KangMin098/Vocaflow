// output/claude-team/csat-practice-review-read/capture/capture.mjs
// T-0485 PC capture: real practice page SSR markup (review read rejected) under app-compiled CSS (globals.css + tailwind.config.ts).
// Measures: first Tab reaches 다시 불러오기 (44px, visible ring, same-URL href), next Tab continues into practice (not blocked), status present, no overflow.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const here = 'D:/workspace/vocaflow-csat-review-read/output/claude-team/csat-practice-review-read/capture'
const require = createRequire('D:/workspace/vocaflow-csat-review-read/apps/web/package.json')
const { chromium } = require('@playwright/test')

const css = readFileSync(`${here}/app.css`, 'utf8')
const markup = readFileSync(`${here}/markup.html`, 'utf8')
writeFileSync(`${here}/page.html`, `<!doctype html><html lang="ko" data-skin="tines" data-theme="light"><head><meta charset="utf-8"><style>${css}</style></head><body>${markup}</body></html>`)

const browser = await chromium.launch()
const results = []
for (const width of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width, height: 800 } })
  await p.goto('file:///' + `${here}/page.html`)
  await p.keyboard.press('Tab')
  const reload = await p.evaluate(() => {
    const a = document.activeElement
    const r = a.getBoundingClientRect()
    return { text: a.textContent.trim(), href: a.getAttribute('href'), h: Math.round(r.height), ring: getComputedStyle(a).boxShadow }
  })
  await p.screenshot({ path: `${here}/review-unavailable-${width}.png`, fullPage: true })
  await p.keyboard.press('Tab')
  const next = await p.evaluate(() => document.activeElement?.id ?? null)
  const page = await p.evaluate(() => ({
    status: document.querySelector('[role=status]')?.textContent?.includes('내 복습 목록을 지금 불러오지 못했어요') ?? false,
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }))
  const pass = page.status && reload.text === '다시 불러오기' && reload.href === '/csat/practice/claim-support?focus=claim' &&
    reload.h >= 44 && reload.ring !== 'none' && /rgb|color\(/.test(reload.ring) && next === 'practice-first' && page.scrollW <= page.clientW
  results.push({ width, reload, tabAfterReload: next, ...page, pass })
  await p.close()
}
await browser.close()
const ok = results.every((r) => r.pass)
writeFileSync(`${here}/capture.json`, JSON.stringify({ task: 'T-0485', note: 'CsatShell/ClaimPractice are stand-ins; notice is real page output', results, pass: ok }, null, 2) + '\n')
console.log(JSON.stringify(results.map((r) => ({ width: r.width, pass: r.pass, h: r.reload.h, next: r.tabAfterReload }))))
process.exit(ok ? 0 : 1)
