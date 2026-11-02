// T-0417 PC harness: real hub page HTML (owned count read failed → ownedTotal=null) + compiled app CSS, chromium 1280/1440.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire('D:/workspace/vocaflow-game-pool/apps/web/package.json')('@playwright/test')
const [S, O] = process.argv.slice(2)
const css = readFileSync(`${S}/app.css`, 'utf8')
const START = { pairflip: 'button[aria-label="게임 시작"]', wordblitz: 'a[href="/play/wordblitz"]' }
const browser = await chromium.launch()
const out = {}; let ok = true
for (const hub of ['pairflip', 'wordblitz']) for (const w of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await p.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body>${readFileSync(`${S}/${hub}.html`, 'utf8')}</body></html>`, { waitUntil: 'load' })
  const sel = START[hub]
  const before = await p.evaluate((s) => { const cs = getComputedStyle(document.querySelector(s)); return { boxShadow: cs.boxShadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}` } }, sel)
  let tabs = 0, reached = false
  while (!reached && tabs < 60) { await p.keyboard.press('Tab'); tabs++; reached = await p.evaluate((s) => document.activeElement === document.querySelector(s), sel) }
  const m = await p.evaluate(({ s, before }) => {
    const b = document.querySelector(s), r = b.getBoundingClientRect(), cs = getComputedStyle(b)
    const outline = `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`
    const outlineVisible = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0
    const shadowChanged = cs.boxShadow !== before.boxShadow && cs.boxShadow !== 'none'
    const panel = document.querySelector('[data-game-pool]'), pr = panel.getBoundingClientRect()
    const head = panel.querySelector('header span'), hr = head.getBoundingClientRect(), hs = getComputedStyle(head)
    return {
      start: { width: r.width, height: r.height, min44: r.width >= 44 && r.height >= 44, focusVisible: b.matches(':focus-visible'),
        focusedOutline: outline, focusedBoxShadow: cs.boxShadow, unfocused: before, ringVisible: b.matches(':focus-visible') && (outlineVisible || shadowChanged) },
      header: { text: head.innerText, visible: hr.width > 0 && hr.height > 0 && hs.visibility !== 'hidden' && hs.display !== 'none' && parseFloat(hs.opacity) > 0,
        notClipped: head.scrollWidth <= head.clientWidth + 1 && hr.left >= pr.left - 0.5 && hr.right <= pr.right + 0.5 && hr.top >= pr.top - 0.5 && hr.bottom <= pr.bottom + 0.5,
        unknownCopy: head.innerText.includes('내 단어 중 10개') },
      falseZero: document.body.innerText.includes('내 단어 0개 중'),
      panelOverflowX: panel.scrollWidth - panel.clientWidth,
      pageOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  }, { s: sel, before })
  const pass = reached && m.start.min44 && m.start.ringVisible && m.header.visible && m.header.notClipped && m.header.unknownCopy && !m.falseZero && m.panelOverflowX <= 0 && m.pageOverflowX === 0 && errors.length === 0
  ok &&= pass
  out[`${hub}-${w}`] = { startSelector: sel, tabReachedStart: reached, tabPresses: tabs, ...m, pageErrors: errors, pass }
  await p.locator('[data-game-pool]').screenshot({ path: `${O}/pc-${w}-${hub}-pool-unknown.png` })
  await p.screenshot({ path: `${O}/pc-${w}-${hub}-start-focus.png`, fullPage: true })
  await p.close()
}
await browser.close()
writeFileSync(`${O}/pc-measurements.json`, JSON.stringify({
  state: 'owned count read failed (error) — ownedTotal=null', css: 'globals.css compiled with tailwind.config.ts (temp copy, absolute design-tokens paths)',
  scope_note: 'static server-rendered HTML (no hydration) in chromium; live server/Auth NOT_RUN',
  results: out, pass: ok }, null, 2))
console.log(JSON.stringify(out, null, 1)); process.exit(ok ? 0 : 1)
