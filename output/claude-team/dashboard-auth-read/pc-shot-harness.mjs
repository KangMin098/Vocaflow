import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const req = createRequire('D:/workspace/vocaflow-dashboard-auth-read/apps/web/package.json')
const { chromium } = req('@playwright/test')
const S = process.argv[2], O = process.argv[3]
const css = readFileSync(`${S}/app.css`, 'utf8'), body = readFileSync(`${S}/page.html`, 'utf8')
const doc = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`
const browser = await chromium.launch()
const out = {}
let ok = true
for (const w of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 } })
  await p.setContent(doc, { waitUntil: 'load' })
  let reached = false
  for (let i = 0; i < 10 && !reached; i++) { await p.keyboard.press('Tab'); reached = await p.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'manage-read-retry') }
  const m = await p.evaluate(() => {
    const b = document.querySelector('[data-testid="manage-read-retry"]'), r = b.getBoundingClientRect(), cs = getComputedStyle(b)
    return { buttonHeight: r.height, buttonWidth: r.width, focusVisible: b.matches(':focus-visible'), boxShadow: cs.boxShadow,
      roleStatus: !!document.querySelector('[role="status"][data-testid="dashboard-identity-unavailable"]'),
      loginCopy: document.body.innerText.includes('로그인하면 성장 기록을 볼 수 있어요'),
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      text: document.querySelector('[data-testid="dashboard-identity-unavailable"]').innerText }
  })
  const ringVisible = m.focusVisible && m.boxShadow !== 'none'
  const pass = reached && ringVisible && m.buttonHeight >= 44 && m.roleStatus && !m.loginCopy && m.overflowX === 0
  ok &&= pass
  out[w] = { tabReachedRetry: reached, ringVisible, ...m, pass }
  await p.screenshot({ path: `${O}/pc-${w}-identity-unavailable-focus.png`, fullPage: true })
  await p.close()
}
await browser.close()
writeFileSync(`${O}/pc-measurements.json`, JSON.stringify({ state: 'identity_unavailable', css: 'globals.css compiled via tailwind.config.ts (temp copy with absolute design-tokens paths)', viewports: out, pass: ok }, null, 2))
console.log(JSON.stringify(out, null, 1)); process.exit(ok ? 0 : 1)
