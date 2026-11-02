// T-0417 PC harness: real hub page HTML (count read failed) + compiled app CSS, chromium 1280/1440.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire('D:/workspace/vocaflow-game-pool/apps/web/package.json')('@playwright/test')
const [S, O] = process.argv.slice(2)
const css = readFileSync(`${S}/app.css`, 'utf8')
const browser = await chromium.launch()
const out = {}; let ok = true
for (const hub of ['pairflip', 'wordblitz']) for (const w of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 } })
  await p.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body>${readFileSync(`${S}/${hub}.html`, 'utf8')}</body></html>`)
  const m = await p.evaluate(() => {
    const el = document.querySelector('[data-game-pool]'), r = el.getBoundingClientRect()
    const head = el.querySelector('header span').innerText
    return { panelVisible: r.width > 0 && r.height > 0, headerText: head, falseZero: document.body.innerText.includes('내 단어 0개 중'),
      unknownCopy: head.includes('내 단어 중 10개'), panelOverflowX: el.scrollWidth - el.clientWidth,
      pageOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth }
  })
  const pass = m.panelVisible && !m.falseZero && m.unknownCopy && m.panelOverflowX <= 0 && m.pageOverflowX === 0
  ok &&= pass; out[`${hub}-${w}`] = { ...m, pass }
  await p.locator('[data-game-pool]').screenshot({ path: `${O}/pc-${w}-${hub}-pool-unknown.png` })
  await p.close()
}
await browser.close()
writeFileSync(`${O}/pc-measurements.json`, JSON.stringify({
  state: 'owned count read failed (error) — ownedTotal=null', css: 'globals.css compiled with tailwind.config.ts (temp copy, absolute design-tokens paths)',
  results: out,
  checks_na: {
    keyboard_focus: 'n/a — this change adds no interactive element; the panel header is static text. Existing controls unchanged.',
    target_44px: 'n/a — no new or altered touch target.',
  },
  pass: ok }, null, 2))
console.log(JSON.stringify(out, null, 1)); process.exit(ok ? 0 : 1)
