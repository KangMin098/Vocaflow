// T-0449 PC harness: real /comics/restored/[slug] page HTML (real page.tsx + real async SeriesNav + real PdModernReader,
// statically rendered) with list_pd_comics failing, compiled app CSS, chromium 1280/1440.
// Baseline for visual_regression = same page with the sibling list OK (the existing "같은 시리즈" nav box).
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire('D:/workspace/vocaflow-pd-series-nav/apps/web/package.json')('@playwright/test')
const [S, O] = process.argv.slice(2)
const css = readFileSync(`${S}/app.css`, 'utf8')
const doc = (f) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body>${readFileSync(`${S}/${f}`, 'utf8')}</body></html>`
const browser = await chromium.launch()
const NAV = 'nav[aria-label="같은 시리즈"]'

async function baselineNav(w) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 } })
  await p.setContent(doc('ok.html'), { waitUntil: 'load' })
  const b = await p.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) } }, NAV)
  await p.close()
  return b
}

const out = {}
let ok = true
for (const w of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await p.setContent(doc('err.html'), { waitUntil: 'load' })
  const sel = '[data-testid="pd-series-nav-reload"]'
  let tabs = 0
  let reached = false
  while (!reached && tabs < 200) {
    await p.keyboard.press('Tab'); tabs++
    reached = await p.evaluate((s) => document.activeElement === document.querySelector(s), sel)
  }
  const m = await p.evaluate(({ s, NAV }) => {
    const nav = document.querySelector('[data-testid="pd-series-nav-unavailable"]')
    const a = document.querySelector(s), para = nav.querySelector('p')
    const nr = nav.getBoundingClientRect(), ar = a.getBoundingClientRect()
    const cs = getComputedStyle(a), ns = getComputedStyle(nav), ps = getComputedStyle(para)
    const tok = (prop, v) => { const t = document.createElement('div'); t.style[prop] = v; document.body.appendChild(t); const c = getComputedStyle(t)[prop]; t.remove(); return c }
    const txt = document.body.innerText
    return {
      render: { navVisible: nr.width > 0 && nr.height > 0, text: para.innerText, readerPresent: !!document.querySelector('img, [data-pd-reader], main, article') && txt.length > 0, isNavLandmark: nav.matches(NAV) },
      states: { roleStatus: para.getAttribute('role') === 'status', prevNextShown: txt.includes('이전 호') || txt.includes('다음 호'), privateErrorShown: txt.includes('PRIVATE_') },
      accessibility: { linkHeight: ar.height, linkWidth: ar.width, min44: ar.height >= 44 && ar.width >= 44, focusVisible: a.matches(':focus-visible'), focusedBoxShadow: cs.boxShadow, ringVisible: a.matches(':focus-visible') && cs.boxShadow !== 'none', linkName: a.innerText.trim(), isNativeAnchor: a.tagName === 'A' },
      layout_pc: { pageOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, navOverflowX: nav.scrollWidth - nav.clientWidth, linkInsideNav: ar.left >= nr.left - 0.5 && ar.right <= nr.right + 0.5 && ar.top >= nr.top - 0.5 && ar.bottom <= nr.bottom + 0.5 },
      readability_hierarchy: { fontPx: parseFloat(ps.fontSize), notClipped: para.scrollWidth <= para.clientWidth + 1 && para.scrollHeight <= para.clientHeight + 1, wordBreak: ps.wordBreak, color: ps.color, tokenT2: tok('color', 'var(--t2)') },
      design_system: { navBorder: ns.borderTopColor, tokenBd: tok('borderTopColor', 'var(--bd)'), navBg: ns.backgroundColor, tokenBg: tok('backgroundColor', 'var(--bg)'), navRadius: ns.borderTopLeftRadius, tokenRlg: tok('borderTopLeftRadius', 'var(--r-lg)'), linkRadius: cs.borderTopLeftRadius, tokenRsm: tok('borderTopLeftRadius', 'var(--r-sm)') },
      navBox: { x: Math.round(nr.x), y: Math.round(nr.y), w: Math.round(nr.width), h: Math.round(nr.height) },
    }
  }, { s: sel, NAV })
  m.journey_interaction = { tabReachedReload: reached, tabPresses: tabs, href: await p.evaluate((s) => document.querySelector(s).getAttribute('href'), sel) }
  m.pageErrors = errors
  await p.locator('[data-testid="pd-series-nav-unavailable"]').scrollIntoViewIfNeeded()
  await p.screenshot({ path: `${O}/pc-${w}-series-nav-unavailable.png`, fullPage: false })
  await p.locator('[data-testid="pd-series-nav-unavailable"]').screenshot({ path: `${O}/pc-${w}-series-nav-focus.png` })
  await p.close()
  const base = await baselineNav(w)
  const checks = {
    render: m.render.navVisible && m.render.readerPresent && m.render.isNavLandmark && m.render.text.includes('같은 시리즈의 다른 호를 불러오지 못했어요'),
    journey_interaction: m.journey_interaction.tabReachedReload && m.journey_interaction.href === '/comics/restored/iss-2',
    states: m.states.roleStatus && !m.states.prevNextShown && !m.states.privateErrorShown,
    accessibility: m.accessibility.min44 && m.accessibility.focusVisible && m.accessibility.ringVisible && m.accessibility.isNativeAnchor && m.accessibility.linkName.length > 0,
    layout_pc: m.layout_pc.pageOverflowX === 0 && m.layout_pc.navOverflowX <= 0 && m.layout_pc.linkInsideNav,
    readability_hierarchy: m.readability_hierarchy.notClipped && m.readability_hierarchy.wordBreak === 'keep-all' && m.readability_hierarchy.fontPx >= 12 && m.readability_hierarchy.color === m.readability_hierarchy.tokenT2,
    design_system: m.design_system.navBorder === m.design_system.tokenBd && m.design_system.navBg === m.design_system.tokenBg && m.design_system.navRadius === m.design_system.tokenRlg && m.design_system.linkRadius === m.design_system.tokenRsm,
    visual_regression: m.navBox.x === base.x && m.navBox.y === base.y && m.navBox.w === base.w,
    page_errors: errors.length === 0,
  }
  const pass = Object.values(checks).every(Boolean)
  ok &&= pass
  out[w] = { checks, measured: m, baseline_series_nav_ok: base, pass }
}
await browser.close()
writeFileSync(`${O}/pc-measurements.json`, JSON.stringify({
  state: '/comics/restored/iss-2 with list_pd_comics failing (panels + info OK)',
  css: 'globals.css compiled with tailwind.config.ts (temp copy, absolute design-tokens paths)',
  render_source: 'real page.tsx + real async SeriesNav (resolved by the test resolver) + real PdModernReader via renderToStaticMarkup; pd-comic queries doubled',
  scope_note: 'static SSR HTML in chromium (no hydration); live server/Auth NOT_RUN',
  n_a: {
    navigation_progress: 'n/a — single static status line inside the series nav box; no multi-step flow or progress indicator in this state.',
    design_acceptance: 'n/a — reuses the existing series-nav box and token styling (design_system measures it); the contract defines no design sign-off item.',
  },
  results: out,
  pass: ok,
}, null, 2))
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.checks])), null, 1))
process.exit(ok ? 0 : 1)
