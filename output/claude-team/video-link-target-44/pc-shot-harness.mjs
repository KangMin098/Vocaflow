// T-0459 PC harness — measures the two link hit boxes on the real /video and /video/[id] page HTML
// (renderToStaticMarkup of the real page.tsx with the real video catalog; ComponentVideo/next/image doubled)
// with the compiled app CSS (globals.css + tailwind.config.ts), chromium 1280/1440. Base (bba2733c) vs fixed HTML.
// Usage: node pc-shot-harness.mjs <scratchDir> <outDir>
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire('D:/workspace/vocaflow-video-link-44/apps/web/package.json')('@playwright/test')
const [S, O] = process.argv.slice(2)
const css = readFileSync(`${S}/app.css`, 'utf8')
const doc = (f) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body>${readFileSync(`${S}/${f}`, 'utf8')}</body></html>`
const browser = await chromium.launch()

// breadcrumb = the <a href="/video"> inside the detail page <nav>; card title = first <h3> > a[href^="/video/"] on the index
const TARGETS = {
  breadcrumb: { page: 'detail', sel: 'nav a[href="/video"]' },
  cardTitle: { page: 'index', sel: 'h3 a[href^="/video/"]' },
}

async function measure(variant, which, w, shot) {
  const t = TARGETS[which]
  const p = await browser.newPage({ viewport: { width: w, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await p.setContent(doc(`${t.page}-${variant}.html`), { waitUntil: 'load' })
  let tabs = 0, reached = false
  while (!reached && tabs < 120) { await p.keyboard.press('Tab'); tabs++; reached = await p.evaluate((s) => document.activeElement === document.querySelector(s), t.sel) }
  const m = await p.evaluate((s) => {
    const a = document.querySelector(s), r = a.getBoundingClientRect(), cs = getComputedStyle(a)
    const outlineVisible = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0
    return {
      height: Math.round(r.height * 100) / 100, width: Math.round(r.width * 100) / 100, text: a.innerText.trim(),
      focusVisible: a.matches(':focus-visible'), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, boxShadow: cs.boxShadow,
      ringVisible: a.matches(':focus-visible') && (outlineVisible || cs.boxShadow !== 'none'),
      fontSize: cs.fontSize,
      pageOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  }, t.sel)
  if (shot) {
    await p.screenshot({ path: `${O}/pc-${w}-${which}-${variant}-focus.png`, fullPage: false })
  }
  await p.close()
  return { ...m, tabReached: reached, tabPresses: tabs, pageErrors: errors }
}

const out = {}
let ok = true
for (const w of [1280, 1440]) {
  out[w] = {}
  for (const which of Object.keys(TARGETS)) {
    const base = await measure('base', which, w, false)
    const fixed = await measure('fixed', which, w, true)
    const checks = {
      base_below_44: base.height < 44,
      fixed_at_least_44: fixed.height >= 44 && fixed.width >= 44,
      tab_reaches: fixed.tabReached,
      focus_ring_visible: fixed.ringVisible,
      overflow_0: fixed.pageOverflowX === 0,
      font_unchanged: fixed.fontSize === base.fontSize,
      page_errors_0: fixed.pageErrors.length === 0,
    }
    const pass = Object.values(checks).every(Boolean)
    ok &&= pass
    out[w][which] = { checks, base, fixed, pass }
  }
}
await browser.close()
writeFileSync(`${O}/pc-measurements.json`, JSON.stringify({
  surfaces: { breadcrumb: '/video/[id] nav a[href="/video"] (영상으로 보기)', cardTitle: '/video h3 a[href^="/video/"] (first card title)' },
  css: 'globals.css compiled with tailwind.config.ts (temp copy, absolute design-tokens paths)',
  render_source: 'real page.tsx (base bba2733c vs fixed) + real lib/video/catalog via renderToStaticMarkup; ComponentVideo replaced by a 16:9 box, next/image null',
  scope_note: 'static SSR HTML in chromium, page without the (marketing) layout; live server NOT_RUN',
  results: out,
  pass: ok,
}, null, 2))
for (const w of Object.keys(out)) for (const k of Object.keys(out[w])) console.log(w, k, 'base', out[w][k].base.height, 'fixed', out[w][k].fixed.height, JSON.stringify(out[w][k].checks))
process.exit(ok ? 0 : 1)
