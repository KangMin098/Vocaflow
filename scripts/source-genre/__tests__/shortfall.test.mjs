// scripts/source-genre/__tests__/shortfall.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { baselineRatios, bundleConfusion, BUNDLES, bundleOf, haveByBundle, ledgerBundle, registerBundle, shortByBundle, shortfallMarkdown, slotShortfall } from '../_shortfall.mjs'
import { LEDGER_GENRES } from '../_ledger-map.mjs'

test('묶음 규칙 — 학술/에세이는 register 로 가름', () => {
  assert.equal(bundleOf('chart', 'news'), 'chart')
  assert.equal(bundleOf('practical', null), 'practical')
  assert.equal(bundleOf('narrative', 'story'), 'narrative')
  assert.equal(bundleOf('exposition', 'news'), 'news')
  assert.equal(bundleOf('argument', 'essay'), 'essay')
  assert.equal(bundleOf('exposition', 'essay'), 'essay')
  assert.equal(bundleOf('exposition', 'academic'), 'academic')
  assert.equal(bundleOf('argument', 'academic'), 'academic')
  assert.equal(bundleOf('argument', null), 'essay')
  assert.equal(bundleOf(null, 'news'), null)
})

test('원장 기본 대응은 묶음 하나 또는 null', () => {
  for (const g of LEDGER_GENRES) { const b = ledgerBundle(g); assert.ok(b === null || BUNDLES.includes(b), g) }
  assert.equal(ledgerBundle('other'), null)
})

test('기출 비율은 묶음이 서는 문항만 분모', () => {
  const r = baselineRatios([
    { type_id: 'R-BLANK', mode: 'exposition', register: 'academic' },
    { type_id: 'R-BLANK', mode: 'argument', register: 'essay' },
    { type_id: 'R-BLANK', mode: 'exposition', register: 'essay' },
    { type_id: 'R-BLANK', mode: null, register: null },
  ])
  assert.equal(r['R-BLANK'].judged, 3)
  assert.ok(Math.abs(r['R-BLANK'].ratio.essay - 2 / 3) < 1e-9)
})

test('혼동표: 지금 genre → 판정 묶음', () => {
  const c = bundleConfusion([
    { current: { genre: 'research_report' }, judged: { mode: 'exposition', register: 'news' } },
    { current: { genre: 'research_report' }, judged: { mode: 'exposition', register: 'academic' } },
    { current: { genre: 'expository' }, judged: null },
  ])
  assert.deepEqual(c, { research_report: { news: 1, academic: 1 } })
})

test('보유: 혼동표 비율로 나누고 합 보존 · 줄 없으면 기본 대응 · other 는 unknown', () => {
  const h = haveByBundle({ research_report: 100, narrative: 5, other: 3 }, { research_report: { news: 43, academic: 1 } })
  assert.equal(Math.round(h.news + h.academic), 100)
  assert.ok(h.news > 97)
  assert.equal(h.narrative, 5)
  assert.equal(h.unknown, 3)
  assert.equal(haveByBundle({ expository: 10 }).academic, 10)
})

test('모자람 = 올림(필요 × 비율) − 보유 · 음수 없음 · 미정은 null · 합', () => {
  const rows = slotShortfall({ needed: 100, ratio: { academic: 0.7, essay: 0.3 }, have: { academic: 50, essay: 40 } })
  const by = Object.fromEntries(rows.map((r) => [r.bundle, r]))
  assert.equal(by.academic.need, 70); assert.equal(by.academic.short, 20)
  assert.equal(by.essay.short, 0)
  assert.equal(slotShortfall({ needed: null, ratio: {}, have: {} })[0].short, null)
  assert.equal(shortByBundle([{ rows }]).academic, 20)
})

test('register 다시 붙이기 묶음', () => {
  assert.equal(registerBundle('expository', 'essay'), 'essay')
  assert.equal(registerBundle('research_report', 'news'), 'news')
  assert.equal(registerBundle('biography', 'academic'), 'biography')
  assert.equal(registerBundle('other', 'academic'), 'academic')
})

test('md 조각', () => {
  const md = shortfallMarkdown([{ band: 'top', type: 'blank', needed: 10, rows: slotShortfall({ needed: 10, ratio: { academic: 1 }, have: {} }) }])
  assert.match(md, /\| top \| blank \| 10 \|/)
})
