// apps/web/src/lib/csat/method/__tests__/overlay.test.ts
import { describe, expect, it } from 'vitest'
import { overlaidFields, parseOverlay, withOverlay } from '../overlay'

const original = { answer_locus: { sentences: [3] }, design_intent: '원본 의도' }

describe('분석 overlay 로더', () => {
  const overlay = parseOverlay({
    entries: [
      { item_id: 'F#1', field: 'answer_locus', value: { sentences: [3, 5] }, basis: '두 문장 관계가 근거' },
      { item_id: 'F#1', field: 'answer_locus', value: { sentences: [2, 3, 5] }, basis: '뒤 줄이 이긴다' },
      { item_id: 'F#2', field: 'design_intent', value: '다른 문항', basis: '무관' },
      { item_id: 'F#1', field: 'design_intent', value: '근거 없음' },
      { item_id: '', field: 'x', value: 1, basis: 'id 없음' },
    ],
  })

  it('근거 · 문항 id 없는 줄은 버린다', () => {
    expect(overlay).toHaveLength(3)
  })

  it('overlay 가 있으면 그 칸만 고친 값으로 읽는다(뒤 줄 우선)', () => {
    const out = withOverlay('F#1', original, overlay)
    expect(out.answer_locus).toEqual({ sentences: [2, 3, 5] })
    expect(out.design_intent).toBe('원본 의도')
    expect(original.answer_locus).toEqual({ sentences: [3] })
  })

  it('overlay 가 없으면 원본 그대로', () => {
    expect(withOverlay('F#9', original, overlay)).toBe(original)
    expect(withOverlay('F#1', original, null)).toBe(original)
    expect(withOverlay('F#1', original, parseOverlay({ entries: [] }))).toBe(original)
  })

  it('고친 칸과 근거를 밝힌다', () => {
    expect(overlaidFields('F#1', overlay)).toEqual([{ field: 'answer_locus', basis: '뒤 줄이 이긴다' }])
    expect(overlaidFields('F#9', overlay)).toEqual([])
  })

  it('꼴이 틀린 파일은 빈 overlay', () => {
    expect(parseOverlay(null)).toEqual([])
    expect(parseOverlay({ entries: 'x' })).toEqual([])
  })
})
