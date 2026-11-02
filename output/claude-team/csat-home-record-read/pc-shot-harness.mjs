// T-0456 PC harness — the real RecordScreen (contains the real ContinueCard + the top sync status) bundled with esbuild
// (CSS modules via local-css, the same approach as the repo's chromium mount tests), mounted in chromium with the
// compiled app CSS (globals.css + tailwind.config.ts). useCsatRecord is doubled to a fixed state; analytics/link/navigation doubled.
// States: err = reason server_unavailable + empty device record · ok = signed_out + empty record (existing "처음이라면" baseline).
// Usage: node pc-shot-harness.mjs <scratchDirWithAppCss> <outDir>
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const WEB = 'D:/workspace/vocaflow-csat-home-record-read/apps/web'
const req = createRequire(path.join(WEB, 'package.json'))
const { chromium } = req('@playwright/test')
const esbuild = createRequire(createRequire(req.resolve('vitest')).resolve('vite'))('esbuild')
const [S, O] = process.argv.slice(2)

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'csat-record-'))
const DOUBLES = {
  'hook.ts': `export function useCsatRecord() { return window.__state }`,
  'track.ts': `export function track() {}`,
  'link.ts': `import { createElement } from 'react'\nexport default function Link({ href, children, prefetch, ...rest }) { return createElement('a', { href, ...rest }, children) }`,
  'nav.ts': `export function useRouter() { return { push() {}, replace() {}, refresh() {}, prefetch() {} } }\nexport function usePathname() { return '/csat' }\nexport function useSearchParams() { return new URLSearchParams() }`,
}
for (const [f, src] of Object.entries(DOUBLES)) fs.writeFileSync(path.join(dir, f), src)
fs.writeFileSync(path.join(dir, 'entry.tsx'), `
import { createRoot } from 'react-dom/client'
import { RecordScreen } from '@/components/csat/home/RecordScreen'
const q = new URLSearchParams(location.search)
const NOW = Date.parse('2026-11-02T09:00:00Z')
const EMPTY = { version: 1, seed: 1, onboarded: false, predictions: [], formulas: [], queue: [], completed: [] }
window.__state = { record: EMPTY, synced: false, reason: q.get('reason'), dueBefore: 0, now: NOW }
const exams = [{ exam_id: '2026', label: '2026학년도 수능', items: 28 }]
createRoot(document.getElementById('root')).render(<RecordScreen exams={exams} itemTypes={{}} />)
`)
const hookPlugin = { name: 'hook', setup(b) { b.onResolve({ filter: /\/useCsatRecord$/ }, () => ({ path: path.join(dir, 'hook.ts') })) } }
await esbuild.build({
  entryPoints: [path.join(dir, 'entry.tsx')], bundle: true, outdir: dir, entryNames: 'app', format: 'esm', jsx: 'automatic', logLevel: 'error',
  banner: { js: 'globalThis.process ??= { env: {} };' }, define: { 'process.env.NODE_ENV': '"development"' },
  nodePaths: [path.join(WEB, 'node_modules')], loader: { '.module.css': 'local-css', '.css': 'empty' }, plugins: [hookPlugin],
  alias: { '@/lib/analytics/client': path.join(dir, 'track.ts'), 'next/link': path.join(dir, 'link.ts'), 'next/navigation': path.join(dir, 'nav.ts'), '@': path.join(WEB, 'src') },
})
fs.copyFileSync(path.join(S, 'app.css'), path.join(dir, 'tw.css'))
fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="tw.css"><link rel="stylesheet" href="app.css"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>`)
const server = http.createServer((q, s) => {
  const f = path.join(dir, new URL(q.url ?? '/', 'http://x').pathname.slice(1) || 'index.html')
  if (!f.startsWith(dir) || !fs.existsSync(f)) return void (s.writeHead(404), s.end())
  s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' })
  fs.createReadStream(f).pipe(s)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = `http://127.0.0.1:${server.address().port}/index.html`
const browser = await chromium.launch()

async function open(reason, w) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await p.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  await p.goto(`${base}?reason=${reason}`)
  await p.waitForSelector('[data-testid="continue-card"]', { timeout: 15_000 })
  return { p, errors }
}

const out = {}
let ok = true
for (const w of [1280, 1440]) {
  const { p: bp, errors: berr } = await open('signed_out', w)
  const baseBox = await bp.evaluate(() => { const r = document.querySelector('[data-testid="continue-card"]').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) } })
  const baseState = await bp.evaluate(() => document.querySelector('[data-testid="continue-card"]').getAttribute('data-state'))
  await bp.close()
  const { p, errors } = await open('server_unavailable', w)
  const sel = '[data-testid="continue-record-reload"]'
  let tabs = 0, reached = false
  while (!reached && tabs < 80) { await p.keyboard.press('Tab'); tabs++; reached = await p.evaluate((s) => document.activeElement === document.querySelector(s), sel) }
  const m = await p.evaluate((s) => {
    const cardEl = document.querySelector('[data-testid="continue-card"]'), note = document.querySelector('[data-testid="continue-record-unavailable"]')
    const para = note.querySelector('p'), a = document.querySelector(s), top = document.querySelector('[data-testid="record-sync-status"]')
    const cr = cardEl.getBoundingClientRect(), nr = note.getBoundingClientRect(), ar = a.getBoundingClientRect()
    const cs = getComputedStyle(a), ps = getComputedStyle(para)
    // 토큰은 카드 안에서 해석한다(CSAT 공간은 --t2 · --bd 등을 자기 범위에서 다시 정의한다)
    const tok = (prop, v) => { const t = document.createElement('div'); t.style[prop] = v; note.appendChild(t); const c = getComputedStyle(t)[prop]; t.remove(); return c }
    const txt = document.body.innerText
    return {
      cardState: cardEl.getAttribute('data-state'),
      render: { noteVisible: nr.width > 0 && nr.height > 0, text: para.innerText, topStatus: top ? top.innerText : null },
      states: { roleStatus: note.getAttribute('role') === 'status', topRoleStatus: top?.getAttribute('role') === 'status', // 레일의 고정 메뉴 「처음이라면 3문항으로 시작」은 상태와 무관한 항목이라 카드 안에서만 본다
      firstClaim: cardEl.innerText.includes('처음이라면') || cardEl.innerText.includes('3문항으로 시작'), deviceOnlyClaim: txt.includes('이 기기에만 저장 중') },
      accessibility: { linkHeight: ar.height, linkWidth: ar.width, min44: ar.height >= 44 && ar.width >= 44, focusVisible: a.matches(':focus-visible'), outline: `${cs.outlineStyle} ${cs.outlineWidth}`, ringVisible: a.matches(':focus-visible') && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, isNativeAnchor: a.tagName === 'A', name: a.innerText.trim() },
      layout_pc: { pageOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, noteInsideCard: nr.left >= cr.left - 0.5 && nr.right <= cr.right + 0.5, linkInsideCard: ar.left >= cr.left - 0.5 && ar.right <= cr.right + 0.5 && ar.bottom <= cr.bottom + 0.5 },
      readability_hierarchy: { fontPx: parseFloat(ps.fontSize), wordBreak: ps.wordBreak, notClipped: para.scrollWidth <= para.clientWidth + 1 && para.scrollHeight <= para.clientHeight + 1, color: ps.color, tokenT2: tok('color', 'var(--t2)') },
      design_system: { linkMinHeightFromModule: cs.minHeight, linkBorder: cs.borderTopColor, tokenBd: tok('borderTopColor', 'var(--bd)'), linkBg: cs.backgroundColor, tokenBg: tok('backgroundColor', 'var(--bg)') },
      cardBox: { x: Math.round(cr.x), y: Math.round(cr.y), w: Math.round(cr.width) },
    }
  }, sel)
  m.journey_interaction = { tabReachedReload: reached, tabPresses: tabs, href: await p.evaluate((s) => document.querySelector(s).getAttribute('href'), sel) }
  m.pageErrors = errors.concat(berr)
  await p.screenshot({ path: `${O}/pc-${w}-record-server-unavailable.png`, fullPage: false })
  await p.locator('[data-testid="continue-card"]').screenshot({ path: `${O}/pc-${w}-continue-card-unavailable-focus.png` })
  await p.close()
  const checks = {
    render: m.cardState === 'unavailable' && m.render.noteVisible && m.render.text.includes('저장된 학습 기록을 지금 불러오지 못했어요') && (m.render.topStatus ?? '').includes('불러오지 못했어요'),
    journey_interaction: m.journey_interaction.tabReachedReload && m.journey_interaction.href === '/csat',
    states: m.states.roleStatus && m.states.topRoleStatus && !m.states.firstClaim && !m.states.deviceOnlyClaim && baseState === 'first',
    accessibility: m.accessibility.min44 && m.accessibility.focusVisible && m.accessibility.ringVisible && m.accessibility.isNativeAnchor && m.accessibility.name.length > 0,
    layout_pc: m.layout_pc.pageOverflowX === 0 && m.layout_pc.noteInsideCard && m.layout_pc.linkInsideCard,
    readability_hierarchy: m.readability_hierarchy.notClipped && m.readability_hierarchy.wordBreak === 'keep-all' && m.readability_hierarchy.fontPx >= 13 && m.readability_hierarchy.color === m.readability_hierarchy.tokenT2,
    design_system: m.design_system.linkMinHeightFromModule === '44px' && m.design_system.linkBorder === m.design_system.tokenBd && m.design_system.linkBg === m.design_system.tokenBg,
    visual_regression: m.cardBox.x === baseBox.x && m.cardBox.y === baseBox.y && m.cardBox.w === baseBox.w,
    page_errors: m.pageErrors.length === 0,
  }
  const pass = Object.values(checks).every(Boolean)
  ok &&= pass
  out[w] = { checks, measured: m, baseline_signed_out: { cardState: baseState, cardBox: baseBox }, pass }
}
await browser.close()
server.close()
fs.writeFileSync(`${O}/pc-measurements.json`, JSON.stringify({
  state: 'RecordScreen (contains ContinueCard) with reason=server_unavailable and an empty device record',
  surface_note: 'HomeLanding renders ContinueCard only when its suggestion is "resume" (needs map data); the record screen is the always-on host of ContinueCard and the top sync status, so it is the captured surface.',
  css: 'globals.css compiled with tailwind.config.ts + the components\' CSS modules bundled by esbuild (local-css)',
  scope_note: 'client mount in chromium (real React, no server); useCsatRecord doubled to a fixed state; live server/Auth NOT_RUN',
  n_a: {
    navigation_progress: 'n/a — a single static status card; no multi-step flow or progress indicator in this state.',
    design_acceptance: 'n/a — reuses the card shell and the existing .secondary button style from home.module.css; the contract defines no design sign-off item.',
  },
  results: out,
  pass: ok,
}, null, 2))
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.checks])), null, 1))
process.exit(ok ? 0 : 1)
