// T-0420 PC harness: real /scriptquiz/play?text= page HTML with texts read failed + compiled app CSS, chromium 1280/1440.
// Baseline for visual_regression/design_system = the existing auth-failure notice from the same page (same pattern).
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire('D:/workspace/vocaflow-sq-attrib/apps/web/package.json')('@playwright/test')
const [S, O] = process.argv.slice(2)
const css = readFileSync(`${S}/app.css`, 'utf8')
const doc = (f) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body>${readFileSync(`${S}/${f}`, 'utf8')}</body></html>`
const browser = await chromium.launch()
async function measure(file, w, shot) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await p.setContent(doc(file), { waitUntil: 'load' })
  const sel = 'main[role="alert"] a[href="/scriptquiz"]'
  const unfocused = await p.evaluate((s) => getComputedStyle(document.querySelector(s)).outlineStyle, sel)
  let tabs = 0, reached = false
  while (!reached && tabs < 20) { await p.keyboard.press('Tab'); tabs++; reached = await p.evaluate((s) => document.activeElement === document.querySelector(s), sel) }
  const m = await p.evaluate((s) => {
    const main = document.querySelector('main[role="alert"]'), a = document.querySelector(s), h1 = main.querySelector('h1'), pEl = main.querySelector('p')
    const ar = a.getBoundingClientRect(), cs = getComputedStyle(a), mr = main.getBoundingClientRect()
    const clipped = (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
    const inside = (r) => r.left >= mr.left - 0.5 && r.right <= mr.right + 0.5
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } }
    return {
      render: { alertVisible: mr.width > 0 && mr.height > 0, h1: h1.innerText, p: pEl.innerText, linkText: a.innerText },
      states: { roleAlert: !!main, quizMounted: !!document.querySelector('[data-testid*="scriptquiz"], [data-quiz]'), sampleShown: document.body.innerText.includes('Great Gatsby'), recordedClaim: pEl.innerText.includes('결과를 기록하지 않았어요') },
      accessibility: { linkName: a.innerText.trim(), linkHeight: ar.height, linkWidth: ar.width, min44: ar.height >= 44 && ar.width >= 44, focusVisible: a.matches(':focus-visible'), focusedOutline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, ringVisible: a.matches(':focus-visible') && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, headingLevel: h1.tagName },
      layout_pc: { pageOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, mainBox: box(main), allInside: [h1, pEl, a].every((el) => inside(el.getBoundingClientRect())) },
      readability_hierarchy: { h1FontPx: parseFloat(getComputedStyle(h1).fontSize), pFontPx: parseFloat(getComputedStyle(pEl).fontSize), h1Weight: getComputedStyle(h1).fontWeight, h1Above: h1.getBoundingClientRect().bottom <= pEl.getBoundingClientRect().top + 0.5, pAboveLink: pEl.getBoundingClientRect().bottom <= ar.top + 0.5, noClipH1: !clipped(h1), noClipP: !clipped(pEl), wordBreak: getComputedStyle(main).wordBreak },
      geometry: { main: box(main), h1: box(h1), link: box(a) },
      classes: { main: main.className, h1: h1.className, link: a.className },
    }
  }, sel)
  m.journey_interaction = { tabReachedLink: reached, tabPresses: tabs, href: await p.evaluate((s) => document.querySelector(s).getAttribute('href'), sel), unfocusedOutline: unfocused }
  m.pageErrors = errors
  if (shot) await p.screenshot({ path: shot, fullPage: true })
  await p.close(); return m
}
const out = {}; let ok = true
for (const w of [1280, 1440]) {
  const m = await measure('alert.html', w, `${O}/pc-${w}-texts-read-failed-focus.png`)
  const b = await measure('auth-baseline.html', w, null)
  const checks = {
    render: m.render.alertVisible && m.render.h1 === '퀴즈를 불러오지 못했어요',
    journey_interaction: m.journey_interaction.tabReachedLink && m.journey_interaction.href === '/scriptquiz',
    states: m.states.roleAlert && !m.states.quizMounted && !m.states.sampleShown && m.states.recordedClaim,
    accessibility: m.accessibility.min44 && m.accessibility.ringVisible && m.accessibility.focusVisible && m.accessibility.headingLevel === 'H1' && m.accessibility.linkName.length > 0,
    layout_pc: m.layout_pc.pageOverflowX === 0 && m.layout_pc.allInside,
    readability_hierarchy: m.readability_hierarchy.h1FontPx > m.readability_hierarchy.pFontPx && m.readability_hierarchy.h1Above && m.readability_hierarchy.pAboveLink && m.readability_hierarchy.noClipH1 && m.readability_hierarchy.noClipP && m.readability_hierarchy.wordBreak === 'keep-all',
    design_system: m.classes.main === b.classes.main && m.classes.h1 === b.classes.h1 && m.classes.link === b.classes.link,
    visual_regression: m.geometry.main.x === b.geometry.main.x && m.geometry.main.w === b.geometry.main.w && m.geometry.h1.x === b.geometry.h1.x && m.geometry.link.x === b.geometry.link.x && m.geometry.link.h === b.geometry.link.h,
    page_errors: m.pageErrors.length === 0 && b.pageErrors.length === 0,
  }
  const pass = Object.values(checks).every(Boolean); ok &&= pass
  out[w] = { checks, measured: m, baseline_auth_notice: { geometry: b.geometry, classes: b.classes }, pass }
}
await browser.close()
writeFileSync(`${O}/pc-measurements.json`, JSON.stringify({
  state: '/scriptquiz/play?text=… with texts read error (fetchQuizSession rejects)',
  css: 'globals.css compiled with tailwind.config.ts (temp copy, absolute design-tokens paths)',
  scope_note: 'static server-rendered HTML in chromium (no hydration); live server/Auth NOT_RUN',
  n_a: {
    navigation_progress: 'n/a — single static notice; no multi-step flow or progress indicator exists in this state.',
    design_acceptance: 'n/a — reuses the existing role=alert notice pattern of the same page verbatim (see design_system class equality); no new design to accept.',
  },
  results: out, pass: ok }, null, 2))
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.checks])), null, 1)); process.exit(ok ? 0 : 1)
