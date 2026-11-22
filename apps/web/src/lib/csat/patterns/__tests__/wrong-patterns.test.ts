// apps/web/src/lib/csat/patterns/__tests__/wrong-patterns.test.ts
import { describe, expect, it } from 'vitest'

import { buildWrongPatterns } from '../wrong-patterns'

const S = '11111111-1111-4111-8111-111111111111'

describe('buildWrongPatterns', () => {
  const exam = [
    { itemId: '2026#31', sessionId: S, typeId: 'R-BLANK', family: 'C1' },
    { itemId: '2026#32', sessionId: S, typeId: 'R-BLANK', family: 'C1' },
    { itemId: '2026#20', sessionId: S, typeId: 'R-GIST', family: null },
    { itemId: null, sessionId: S, typeId: 'LISTEN', family: null },
  ]
  const judg = [
    { itemRef: '2026#31', typeId: 'R-BLANK', isCorrect: false, evidenceMatch: false },
    { itemRef: '2025#24', typeId: 'R-TITLE', isCorrect: false, evidenceMatch: false },
    { itemRef: '2025#25', typeId: 'R-TITLE', isCorrect: true, evidenceMatch: true },
    { itemRef: '2025#26', typeId: 'R-TITLE', isCorrect: true, evidenceMatch: null },
  ]
  const p = buildWrongPatterns(exam, judg, '/csat/diagnosis', (f) => (f === 'C1' ? '단어 재활용' : f))

  it('유형별 오답 — 같은 문항은 한 번', () => {
    expect(p.types.find((t) => t.typeId === 'R-BLANK')?.wrong).toBe(2)
    expect(p.types.find((t) => t.typeId === 'R-TITLE')?.wrong).toBe(1)
    expect(p.types[0].href).toBe('/csat/diagnosis?tab=records&view=wrong&type=R-BLANK')
  })
  it('근거 비율 — 판정된 것만 분모', () => {
    expect(p.evidence).toMatchObject({ judged: 3, missed: 2 })
    expect(p.evidence.rate).toBeCloseTo(2 / 3)
    expect(p.evidence.items[0].href).toBe('/csat/item/2026-31')
  })
  it('같은 계열 재선택 · ?dx= 링크 · 한 줄 해석', () => {
    expect(p.families?.[0]).toMatchObject({ family: 'C1', wrong: 2, repeats: 1 })
    expect(p.families?.[0].items[0].href).toBe(`/csat/item/2026-31?dx=${S}`)
    expect(p.summary).toContain('단어 재활용')
  })
  it('계열 자료가 없으면 null(준비 중) · 판정 0 이면 비율 null', () => {
    const q = buildWrongPatterns([{ itemId: 'a#1', sessionId: S, typeId: 'X', family: null }], [], '/b')
    expect(q.families).toBeNull()
    expect(q.evidence.rate).toBeNull()
  })
  it('기록이 없으면 안내', () => {
    expect(buildWrongPatterns([], [], '/b').summary).toContain('아직')
  })
  it('판단에 근거 문장이 없으면 원인 짚기 근거 문항으로 · 둘 다 없으면 unpicked', () => {
    const j = [
      { itemRef: 'a#1', typeId: 'X', isCorrect: false, evidenceMatch: null },
      { itemRef: 'a#2', typeId: 'X', isCorrect: false, evidenceMatch: null },
      { itemRef: 'a#3', typeId: 'X', isCorrect: true, evidenceMatch: null },
    ]
    const q = buildWrongPatterns([], j, '/b', undefined, undefined, [{ itemRef: 'a#1', found: false }, { itemRef: 'a#2', found: true }])
    expect(q.evidence).toMatchObject({ judged: 2, missed: 1, unpicked: 1 })
    expect(buildWrongPatterns([], j, '/b').evidence).toMatchObject({ judged: 0, unpicked: 3, rate: null })
  })
})
