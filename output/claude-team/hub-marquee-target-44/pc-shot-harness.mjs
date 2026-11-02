// T-0466 PC harness — measures the hub title-marquee book links on the real TitleMarquee HTML
// (renderToStaticMarkup of the real component; analytics doubled) with the compiled app CSS
// (globals.css + tailwind.config.ts), chromium 1280/1440. Variants: base (bba2733c) and, if present, fixed.
// The marquee keyframe is frozen (animation paused) so measurements do not move.
// Usage: node pc-shot-harness.mjs <scratchDir> <outDir> <variant...>
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire('D:/workspace/vocaflow-hub-marquee-44/apps/web/package.json')('@playwright/test')
const [S, O, ...variants] = process.argv.slice(2)
const browser = await chromium.launch()
const LINK = '.hub-mq ul:not([aria-hidden]) a[href^="/library/books/"]'

async function measure(variant, w, shot) {
  const css = readFileSync(`${S}/app-${variant}.css`, 'utf8')
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style><style>.hub-mq{animation-play-state:paused!important}</style></head><body><main style="max-width:1100px;margin:40px auto;padding:0 24px">${readFileSync(`${S}/${variant}.html`, 'utf8')}</main></body></html>`
  const p = await browser.newPage({ viewport: { width: w, height: 600 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await p.setContent(html, { waitUntil: 'load' })
  let tabs = 0, reached = false
  while (!reached && tabs < 20) { await p.keyboard.press('Tab'); tabs++; reached = await p.evaluate((s) => document.activeElement === document.querySelector(s), LINK) }
  const m = await p.evaluate((s) => {
    const links = [...document.querySelectorAll(s)]
    const a = links[0], r = a.getBoundingClientRect(), cs = getComputedStyle(a)
    const track = document.querySelector('.hub-mq'), tr = track.getBoundingClientRect()
    const btn = document.querySelector('button[aria-pressed]')
    return {
      linkCount: links.length,
      heights: links.map((l) => Math.round(l.getBoundingClientRect().height * 100) / 100),
      minHeight: Math.min(...links.map((l) => l.getBoundingClientRect().height)),
      firstWidth: Math.round(r.width * 100) / 100,
      fontSize: cs.fontSize,
      focusVisible: a.matches(':focus-visible'),
      outline: `${cs.outlineStyle} ${cs.outlineWidth}`,
      ringVisible: a.matches(':focus-visible') && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0,
      trackHeight: Math.round(tr.height * 100) / 100,
      pauseButtonHeight: btn ? Math.round(btn.getBoundingClientRect().height) : null,
      pageOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  }, LINK)
  if (shot) await p.screenshot({ path: `${O}/pc-${w}-marquee-${variant}-focus.png`, clip: { x: 0, y: 0, width: w, height: 200 } })
  await p.close()
  return { ...m, tabReached: reached, tabPresses: tabs, pageErrors: errors }
}

const out = {}
for (const w of [1280, 1440]) {
  out[w] = {}
  for (const v of variants) if (existsSync(`${S}/${v}.html`)) out[w][v] = await measure(v, w, true)
}
await browser.close()
const result = { selector: LINK, css: 'globals.css compiled with tailwind.config.ts (per variant)', note: 'marquee animation paused for measurement; static SSR HTML, no hydration', results: out }
if (variants.includes('fixed')) {
  let ok = true
  for (const w of Object.keys(out)) {
    const b = out[w].base, f = out[w].fixed
    const checks = {
      base_below_44: b.minHeight < 44,
      fixed_all_at_least_44: f.minHeight >= 44,
      tab_reaches: f.tabReached,
      focus_ring_visible: f.ringVisible,
      overflow_0: f.pageOverflowX === 0,
      font_unchanged: f.fontSize === b.fontSize,
      track_height_delta_px: f.trackHeight - b.trackHeight,
      page_errors_0: f.pageErrors.length === 0,
    }
    out[w].checks = checks
    ok &&= Object.entries(checks).every(([k, v]) => (k === 'track_height_delta_px' ? true : Boolean(v)))
  }
  result.pass = ok
}
writeFileSync(`${O}/pc-measurements.json`, JSON.stringify(result, null, 2))
for (const w of Object.keys(out)) for (const v of variants) if (out[w][v]) console.log(w, v, 'minHeight', out[w][v].minHeight, 'track', out[w][v].trackHeight, 'font', out[w][v].fontSize, 'tab', out[w][v].tabReached, 'ring', out[w][v].ringVisible)
if (result.pass !== undefined) { console.log(JSON.stringify(Object.fromEntries(Object.keys(out).map((w) => [w, out[w].checks])))); process.exit(result.pass ? 0 : 1) }
