// apps/web/src/lib/factory/source-slots/__tests__/view.test.ts
import { describe, expect, it } from 'vitest'

import { SLOT_BANDS, SLOT_TYPES } from '../definition'
import { applyPlans, buildSlotGrid, demandPlanUnset, parseDemand, parsePlanForm, parsePlanView, parseReuseRule, parseSlotSelection, slotKey, summarizeGaps, summarizeUnjudged, defaultOrderCount, orderKindFor, openOrdersBySlot, summarizeOrders, parseOrderForm, readOrderSources, orderDone, orderResultText, neighborReason, plainLedgerHeadline, groupYieldRows, shortByVerdict, sourceGroupOf } from '../view'

describe('buildSlotGrid', () => {
  it('모든 띠 × 유형 칸을 만들고 모르는 행을 센다', () => {
    const g = buildSlotGrid([
      { band: 'hak1', type: 'topic', typed_spans: 5, all_spans: 100, used_spans: 2 },
      { band: 'hak9', type: 'topic', typed_spans: 1, all_spans: 1, used_spans: 0 },
      { band: 'top', type: 'order', typed_spans: 1, all_spans: 1, used_spans: 0 },
    ])
    expect(g.cells.size).toBe(SLOT_BANDS.length * SLOT_TYPES.length)
    expect(g.unknownRows).toBe(2)
    expect(g.cells.get(slotKey('hak1', 'topic'))?.have).toBe(5)
    expect(g.used.get(slotKey('hak1', 'topic'))).toBe(2)
  })
  it('행 없는 any-passage 자리는 그 띠 전체 수로 센다 · below 는 대상 밖', () => {
    const g = buildSlotGrid([{ band: 'hak2', type: 'topic', typed_spans: 3, all_spans: 40, used_spans: null }])
    expect(g.cells.get(slotKey('hak2', 'vocab_choice'))?.have).toBe(40)
    expect(g.cells.get(slotKey('below', 'topic'))?.verdict).toBe('out')
  })
  it('유형 적합 표시가 없으면 유형 미확인', () => {
    const g = buildSlotGrid([])
    expect(g.cells.get(slotKey('hak1', 'blank'))?.typeUnconfirmed).toBe(true)
    expect(g.cells.get(slotKey('hak1', 'grammar_choice'))?.typeUnconfirmed).toBe(false)
  })
})

describe('parseSlotSelection', () => {
  it('둘 다 맞을 때만', () => {
    expect(parseSlotSelection('top', 'blank')).toEqual({ band: 'top', type: 'blank' })
    expect(parseSlotSelection(['hak1'], ['insert'])).toEqual({ band: 'hak1', type: 'insert' })
    expect(parseSlotSelection('top', 'nope')).toBeNull()
    expect(parseSlotSelection(undefined, 'blank')).toBeNull()
  })
})

describe('summarizeGaps', () => {
  it('빠진 줄만 많은 순으로', () => {
    const s = summarizeGaps([
      { label: 'a', expected: 10, loaded: 10, missing: 0 },
      { label: 'b', expected: 10, loaded: 7, missing: 3 },
      { label: 'c', expected: 20, loaded: 12, missing: 8 },
    ])
    expect(s.total).toBe(11)
    expect(s.items.map((i) => i.label)).toEqual(['c', 'b'])
  })
})

describe('demand', () => {
  const src = [
    { id: 'learning_map', name: '학습 지도', books: 2, passagesPerBook: 16, itemsPerBook: 16 },
    { id: 'x', name: 'X', books: null, passagesPerBook: 10, itemsPerBook: 10 },
  ]
  it('모르는 id 는 all', () => {
    expect(parseDemand('x', src)).toBe('x')
    expect(parseDemand('nope', src)).toBe('all')
    expect(parseDemand(undefined, src)).toBe('all')
  })
  it('계획 값이 비면 미정', () => {
    expect(demandPlanUnset(src[0])).toBe(false)
    expect(demandPlanUnset(src[1])).toBe(true)
  })
  it('demand 인자는 지금 격자를 바꾸지 않는다', () => {
    const rows = [{ band: 'hak1', type: 'topic', typed_spans: 5, all_spans: 9, used_spans: 0 }]
    expect(buildSlotGrid(rows, { demand: 'x' }).cells.get(slotKey('hak1', 'topic'))).toEqual(buildSlotGrid(rows).cells.get(slotKey('hak1', 'topic')))
  })
})

describe('수요원 합산 · 계획 폼', () => {
  const base = { bands: ['hak1' as const], genres: null, reuseWithOthers: null, evidence: [] }
  const map = { ...base, id: 'map', name: '지도', kind: 'map' as const, books: null, passagesPerBook: null, itemsPerBook: null, bands: ['hak1' as const, 'hak2' as const, 'top' as const], types: 'all' as const }
  const ser = { ...base, id: 'ser', name: '시리즈', kind: 'series' as const, books: null, passagesPerBook: null, itemsPerBook: null, types: ['topic' as const] }
  const rows = [{ band: 'hak1', type: 'topic', typed_spans: 5, all_spans: 9, used_spans: 0 }]
  it('전체 = 합 · 미정 수요원 id 를 남긴다', () => {
    const g = buildSlotGrid(rows, { sources: [map, ser] })
    const plain = buildSlotGrid(rows)
    expect(g.cells.get(slotKey('hak1', 'topic'))?.needed).toBe(plain.cells.get(slotKey('hak1', 'topic'))?.needed)
    expect(g.unsetSources.get(slotKey('hak1', 'topic'))).toEqual(['ser'])
  })
  it('계획을 얹으면 그 수요원 몫이 더해진다', () => {
    const planned = applyPlans([map, ser], [{ demand_id: 'ser', books: 4, passages_per_book: 10, items_per_book: 20, note: null, updated_at: null }])
    const one = buildSlotGrid(rows, { sources: planned, demand: 'ser' })
    expect(one.cells.get(slotKey('hak1', 'topic'))?.needed).toBe(Math.ceil(40 / (21 / 32)))
    expect(one.planUnset.size).toBe(0)
    expect(one.cells.get(slotKey('hak2', 'topic'))?.needed).toBe(0)
  })
  it('하나 선택 · 계획 없음 → planUnset', () => {
    const g = buildSlotGrid(rows, { sources: [map, ser], demand: 'ser' })
    expect(g.planUnset.has(slotKey('hak1', 'topic'))).toBe(true)
  })
  it('parsePlanForm — 빈 칸 null · 범위 · 모르는 id', () => {
    const f = (o: Record<string, string>) => (k: string) => o[k]
    expect(parsePlanForm(f({ demandId: 'ser', books: '3', passagesPerBook: '', itemsPerBook: '16', note: ' x ' }), ['ser'])).toEqual({ ok: true, value: { demandId: 'ser', books: 3, passagesPerBook: null, itemsPerBook: 16, note: 'x', status: 'proposed', evidence: null } })
    expect(parsePlanForm(f({ demandId: 'ser', books: '0' }), ['ser']).ok).toBe(false)
    expect(parsePlanForm(f({ demandId: 'ser', books: '1.5' }), ['ser']).ok).toBe(false)
    expect(parsePlanForm(f({ demandId: 'map' }), ['ser']).ok).toBe(false)
  })
})

describe('유형 적합 표시', () => {
  const rows = [{ band: 'hak1', type: 'blank', typed_spans: 30, all_spans: 90, used_spans: 0 }]
  it('표시가 있으면 적합 수를 보유로 · 유형 미확인 해제', () => {
    const g = buildSlotGrid(rows, { fits: [{ band: 'hak1', type: 'blank', fit_marked: 12, fit_yes: 7 }] })
    const r = g.cells.get(slotKey('hak1', 'blank'))
    expect(r?.have).toBe(7)
    expect(r?.typeUnconfirmed).toBe(false)
    expect(g.fits.get(slotKey('hak1', 'blank'))).toEqual({ marked: 12, yes: 7 })
  })
  it('표시 0 이면 예전대로', () => {
    const g = buildSlotGrid(rows, { fits: [{ band: 'hak1', type: 'blank', fit_marked: 0, fit_yes: 0 }, { band: 'zz', type: 'blank', fit_marked: 1, fit_yes: 1 }] })
    const r = g.cells.get(slotKey('hak1', 'blank'))
    expect(r?.have).toBe(30)
    expect(r?.typeUnconfirmed).toBe(true)
  })
})

describe('3단계 — 계획 상태 · 미판정 · 겹쳐 쓰기', () => {
  const base = { genres: null, reuseWithOthers: null, evidence: [], books: null, passagesPerBook: null, itemsPerBook: null }
  const a = { ...base, id: 'a', name: 'A', kind: 'series' as const, bands: ['hak1' as const], types: ['topic' as const] }
  const b = { ...base, id: 'b', name: 'B', kind: 'series' as const, bands: ['hak1' as const], types: ['topic' as const] }
  const plan = (id: string, status: string, books: number) => ({ demand_id: id, books, passages_per_book: 10, items_per_book: 10, note: null, updated_at: null, status, evidence: 'e' })
  it('confirmed 보기는 확정 행만 얹는다', () => {
    const plans = [plan('a', 'confirmed', 2), plan('b', 'proposed', 3)]
    const c = applyPlans([a, b], plans, 'confirmed')
    expect(c.find((s) => s.id === 'a')?.books).toBe(2)
    expect(c.find((s) => s.id === 'b')?.books).toBeNull()
    expect(applyPlans([a, b], plans, 'proposed').find((s) => s.id === 'b')?.books).toBe(3)
    expect(parsePlanView('proposed')).toBe('proposed')
    expect(parsePlanView('x')).toBe('confirmed')
  })
  it('확정은 근거 필수', () => {
    const f = (o: Record<string, string>) => (k: string) => o[k]
    expect(parsePlanForm(f({ demandId: 'a', status: 'confirmed' }), ['a']).ok).toBe(false)
    const r = parsePlanForm(f({ demandId: 'a', status: 'confirmed', evidence: '계약서' }), ['a'])
    expect(r.ok && r.value.status).toBe('confirmed')
  })
  it('shared 면 전체 = 최댓값 · one_open_book 이면 합', () => {
    const plans = [plan('a', 'confirmed', 2), plan('b', 'confirmed', 4)]
    const src = applyPlans([a, b], plans, 'confirmed')
    const rows = [{ band: 'hak1', type: 'topic', typed_spans: 0, all_spans: 0, used_spans: 0 }]
    const sum = buildSlotGrid(rows, { sources: src }).cells.get(slotKey('hak1', 'topic'))!.needed
    const max = buildSlotGrid(rows, { sources: src, reuse: 'shared' }).cells.get(slotKey('hak1', 'topic'))!.needed
    expect(max).toBeLessThan(sum)
    expect(max).toBe(Math.ceil(40 / (21 / 32)))
  })
  it('미판정 요약 · 겹쳐 쓰기 규칙 읽기', () => {
    expect(summarizeUnjudged([{ source: 'x', unjudged: 3 }, { source: 'y', unjudged: 0 }, { source: 'z', unjudged: 9 }])).toEqual({ total: 12, items: [{ source: 'z', unjudged: 9 }, { source: 'x', unjudged: 3 }] })
    expect(parseReuseRule({ mode: 'shared' })).toEqual({ mode: 'shared', known: true })
    expect(parseReuseRule(null)).toEqual({ mode: 'one_open_book', known: false })
  })
})

describe('주문', () => {
  const o = (status: string, band = 'top', type = 'implication', t = 10, d = 3) => ({
    id: status + band, kind: 'read', band, type, source: 'x', target_count: t, progress: { done: d }, stop_rule: null, status, note: null, result: null, created_at: null, updated_at: null,
  })
  it('기본 편수 = 모자람 · 종류', () => {
    expect(defaultOrderCount({ needed: 50, have: 20 })).toBe(30)
    expect(defaultOrderCount({ needed: 5, have: 20 })).toBe(0)
    expect(orderKindFor('read')).toBe('read')
    expect(orderKindFor('write')).toBe('write')
    expect(orderKindFor('enough')).toBeNull()
  })
  it('열린 주문 수 · 요약', () => {
    const rows = [o('queued'), o('running'), o('done'), o('stopped'), o('running', 'hak1', 'topic'), o('queued', 'zz')]
    const m = openOrdersBySlot(rows)
    expect(m.get(slotKey('top', 'implication'))).toBe(2)
    expect(m.get(slotKey('hak1', 'topic'))).toBe(1)
    const s = summarizeOrders(rows)
    expect(s.open).toBe(4)
    expect(s.openRemaining).toBe(28)
    expect(s.byStatus.done).toBe(1)
    expect(s.byStatus.stopped).toBe(1)
  })
  it('progress.done · result 한 줄', () => {
    expect(orderDone({ progress: { done: '4' } })).toBe(4)
    expect(orderDone({ progress: {} })).toBe(0)
    expect(orderDone({ progress: null })).toBe(0)
    expect(orderResultText(null)).toBe('—')
    expect(orderResultText({ admitted: 3, rounds: [1] })).toBe('admitted 3 · rounds [1]')
  })
  it('주문 폼 · 원천 후보', () => {
    const f = (x: Record<string, string>) => (k: string) => x[k]
    expect(parseOrderForm(f({ kind: 'read', band: 'top', type: 'blank', targetCount: '5' })).ok).toBe(false)
    expect(parseOrderForm(f({ kind: 'write', band: 'top', type: 'insert', source: 'x', targetCount: '5' }))).toEqual({ ok: true, value: { kind: 'write', band: 'top', type: 'insert', source: null, targetCount: 5, note: null, stopRule: null } })
    expect(parseOrderForm(f({ kind: 'read', band: 'top', type: 'blank', source: 'voa', targetCount: '0' })).ok).toBe(false)
    expect(readOrderSources([{ source: 'a', unjudged: 1 }, { source: 'b', unjudged: 5 }, { source: 'c', unjudged: 0 }]).map((r) => r.source)).toEqual(['b', 'a'])
  })
})

describe('대상 밖 칸', () => {
  it('out 칸에는 계획 미정을 달지 않는다', () => {
    const base = { genres: null, reuseWithOthers: null, evidence: [], books: null, passagesPerBook: null, itemsPerBook: null }
    const ser = { ...base, id: 'ser', name: 'S', kind: 'series' as const, bands: ['hak1' as const, 'below' as const], types: ['topic' as const] }
    const all = buildSlotGrid([], { sources: [ser] })
    expect(all.cells.get(slotKey('below', 'topic'))?.verdict).toBe('out')
    expect(all.unsetSources.has(slotKey('below', 'topic'))).toBe(false)
    expect(all.unsetSources.get(slotKey('hak1', 'topic'))).toEqual(['ser'])
    const one = buildSlotGrid([], { sources: [ser], demand: 'ser' })
    expect(one.planUnset.has(slotKey('below', 'topic'))).toBe(false)
    expect(one.planUnset.has(slotKey('hak1', 'topic'))).toBe(true)
  })
})

describe('16:45 검수', () => {
  it('이웃 품목 까닭 한 줄 · neighborHave', () => {
    // 제목(title)의 이웃 = 주제 · 요지. 자기 보유 25, 이웃 합으로 필요를 넘기면 neighbor.
    const g = buildSlotGrid([
      { band: 'hak1', type: 'title', typed_spans: 25, all_spans: 9000, used_spans: 0 },
      { band: 'hak1', type: 'topic', typed_spans: 100, all_spans: 9000, used_spans: 0 },
      { band: 'hak1', type: 'main_point', typed_spans: 60, all_spans: 9000, used_spans: 0 },
    ])
    const r = g.cells.get(slotKey('hak1', 'title'))!
    expect(r.neighborHave).toBe(160)
    if (r.verdict === 'neighbor') expect(neighborReason(r)).toMatch(/구간 함께 씀 \+160$/)
    expect(neighborReason({ ...r, verdict: 'read' })).toBeNull()
    expect(g.cells.get(slotKey('hak1', 'blank'))!.neighborHave).toBe(0)
  })
  it('적재 빠짐 머리 한 줄', () => {
    // 2026-11-22 DB 실측: 비보관 91,136 = 판정 끝 37,419 + 미판정 53,717 — 원천 탭(admin_source_yield) 합과 같아야 한다.
    const rows = [
      { articles: 91000, judged: 37400, unjudged: 53600 },
      { articles: 136, judged: 19, unjudged: 117 },
    ]
    expect(plainLedgerHeadline(rows)).toEqual({ total: 91136, judged: 37419, unread: 53717 })
    expect(plainLedgerHeadline([])).toBeNull()
  })
})

describe('멈춤 기준', () => {
  const f = (x: Record<string, string>) => (k: string) => x[k]
  const base = { kind: 'read', band: 'top', type: 'blank', source: 'voa', targetCount: '5' }
  it('기본값이면 null · 바꾸면 /100 · 범위 밖 거부', () => {
    const d = parseOrderForm(f({ ...base, stopPct: '60', stopRounds: '2' }))
    expect(d.ok && d.value.stopRule).toBeNull()
    const e = parseOrderForm(f(base))
    expect(e.ok && e.value.stopRule).toBeNull()
    const c = parseOrderForm(f({ ...base, stopPct: '45', stopRounds: '3' }))
    expect(c.ok && c.value.stopRule).toEqual({ min_pass_rate: 0.45, max_fail_rounds: 3 })
    expect(parseOrderForm(f({ ...base, stopPct: '120' })).ok).toBe(false)
    expect(parseOrderForm(f({ ...base, stopRounds: '6' })).ok).toBe(false)
    expect(parseOrderForm(f({ ...base, stopRounds: '1.5' })).ok).toBe(false)
  })
})

describe('17:03 검수', () => {
  it('원천 묶음 · 소계', () => {
    expect(sourceGroupOf('PLOS')).toBe('paper')
    expect(sourceGroupOf('wikinews')).toBe('wikinews')
    expect(sourceGroupOf('voa')).toBe('collected')
    const y = (source: string, unjudged: number) => ({ source, articles: unjudged + 1, judged: 1, in_band: 0, below: 0, not_used: 0, unjudged })
    const g = groupYieldRows([y('voa', 5), y('plos', 10), y('elife', 30), y('wikinews', 7), y('npr', 9)])
    expect(g.map((x) => x.group)).toEqual(['paper', 'wikinews', 'collected'])
    expect(g[0].rows.map((r) => r.source)).toEqual(['elife', 'plos'])
    expect(g[0].subtotal.unjudged).toBe(40)
    expect(g[2].subtotal).toMatchObject({ unjudged: 14, articles: 16, judged: 2 })
    expect(g.reduce((n, x) => n + x.subtotal.unjudged, 0)).toBe(61)
  })
  it('모자람 나눔', () => {
    expect(shortByVerdict([
      { verdict: 'read', needed: 10, have: 4 }, { verdict: 'write', needed: 7, have: 1 },
      { verdict: 'neighbor', needed: 5, have: 2 }, { verdict: 'enough', needed: 3, have: 9 }, { verdict: 'out', needed: 0, have: 0 },
      { verdict: 'read', needed: 3, have: 8 },
    ])).toEqual({ read: 6, write: 6, neighbor: 3 })
  })
})

describe('써서 채움 진행', () => {
  it('끝난 write 주문만 · result.passed → result.done → progress.done', async () => {
    const { writtenBySlot } = await import('../view')
    const o = (p: Record<string, unknown>) => ({ id: 'x', kind: 'write', band: 'hak2', type: 'order_choice', source: null, target_count: 5, status: 'done', stop_rule: null, progress: null, result: null, note: null, created_at: null, updated_at: null, ...p })
    const m = writtenBySlot([
      o({ result: { passed: 4, done: 5 } }), o({ result: { done: 5 } }), o({ progress: { done: 2 } }),
      o({ status: 'running', progress: { done: 9 } }), o({ kind: 'read', result: { done: 7 } }), o({ type: 'nope', result: { done: 1 } }),
    ])
    expect(m.get(slotKey('hak2', 'order_choice'))).toBe(11)
    expect(m.size).toBe(1)
  })
})

describe('원천별 띠 분포 · 읽기 원천 순', () => {
  it('그 띠 in·edge 비율 큰 순 · 띠 모름은 뒤 · 미판정 많다고 앞서지 않음', async () => {
    const { bandMixBySource, rankReadSources, bandShare } = await import('../view')
    const mix = bandMixBySource([
      { source: 'voa', exam_band: 'below', band_fit: 'in', n: 83 }, { source: 'voa', exam_band: 'hak1', band_fit: 'edge', n: 17 },
      { source: 'plos', exam_band: 'top', band_fit: 'in', n: 60 }, { source: 'plos', exam_band: 'top', band_fit: 'out', n: 40 },
      { source: null, exam_band: 'top', band_fit: 'in', n: 5 },
    ])
    expect(mix.get('voa')).toEqual({ sample: 100, fit: { below: 83, hak1: 17 } })
    expect(bandShare(mix.get('plos'), 'top')).toBe(0.6)
    const yieldRows = [{ source: 'voa', unjudged: 3000 }, { source: 'plos', unjudged: 40 }, { source: 'nasa', unjudged: 9000 }, { source: 'done', unjudged: 0 }]
    const r = rankReadSources(yieldRows, mix, 'top')
    expect(r.map((x) => x.source)).toEqual(['plos', 'voa', 'nasa'])
    expect(r[1].share).toBe(0)
    expect(r[2]).toMatchObject({ share: null, mixText: '띠 모름' })
    expect(r[0].mixText).toMatch(/고3 · 수능 60% · 표본 100$/)
  })
  it('표본 30 미만은 「표본 적음」 · 비율이 커도 충분한 원천 뒤 · 띠 모름 앞', async () => {
    const { bandMixBySource, rankReadSources } = await import('../view')
    const mix = bandMixBySource([
      { source: 'olh', exam_band: 'top', band_fit: 'in', n: 4 }, { source: 'olh', exam_band: 'top', band_fit: 'out', n: 1 },
      { source: 'plos', exam_band: 'top', band_fit: 'in', n: 38 }, { source: 'plos', exam_band: 'hak2', band_fit: 'in', n: 28 },
    ])
    const r = rankReadSources([{ source: 'olh', unjudged: 4 }, { source: 'plos', unjudged: 40000 }, { source: 'nasa', unjudged: 9 }], mix, 'top')
    expect(r.map((x) => x.source)).toEqual(['plos', 'olh', 'nasa'])
    expect(r[1]).toMatchObject({ smallSample: true, share: 0.8 })
    expect(r[1].mixText).toMatch(/표본 5 \(표본 적음\)$/)
    expect(r[0].smallSample).toBe(false)
    expect(r[2].smallSample).toBe(false)
  })
})
