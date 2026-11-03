// output/claude-team/input-mode-tabs-state/capture/capture.mjs
// T-0492 PC check: real InputModeTabs (bundled React, live state) under app-compiled CSS.
// Click and keyboard Enter move aria-pressed; group label present; focus ring visible; buttons >=44px; no horizontal overflow; label text unchanged.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const here = 'D:/workspace/vocaflow-input-mode-tabs/output/claude-team/input-mode-tabs-state/capture'
const require = createRequire('D:/workspace/vocaflow-input-mode-tabs/apps/web/package.json')
const { chromium } = require('@playwright/test')

const css = readFileSync(`${here}/app.css`, 'utf8')
const js = readFileSync(`${here}/bundle.js`, 'utf8')
writeFileSync(`${here}/page.html`, `<!doctype html><html lang="ko" data-skin="tines" data-theme="light"><head><meta charset="utf-8"><style>${css}</style></head><body class="bg-bg2"><div id="root"></div><script>${js}</script></body></html>`)

const pressed = (p) => p.$$eval('[role=group][aria-label="입력 방식"] button', (bs) => bs.map((b) => b.getAttribute('aria-pressed')))
const browser = await chromium.launch()
const results = []
for (const width of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width, height: 800 } })
  await p.goto('file:///' + `${here}/page.html`)
  await p.waitForSelector('[role=group][aria-label="입력 방식"]')
  const initial = await pressed(p)
  await p.click('button:has-text("파일")')
  const afterClick = await pressed(p)
  await p.keyboard.press('Tab')
  const focused = await p.evaluate(() => document.activeElement?.textContent ?? '')
  await p.keyboard.press('Enter')
  const afterEnter = await pressed(p)
  const m = await p.evaluate(() => {
    const a = document.activeElement
    const bs = [...document.querySelectorAll('[role=group] button')]
    return {
      ring: getComputedStyle(a).boxShadow, outline: getComputedStyle(a).outlineStyle + ' ' + getComputedStyle(a).outlineWidth,
      heights: bs.map((b) => Math.round(b.getBoundingClientRect().height)),
      labels: bs.map((b) => b.textContent),
      scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth,
    }
  })
  await p.waitForTimeout(800) // let the existing transition-all settle before the image
  await p.screenshot({ path: `${here}/input-mode-${width}.png`, fullPage: true })
  const ringVisible = (m.ring !== 'none' && /rgb|color\(/.test(m.ring)) || !/^none/.test(m.outline)
  const pass = JSON.stringify(initial) === '["true","false","false"]' && JSON.stringify(afterClick) === '["false","true","false"]' &&
    focused.startsWith('URL') && JSON.stringify(afterEnter) === '["false","false","true"]' && ringVisible &&
    m.heights.every((h) => h >= 44) && m.scrollW <= m.clientW &&
    JSON.stringify(m.labels) === JSON.stringify(['텍스트직접 입력 또는 붙여넣기', '파일PDF · DOCX · TXT', 'URL웹 페이지 가져오기'])
  results.push({ width, initial, afterClick, tabFocus: focused, afterEnter, ...m, ringVisible, pass })
  await p.close()
}
await browser.close()
const ok = results.every((r) => r.pass)
writeFileSync(`${here}/capture.json`, JSON.stringify({ task: 'T-0492', results, pass: ok }, null, 2) + '\n')
console.log(JSON.stringify(results.map((r) => ({ width: r.width, pass: r.pass, ring: r.ringVisible, outline: r.outline, h: r.heights, enter: r.afterEnter }))))
process.exit(ok ? 0 : 1)
