// apps/web/src/lib/csat/bundles/__tests__/model.test.ts
//
// 묶음 순수 모델 — 갈래 판정(수용 #2의 규칙) · 기준 문안(수용 #4) · 짚기 · 전이 결과.
import { describe, expect, it } from 'vitest'

import def from '../purpose-01.json'
import { criterionIssues, ITEM_FACT, lureTapHit, overlaySpine, pathOf, pauseHit, roleRuns, transferOutcome, type BundleDef } from '../model'

const bundle = def as BundleDef

describe('pathOf — 첫 판단으로 갈래가 갈린다', () => {
  const base = { skipped: false, firstOfType: false }
  it('맞음 + 확실 → 빠른 길', () => {
    expect(pathOf({ ...base, isCorrect: true, confidence: 'sure' }).path).toBe('fast')
  })
  it('틀림 → 대조 길(확신도와 무관)', () => {
    for (const confidence of ['sure', 'unsure', null] as const) expect(pathOf({ ...base, isCorrect: false, confidence }).path).toBe('contrast')
  })
  it('맞음 + 헷갈림 → 대조 길', () => {
    expect(pathOf({ ...base, isCorrect: true, confidence: 'unsure' }).path).toBe('contrast')
  })
  it('찍음 · 건너뜀 · 확신도 없음(맞음) → 같이 가는 길', () => {
    expect(pathOf({ ...base, isCorrect: true, confidence: 'guess' }).path).toBe('guided')
    expect(pathOf({ ...base, isCorrect: false, confidence: 'guess' }).path).toBe('guided')
    expect(pathOf({ ...base, isCorrect: null, confidence: null, skipped: true }).path).toBe('guided')
    expect(pathOf({ ...base, isCorrect: true, confidence: null }).path).toBe('guided')
  })
  it('유형 첫 문항이면 같이 가는 길을 권한다 — 판단한 결과의 길은 바꾸지 않는다', () => {
    const r = pathOf({ isCorrect: true, confidence: 'sure', skipped: false, firstOfType: true })
    expect(r).toEqual({ path: 'fast', recommendGuided: true })
    expect(pathOf({ ...base, isCorrect: true, confidence: 'sure' }).recommendGuided).toBe(false)
  })
})

describe('기준 문안 — 조건 · 깨지는 경우 · 돌아갈 원리 · 문항 사실 없음', () => {
  it('purpose-01 기준은 다섯 칸이 차 있고 문항 사실이 없다', () => {
    expect(criterionIssues(bundle.criterion)).toEqual([])
    for (const k of ['condition', 'breaks', 'fallback'] as const) expect(bundle.criterion[k].trim().length).toBeGreaterThan(10)
  })
  it('대조 문안(같았던 것)에도 문항 사실이 없다', () => {
    for (const s of bundle.contrast.same) expect(s).not.toMatch(ITEM_FACT)
  })
  it('검사기는 문항 사실을 잡는다', () => {
    expect(ITEM_FACT.test('근거는 6번 문장이다')).toBe(true)
    expect(ITEM_FACT.test('6번째 문장을 본다')).toBe(true)
    expect(ITEM_FACT.test('육 번째 문장')).toBe(true)
    expect(ITEM_FACT.test('여섯 번째 문장이 근거')).toBe(true)
    expect(criterionIssues({ ...bundle.criterion, fallback: '' })).toContain('fallback 비어 있음')
    expect(criterionIssues({ ...bundle.criterion, rule: '근거는 6번 문장' })).toContain('rule 에 문항 사실')
  })
})

describe('짚기 · 멈춤 · 전이 결과', () => {
  it('비튼 자리 중 하나를 짚으면 맞음 · 자료가 없으면 null', () => {
    expect(lureTapHit([3, 4], 4)).toBe(true)
    expect(lureTapHit([3, 4], 5)).toBe(false)
    expect(lureTapHit(undefined, 1)).toBeNull()
  })
  it('멈춤 응답은 사전 구축 accept 로만 판정한다(지워졌으면 null)', () => {
    expect(pauseHit({ after: 'c1', ask: 'pick-sentence', prompt: 'x', accept: [5] }, 5)).toBe(true)
    expect(pauseHit({ after: 'c1', ask: 'pick-option', prompt: 'x', accept: 0 }, 1)).toBe(false)
    expect(pauseHit({ after: 'c1', ask: 'pick-option', prompt: 'x' }, 1)).toBeNull()
  })
  it('전이 결과는 점수 없이 세 갈래', () => {
    expect(transferOutcome(true, true)).toBe('held')
    expect(transferOutcome(true, null)).toBe('no_evidence')
    expect(transferOutcome(true, false)).toBe('answer_only')
    expect(transferOutcome(false, true)).toBe('missed')
  })
})

describe('겹침 — 같은 역할은 한 줄로, 다른 것은 갈라져', () => {
  it('역할 덩어리로 접는다', () => {
    expect(roleRuns(['b', 'b', 's', 'c'])).toEqual([{ role: 'b', at: [0, 1] }, { role: 's', at: [2] }, { role: 'c', at: [3] }])
  })
  it('묶음 1 — 배경 · 용건 · 뒷받침 · 맺음은 합쳐지고, 용건 앞 뒷받침은 한쪽에만 남는다', () => {
    const a = bundle.itemNotes['2026#18'].roles!
    const b = bundle.itemNotes['M2609#18'].roles!
    const rows = overlaySpine(a, b)
    expect(rows.map((r) => [r.role, r.a != null, r.b != null])).toEqual([
      ['background', true, true],
      ['support', false, true],
      ['speech_act', true, true],
      ['support', true, true],
      ['closing', true, true],
    ])
    // 모든 문장이 한 번씩 들어간다
    expect(rows.flatMap((r) => r.a ?? []).sort((x, y) => x - y)).toEqual(a.map((_, i) => i))
    expect(rows.flatMap((r) => r.b ?? []).sort((x, y) => x - y)).toEqual(b.map((_, i) => i))
  })
})
