// T-0473 PC harness — real /arcade page HTML (renderToStaticMarkup of the real page.tsx incl. CourseBoard, sections,
// Today's Experiment; Supabase doubled: total head count errors) with the compiled app CSS, chromium 1280/1440.
// Files: err-fixed.html (count error, fixed) · err-base.html (count error, bba2733c) · ok-fixed.html (300 words).
// Usage: node pc-shot-harness.mjs <scratchDir> <outDir>
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire('D:/workspace/vocaflow-arcade-vocab-stats/apps/web/package.json')('@playwright/test')
const [S, O] = process.argv.slice(2)
const css = readFileSync(`${S}/app.css`, 'utf8')
const doc = (f) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body>${readFileSync(`${S}/${f}`, 'utf8')}</body></html>`
const browser = await chromium.launch()

async function claims(file, w) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 } })
  await p.setContent(doc(file), { waitUntil: 'load' })
  const t = await p.evaluate(() => document.body.innerText)
  await p.close()
  return { wordCountClaim: /단어가? \d+개/.test(t), tasteBadge: /(^|\n)맛보기(\n|$)/.test(t), loginCta: t.includes('로그인하고 단어 모으러 가기') }
}

const out = {}
let ok = true
for (const w of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await p.setContent(doc('err-fixed.html'), { waitUntil: 'load' })
  const sel = '[data-testid="arcade-vocab-stats-reload"]'
  let tabs = 0, reached = false
  while (!reached && tabs < 200) { await p.keyboard.press('Tab'); tabs++; reached = await p.evaluate((s) => document.activeElement === document.querySelector(s), sel) }
  const m = await p.evaluate((s) => {
    const note = document.querySelector('[data-testid="arcade-vocab-stats-unavailable"]'), a = document.querySelector(s), para = note.querySelector('p')
    const nr = note.getBoundingClientRect(), ar = a.getBoundingClientRect(), cs = getComputedStyle(a), ns = getComputedStyle(note), ps = getComputedStyle(para)
    const tok = (prop, v) => { const t = document.createElement('div'); t.style[prop] = v; note.appendChild(t); const c = getComputedStyle(t)[prop]; t.remove(); return c }
    const txt = document.body.innerText
    return {
      render: { noteVisible: nr.width > 0 && nr.height > 0, text: para.innerText, dailyPresent: !!document.querySelector('#bay-today .arc-daily-card') /* innerText follows CSS text-transform, so check the element */, dailyMeta: document.querySelector('.arc-daily-meta')?.textContent ?? null },
      states: { roleStatus: note.getAttribute('role') === 'status', courseBoardAbsent: !txt.includes('0개예요'), privateErrorShown: txt.includes('PRIVATE_') },
      accessibility: { linkHeight: ar.height, linkWidth: ar.width, min44: ar.height >= 44 && ar.width >= 44, focusVisible: a.matches(':focus-visible'), outline: `${cs.outlineStyle} ${cs.outlineWidth}`, ringVisible: a.matches(':focus-visible') && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, isNativeAnchor: a.tagName === 'A' },
      layout_pc: { pageOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, noteOverflowX: note.scrollWidth - note.clientWidth, linkInsideNote: ar.left >= nr.left - 0.5 && ar.right <= nr.right + 0.5 },
      readability_hierarchy: { fontPx: parseFloat(ps.fontSize), wordBreak: ps.wordBreak, notClipped: para.scrollWidth <= para.clientWidth + 1 && para.scrollHeight <= para.clientHeight + 1, color: ps.color, tokenT2: tok('color', 'var(--t2)') },
      design_system: { border: ns.borderTopColor, tokenBd: tok('borderTopColor', 'var(--bd)'), bg: ns.backgroundColor, tokenBg: tok('backgroundColor', 'var(--bg)'), linkRadius: cs.borderTopLeftRadius, tokenRsm: tok('borderTopLeftRadius', 'var(--r-sm)') },
      noteBox: { x: Math.round(nr.x), w: Math.round(nr.width) },
    }
  }, sel)
  m.journey_interaction = { tabReachedReload: reached, tabPresses: tabs, href: await p.evaluate((s) => document.querySelector(s).getAttribute('href'), sel) }
  m.pageErrors = errors
  await p.locator('[data-testid="arcade-vocab-stats-unavailable"]').scrollIntoViewIfNeeded()
  await p.screenshot({ path: `${O}/pc-${w}-arcade-stats-unavailable.png`, fullPage: false })
  await p.locator('[data-testid="arcade-vocab-stats-unavailable"]').screenshot({ path: `${O}/pc-${w}-arcade-stats-note-focus.png` })
  await p.close()
  const fixedClaims = await claims('err-fixed.html', w)
  const baseClaims = await claims('err-base.html', w)
  const okClaims = await claims('ok-fixed.html', w)
  const checks = {
    render: m.render.noteVisible && m.render.dailyPresent && m.render.text.includes('내 단어 수를 지금 불러오지 못했어요'),
    journey_interaction: m.journey_interaction.tabReachedReload && m.journey_interaction.href === '/arcade',
    states: m.states.roleStatus && m.states.courseBoardAbsent && !m.states.privateErrorShown && !fixedClaims.wordCountClaim && !fixedClaims.tasteBadge && !fixedClaims.loginCta && baseClaims.wordCountClaim && okClaims.wordCountClaim,
    accessibility: m.accessibility.min44 && m.accessibility.focusVisible && m.accessibility.ringVisible && m.accessibility.isNativeAnchor,
    layout_pc: m.layout_pc.pageOverflowX === 0 && m.layout_pc.noteOverflowX <= 0 && m.layout_pc.linkInsideNote,
    readability_hierarchy: m.readability_hierarchy.notClipped && m.readability_hierarchy.wordBreak === 'keep-all' && m.readability_hierarchy.fontPx >= 13 && m.readability_hierarchy.color === m.readability_hierarchy.tokenT2,
    design_system: m.design_system.border === m.design_system.tokenBd && m.design_system.bg === m.design_system.tokenBg && m.design_system.linkRadius === m.design_system.tokenRsm,
    page_errors: errors.length === 0,
  }
  const pass = Object.values(checks).every(Boolean)
  ok &&= pass
  out[w] = { checks, measured: m, claims: { fixed_count_error: fixedClaims, base_count_error: baseClaims, fixed_ok_300: okClaims }, pass }
}
await browser.close()
writeFileSync(`${O}/pc-measurements.json`, JSON.stringify({
  state: '/arcade with vocabularies total head-count error (count null + error)',
  css: 'globals.css compiled with tailwind.config.ts (temp copy, absolute design-tokens paths)',
  render_source: 'real arcade/page.tsx via renderToStaticMarkup (CourseBoard/sections/daily real); Supabase server client doubled; next/image null',
  scope_note: 'static SSR HTML in chromium (no hydration); live server/Auth NOT_RUN. Identity-error path is mostly masked by middleware (lead note); count-error/throw paths proven by unit tests.',
  visual_regression: 'n/a as geometry — by design the CourseBoard is replaced by the note in the failure state (option A); claims compared base vs fixed instead (claims.*)',
  n_a: {
    navigation_progress: 'n/a — single static status note; no multi-step flow.',
    design_acceptance: 'n/a — failure-state note in token styling; option A approved by Lead as honest omission, not a redesign.',
  },
  results: out,
  pass: ok,
}, null, 2))
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.checks]))))
process.exit(ok ? 0 : 1)
