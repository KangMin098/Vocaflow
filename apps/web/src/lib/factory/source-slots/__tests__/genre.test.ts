// apps/web/src/lib/factory/source-slots/__tests__/genre.test.ts
import { describe, expect, it } from 'vitest'
import { genreBaseline, genreTotals, sharesText, type GenreRow } from '../genre'

const row = (p: Partial<GenreRow>): GenreRow => ({ type_id: 'R-BLANK', type_name: '빈칸 추론', mode: 'exposition', field: 'natural', register: 'academic', abstraction: 'high', words: 150, ...p })

describe('genreBaseline', () => {
  it('유형마다 문항 수 · 비율은 판정된 값만 분모 · 아직 판정 안 됨', () => {
    const out = genreBaseline([
      row({}), row({ mode: 'argument', words: 170 }), row({ mode: null, field: null, register: null, abstraction: null, words: null }),
      row({ type_id: 'R-ORDER', type_name: '글의 순서', mode: 'narrative', register: 'story', words: 160 }),
    ])
    expect(out.map((r) => r.type_id)).toEqual(['R-BLANK', 'R-ORDER'])
    const b = out[0]
    expect(b.items).toBe(3)
    expect(b.unjudged).toBe(1)
    expect(b.mode).toEqual({ argument: 0.5, exposition: 0.5 })
    expect(b.abstraction).toEqual({ high: 1 })
    expect(b.wordsAvg).toBe(160)
    expect(genreTotals(out)).toEqual({ items: 4, unjudged: 1 })
  })
  it('묶음 행(n · words_n)은 가중 평균', () => {
    const [r] = genreBaseline([row({ n: 3, words: 100 }), row({ n: 1, words: 200 }), row({ n: 2, words: null })])
    expect(r.items).toBe(6)
    expect(r.wordsAvg).toBe(125)
    expect(r.mode).toEqual({ exposition: 1 })
  })
  it('빈 입력 · 낱말 없음은 null', () => {
    expect(genreBaseline([])).toEqual([])
    expect(genreBaseline([row({ words: null })])[0].wordsAvg).toBeNull()
  })
  it('추상도만 비어도 아직 판정 안 됨 · 폐지 유형 표시', () => {
    const [r] = genreBaseline([row({ abstraction: null, retired: true })])
    expect(r.unjudged).toBe(1)
    expect(r.retired).toBe(true)
  })
})

describe('sharesText', () => {
  it('큰 차례 · 5% 미만은 그 밖으로', () => {
    expect(sharesText({ argument: 0.3, exposition: 0.66, chart: 0.04 })).toBe('설명 66% · 논증 30% · 그 밖 4%')
    expect(sharesText({})).toBe('—')
  })
})
