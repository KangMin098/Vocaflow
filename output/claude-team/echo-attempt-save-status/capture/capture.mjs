// output/claude-team/echo-attempt-save-status/capture/capture.mjs
// T-0438 R2 PC capture: real ScoreCard + AttemptSaveNotice (unconfirmed) under app-compiled CSS.
// Checks: neutral role=status notice visible, no "저장되지 않았어요" and no resend button, score still shown,
// first Tab goes straight to 다음 (notice not a focus stop, practice not blocked), 다음 44px, no horizontal overflow.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const here = 'D:/workspace/vocaflow-echo-save/output/claude-team/echo-attempt-save-status/capture'
const require = createRequire('D:/workspace/vocaflow-echo-save/apps/web/package.json')
const { chromium } = require('@playwright/test')

const css = readFileSync(`${here}/app.css`, 'utf8')
const markup = readFileSync(`${here}/markup.html`, 'utf8')
writeFileSync(`${here}/page.html`, `<!doctype html><html lang="ko" data-skin="tines" data-theme="light"><head><meta charset="utf-8"><style>${css}</style></head><body class="bg-[var(--bg)]"><main data-learner-pc-color="tines">${markup}</main></body></html>`)

const browser = await chromium.launch()
const results = []
for (const width of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width, height: 800 } })
  await p.goto('file:///' + `${here}/page.html`)
  const page = await p.evaluate(() => {
    const n = document.querySelector('[data-testid=echo-save-unconfirmed]')
    const r = n?.getBoundingClientRect()
    return {
      role: n?.getAttribute('role'), text: n?.textContent ?? '', visible: !!r && r.height > 0 && r.width > 0,
      buttonsInNotice: n ? n.querySelectorAll('button').length : -1,
      scoreShown: document.body.textContent.includes('73'),
      scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth,
    }
  })
  await p.keyboard.press('Tab')
  const first = await p.evaluate(() => { const a = document.activeElement; return { id: a?.id ?? null, h: Math.round(a.getBoundingClientRect().height) } })
  await p.screenshot({ path: `${here}/scored-${width}.png`, fullPage: true })
  const pass = page.role === 'status' && page.visible && page.text.includes('저장됐는지 확인하지 못했어요') && !page.text.includes('저장되지 않았어요') &&
    page.buttonsInNotice === 0 && page.scoreShown && first.id === 'next' && first.h >= 44 && page.scrollW <= page.clientW
  results.push({ width, ...page, firstTab: first, pass })
  await p.close()
}
await browser.close()
const ok = results.every((r) => r.pass)
writeFileSync(`${here}/capture.json`, JSON.stringify({ task: 'T-0438', round: 'R2', results, pass: ok }, null, 2) + '\n')
console.log(JSON.stringify(results.map((r) => ({ width: r.width, pass: r.pass, first: r.firstTab }))))
process.exit(ok ? 0 : 1)
