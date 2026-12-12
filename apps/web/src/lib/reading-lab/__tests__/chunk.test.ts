// apps/web/src/lib/reading-lab/__tests__/chunk.test.ts
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  chunkRole,
  chunksOf,
  compareBreaks,
  pickSentences,
  suggestBreaks,
  toggleBreak,
  wordsOf,
} from '../chunk'

/** 기존 자산 — 의미 단위 경계 세트의 모범 덩어리 */
const AUTHORED = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../knowledge/authored/s-chunk-boundary.v1.json'), 'utf8'),
) as { items: { id: string; body?: { segments?: string[] } }[] }

function goldOf(id: string): { words: string[]; gold: number[] } {
  const seg = AUTHORED.items.find((i) => i.id === id)?.body?.segments
  if (!seg) throw new Error(`no segments: ${id}`)
  const words = wordsOf(seg.join(' '))
  const gold: number[] = []
  let n = 0
  for (const g of seg.slice(0, -1)) {
    n += wordsOf(g).length
    gold.push(n)
  }
  return { words, gold }
}

describe('suggestBreaks — 기존 의미 단위 경계 자산과 맞대기', () => {
  it('쉼표 뒤 경계는 모범 덩어리와 같다(cb-ind-4)', () => {
    const { words, gold } = goldOf('cb-ind-4')
    const comma = words.findIndex((w) => w.endsWith(',')) + 1
    expect(gold).toContain(comma)
    expect(suggestBreaks(words)).toContain(comma)
  })

  it('전치사구는 모범 덩어리처럼 앞에서 끊는다(cb-teach-1 「in June」)', () => {
    const { words, gold } = goldOf('cb-teach-1')
    const at = words.indexOf('in')
    expect(gold).toContain(at)
    expect(suggestBreaks(words)).toContain(at)
  })

  it('세트의 모든 문장에서 한 낱말짜리 덩어리를 만들지 않는다', () => {
    for (const item of AUTHORED.items) {
      const seg = item.body?.segments
      if (!seg) continue
      const words = wordsOf(seg.join(' '))
      for (const c of chunksOf(words, suggestBreaks(words))) expect(c.length).toBeGreaterThan(1)
    }
  })
})

describe('suggestBreaks — 규칙', () => {
  it('접속사·관계사·to 앞에서 끊고 문장 첫머리는 끊지 않는다', () => {
    const w = wordsOf('Because the river rose quickly, the people who lived nearby moved to higher ground.')
    const b = suggestBreaks(w)
    expect(b).not.toContain(0)
    expect(b).toContain(5) // 쉼표 뒤 「the people」
    expect(b).toContain(w.indexOf('who'))
    expect(b).toContain(w.indexOf('to'))
  })

  it('연달아 여는 말은 앞에서 한 번만 끊는다(and in)', () => {
    const w = wordsOf('The children played outside and in the evening they read books together.')
    const b = suggestBreaks(w)
    expect(b).toContain(w.indexOf('and'))
    expect(b).not.toContain(w.indexOf('in'))
  })
})

describe('chunksOf · chunkRole', () => {
  it('자리대로 나누고 역할을 붙인다', () => {
    const w = wordsOf('Many birds fly south in winter to find food.')
    const chunks = chunksOf(w, suggestBreaks(w))
    expect(chunks.map((c) => c.join(' '))).toEqual(['Many birds fly south', 'in winter', 'to find food.'])
    expect(chunks.map((c, i) => chunkRole(c, i))).toEqual(['opening', 'prep', 'to'])
  })

  it('범위 밖·중복 자리는 무시한다', () => {
    expect(chunksOf(['a', 'b', 'c'], [0, 3, 1, 1])).toEqual([['a'], ['b', 'c']])
  })
})

describe('compareBreaks · toggleBreak', () => {
  it('점수가 아니라 차이만 돌려준다', () => {
    expect(compareBreaks([2, 5], [2, 7])).toEqual({ same: [2], onlySuggested: [7], onlyMine: [5] })
  })

  it('넣고 빼기 · 양끝은 무시', () => {
    expect(toggleBreak([3], 1, 5)).toEqual([1, 3])
    expect(toggleBreak([1, 3], 3, 5)).toEqual([1])
    expect(toggleBreak([1], 0, 5)).toEqual([1])
    expect(toggleBreak([1], 5, 5)).toEqual([1])
  })
})

describe('pickSentences', () => {
  it('길이·모양이 맞는 문장만, 순서대로, 최대 개수까지', () => {
    const body = [
      'Short one.',
      'The small town near the river held a festival every summer for many years.',
      'Visit https://example.com for the full schedule of events in the town this year.',
      'He said "go" to the crowd that had gathered in the square before the music began.',
      'Farmers brought fresh fruit from their fields, and children painted the old bridge.',
      'The small town near the river held a festival every summer for many years.',
    ].join(' ')
    expect(pickSentences(body, 5)).toEqual([
      'The small town near the river held a festival every summer for many years.',
      'Farmers brought fresh fruit from their fields, and children painted the old bridge.',
    ])
    expect(pickSentences(body, 1)).toHaveLength(1)
  })
})
