// apps/web/src/lib/play-kid/__tests__/rounds.test.ts
import { describe, expect, it } from 'vitest'

import { filterDrawable } from '../drawables'
import { buildLine, buildPickRound, lineTokens } from '../rounds'

const rows = [
  { word: 'red', meaning_ko: '빨간, 붉은' },
  { word: 'blue', meaning_ko: '파란, 우울한' },
  { word: 'Green', meaning_ko: '초록색의; 환경' },
  { word: 'star', meaning_ko: '별, 스타' },
  { word: 'box', meaning_ko: '상자' },
  { word: 'two', meaning_ko: '둘, 2' },
  { word: 'one', meaning_ko: '하나' },
  { word: 'cat', meaning_ko: '고양이' },
  { word: 'pink', meaning_ko: null },
]

function seq(...xs: number[]) {
  let i = 0
  return () => xs[i++ % xs.length] as number
}

describe('filterDrawable', () => {
  it('그릴 수 있고 뜻이 있는 낱말만 남기고 첫 뜻만 쓴다', () => {
    const out = filterDrawable(rows)
    expect(out.map((w) => w.word)).toEqual(['red', 'blue', 'green', 'star', 'box', 'one', 'two'])
    expect(out.find((w) => w.word === 'green')?.ko).toBe('초록색의')
  })
})

describe('buildPickRound', () => {
  const pool = filterDrawable(rows)
  it('목표가 보기에 정확히 한 번 들어가고 보기는 겹치지 않는다', () => {
    for (let s = 0; s < 20; s++) {
      const r = buildPickRound(pool, seq(s / 20, 0.3, 0.7, 0.1), 3)!
      expect(r.choices).toHaveLength(3)
      expect(r.choices.filter((c) => c.word === r.target.word)).toHaveLength(1)
      expect(new Set(r.choices.map((c) => c.word)).size).toBe(3)
    }
  })
  it('같은 종류 보기를 먼저 쓴다', () => {
    const r = buildPickRound(pool, seq(0), 3)!
    expect(r.target.word).toBe('red')
    expect(r.choices.every((c) => c.kind === 'color')).toBe(true)
  })
  it('직전 목표를 피한다', () => {
    const r = buildPickRound(pool, seq(0), 3, 'red')!
    expect(r.target.word).not.toBe('red')
  })
  it('낱말이 모자라면 null', () => {
    expect(buildPickRound(pool.slice(0, 1), seq(0))).toBeNull()
  })
})

describe('buildLine / lineTokens', () => {
  const pool = filterDrawable(rows)
  it('수 색 모양 순서로 만들고 복수형을 붙인다', () => {
    const line = buildLine(pool, seq(0.99))!
    expect(line.words.map((w) => w.kind)).toEqual(['number', 'color', 'shape'])
    expect(lineTokens(line)).toEqual(['two', 'green', 'boxes'])
  })
  it('one 이면 단수', () => {
    expect(lineTokens(buildLine(pool, seq(0))!)).toEqual(['one', 'red', 'star'])
  })
  it('종류가 하나뿐이면 null', () => {
    expect(buildLine(pool.filter((w) => w.kind === 'color'), seq(0))).toBeNull()
  })
})
