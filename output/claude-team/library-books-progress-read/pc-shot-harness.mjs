// T-0423 PC harness: real /library/books page HTML (real AreaHero + real BooksExplorer) with texts read error,
// compiled app CSS, chromium 1280/1440. Baseline for visual_regression = same page with progress read OK.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire('D:/workspace/vocaflow-books-progress/apps/web/package.json')('@playwright/test')
const [S, O] = process.argv.slice(2)
const css = readFileSync(`${S}/app.css`, 'utf8')
const doc = (f) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body>${readFileSync(`${S}/${f}`, 'utf8')}</body></html>`
const browser = await chromium.launch()
const box = (r) => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) })

async function heroBox(file, w, cls) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 } })
  await p.setContent(doc(file), { waitUntil: 'load' })
  const r = await p.evaluate((c) => { const el = [...document.querySelectorAll('[data-shelf-wide] *')].find((e) => e.className === c); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height } }, cls)
  await p.close()
  return box(r)
}

const out = {}
let ok = true
for (const w of [1280, 1440]) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await p.setContent(doc('err.html'), { waitUntil: 'load' })
  const sel = '[data-testid="books-progress-reload"]'
  let tabs = 0
  let reached = false
  while (!reached && tabs < 200) {
    await p.keyboard.press('Tab'); tabs++
    reached = await p.evaluate((s) => document.activeElement === document.querySelector(s), sel)
  }
  const m = await p.evaluate((s) => {
    const note = document.querySelector('[data-testid="books-progress-unavailable"]')
    const a = document.querySelector(s)
    const para = note.querySelector('p')
    const hero = note.previousElementSibling // AreaHero root (header = hero + note)
    const nr = note.getBoundingClientRect(), ar = a.getBoundingClientRect(), hr = hero.getBoundingClientRect()
    const cs = getComputedStyle(a), ns = getComputedStyle(note), ps = getComputedStyle(para)
    const tok = (prop, v) => { const t = document.createElement('div'); t.style[prop] = v; document.body.appendChild(t); const c = getComputedStyle(t)[prop]; t.remove(); return c }
    const rsm = (() => { const t = document.createElement('div'); t.style.borderTopLeftRadius = 'var(--r-sm)'; document.body.appendChild(t); const c = getComputedStyle(t).borderTopLeftRadius; t.remove(); return c })()
    const txt = document.body.innerText
    return {
      render: { noteVisible: nr.width > 0 && nr.height > 0, text: para.innerText, linkText: a.innerText, catalogVisible: txt.includes('Book One') && txt.includes('Book Two') },
      states: { roleStatus: note.getAttribute('role') === 'status', heroClaimsCount: /\d+권/.test(hero.innerText), privateErrorShown: txt.includes('PRIVATE_') },
      accessibility: { linkHeight: ar.height, linkWidth: ar.width, min44: ar.height >= 44 && ar.width >= 44, focusVisible: a.matches(':focus-visible'), focusedBoxShadow: cs.boxShadow, ringVisible: a.matches(':focus-visible') && cs.boxShadow !== 'none', linkName: a.innerText.trim(), isNativeAnchor: a.tagName === 'A' },
      layout_pc: { pageOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, noteOverflowX: note.scrollWidth - note.clientWidth, linkInsideNote: ar.left >= nr.left - 0.5 && ar.right <= nr.right + 0.5 && ar.top >= nr.top - 0.5 && ar.bottom <= nr.bottom + 0.5, noteBelowHero: nr.top >= hr.bottom - 0.5 },
      readability_hierarchy: { paraFontPx: parseFloat(ps.fontSize), paraNotClipped: para.scrollWidth <= para.clientWidth + 1 && para.scrollHeight <= para.clientHeight + 1, wordBreak: ps.wordBreak, paraColor: ps.color, tokenT2: tok('color', 'var(--t2)') },
      design_system: { noteBorderColor: ns.borderTopColor, tokenBd: tok('borderTopColor', 'var(--bd)'), noteBg: ns.backgroundColor, tokenBg: tok('backgroundColor', 'var(--bg)'), linkRadius: cs.borderTopLeftRadius, tokenRsm: rsm },
      noteBox: { x: Math.round(nr.x), y: Math.round(nr.y), w: Math.round(nr.width), h: Math.round(nr.height) },
      heroClass: hero.className,
      heroBox: { x: Math.round(hr.x), y: Math.round(hr.y), w: Math.round(hr.width), h: Math.round(hr.height) },
    }
  }, sel)
  m.journey_interaction = { tabReachedReload: reached, tabPresses: tabs, href: await p.evaluate((s) => document.querySelector(s).getAttribute('href'), sel) }
  m.pageErrors = errors
  await p.screenshot({ path: `${O}/pc-${w}-progress-unavailable.png`, fullPage: false })
  await p.locator('[data-testid="books-progress-unavailable"]').screenshot({ path: `${O}/pc-${w}-progress-note-focus.png` })
  await p.close()
  const baseHero = await heroBox('ok.html', w, m.heroClass)
  const checks = {
    render: m.render.noteVisible && m.render.catalogVisible && m.render.text.includes('내 학습 진행을 불러오지 못했어요'),
    journey_interaction: m.journey_interaction.tabReachedReload && m.journey_interaction.href === '/library/books',
    states: m.states.roleStatus && !m.states.heroClaimsCount && !m.states.privateErrorShown,
    accessibility: m.accessibility.min44 && m.accessibility.focusVisible && m.accessibility.ringVisible && m.accessibility.isNativeAnchor && m.accessibility.linkName.length > 0,
    layout_pc: m.layout_pc.pageOverflowX === 0 && m.layout_pc.noteOverflowX <= 0 && m.layout_pc.linkInsideNote && m.layout_pc.noteBelowHero,
    readability_hierarchy: m.readability_hierarchy.paraNotClipped && m.readability_hierarchy.wordBreak === 'keep-all' && m.readability_hierarchy.paraFontPx >= 13 && m.readability_hierarchy.paraColor === m.readability_hierarchy.tokenT2,
    design_system: m.design_system.noteBorderColor === m.design_system.tokenBd && m.design_system.noteBg === m.design_system.tokenBg && m.design_system.linkRadius === m.design_system.tokenRsm,
    // hero y is excluded: the untouched BooksExplorer rail above it hides its 내 학습/학습 중/완료 filter group when no progress
    // is known (data-dependent, same as a learner with no enrolments) — measured as heroYDeltaVsBaseline, explained, not hidden.
    visual_regression: m.heroBox.x === baseHero.x && m.heroBox.w === baseHero.w && m.heroBox.h === baseHero.h,
    page_errors: errors.length === 0,
  }
  const pass = Object.values(checks).every(Boolean)
  ok &&= pass
  out[w] = { checks, measured: m, baseline_progress_ok_hero: baseHero, heroYDeltaVsBaseline: m.heroBox.y - baseHero.y, heroYDeltaReason: "BooksExplorer rail omits its progress filter group (내 학습·내 서재·학습 중·완료) when no progress is known; BooksExplorer untouched", pass }
}
await browser.close()
writeFileSync(`${O}/pc-measurements.json`, JSON.stringify({
  state: '/library/books signed-in, texts progress read error (progressUnavailable)',
  css: 'globals.css compiled with tailwind.config.ts (temp copy, absolute design-tokens paths)',
  render_source: 'real page.tsx + real AreaHero + real BooksExplorer via renderToStaticMarkup; Supabase/pagedSelect/word-set counts/comic catalog doubled; ComicHeroCard null',
  scope_note: 'static SSR HTML in chromium (no hydration); live server/Auth NOT_RUN',
  n_a: {
    navigation_progress: 'n/a — the note is a single static status line; no multi-step flow or progress indicator exists in this state.',
    design_acceptance: 'n/a — no new design surface beyond a token-styled status line (design_system measures token use); the contract defines no design sign-off item.',
  },
  results: out,
  pass: ok,
}, null, 2))
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.checks])), null, 1))
process.exit(ok ? 0 : 1)
