// output/claude-team/library-resume-read/harness/shoot.mjs
// T-0408 PC 증거 — 실제 서버 페이지가 그린 resumeUnavailable 상태 HTML(render.harness.test.tsx) + 실제 앱 CSS(globals.css → tailwind.config.ts 컴파일)를
// chromium 1280/1440 에서 열고 잰다: 키보드로 「다시 확인」 도달 · 보이는 focus ring · ≥44px · role=status · 등록 CTA 없음 · 가로 overflow 0.
// 사용: node shoot.mjs <page.html> <app.css> <outDir>
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const [htmlPath, cssPath, outDir] = process.argv.slice(2)
const require = createRequire(resolve('D:/workspace/vocaflow-library-resume/apps/web/package.json'))
const { chromium } = require('@playwright/test')

const body = readFileSync(htmlPath, 'utf8')
const css = readFileSync(cssPath, 'utf8')
const doc = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body class="bg-[var(--bg)] text-[var(--t1)]">${body}</body></html>`

const browser = await chromium.launch()
const results = []
let ok = true
for (const width of [1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  await page.setContent(doc, { waitUntil: 'load' })
  let reached = false
  let tabs = 0
  for (; tabs < 40; tabs++) {
    await page.keyboard.press('Tab')
    const txt = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '')
    if (txt.includes('다시 확인')) { reached = true; break }
  }
  const m = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('다시 확인'))
    const r = btn?.getBoundingClientRect()
    const cs = btn ? getComputedStyle(btn) : null
    const status = document.querySelector('[role="status"][data-testid="resume-unavailable"]')
    return {
      focused: document.activeElement === btn,
      height: r?.height ?? 0,
      width: r?.width ?? 0,
      boxShadow: cs?.boxShadow ?? '',
      outlineStyle: cs?.outlineStyle ?? '',
      roleStatus: !!status,
      statusContainsButton: !!(status && btn && status.contains(btn)),
      enrollCta: document.body.innerText.includes('내 학습에 추가'),
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  const ring = m.boxShadow !== 'none' && m.boxShadow !== '' // focus-visible:ring-2 → box-shadow
  const pass = reached && m.focused && ring && m.height >= 44 && m.roleStatus && !m.enrollCta && m.overflowX === 0
  if (!pass) ok = false
  const shot = `${outDir}/pc-${width}-resume-unavailable-focus.png`
  await page.screenshot({ path: shot, fullPage: true })
  results.push({ width, tabsToReach: tabs + 1, reached, ring, ...m, pass, screenshot: shot })
  await page.close()
}
await browser.close()
writeFileSync(`${outDir}/pc-measurements.json`, JSON.stringify({ task: 'T-0408', state: 'resumeUnavailable', note: 'BookContentReader stubbed to footerSlot (same as composed page test); CSS = globals.css compiled with tailwind.config.ts', results, pass: ok }, null, 2))
console.log(JSON.stringify(results, null, 2))
process.exit(ok ? 0 : 1)
