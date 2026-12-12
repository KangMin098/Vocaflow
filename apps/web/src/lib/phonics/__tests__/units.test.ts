// apps/web/src/lib/phonics/__tests__/units.test.ts

import { describe, expect, it } from 'vitest'

import {
  buildUnitTable,
  classifyWord,
  isShortSentenceFor,
  shuffleTiles,
  splitTiles,
  UNIT_IDS,
  UNITS,
} from '../units'

describe('classifyWord — 철자 모양 판정', () => {
  it.each([
    ['cat', 'short-a'],
    ['bed', 'short-e'],
    ['sit', 'short-i'],
    ['dog', 'short-o'],
    ['sun', 'short-u'],
    ['flag', 'blend-l'],
    ['frog', 'blend-r'],
    ['stop', 'blend-s'],
    ['cake', 'long-a'],
    ['bike', 'long-i'],
    ['home', 'long-o'],
    ['cute', 'long-u'],
    ['ship', 'digraph-sh'],
    ['chin', 'digraph-ch'],
    ['bath', 'digraph-th'],
    ['duck', 'digraph-ck'],
  ])('%s → %s', (w, id) => {
    expect(classifyWord(w)).toBe(id)
  })

  it.each(['saw', 'come', 'car', 'care', 'put', 'climb', 'box', 'day', 'boat', 'have', 'watch', 'a', 'elephant', 'it’s', 'Cat'])(
    '규칙 밖이거나 다른 모양은 넣지 않는다 또는 정규화한다: %s',
    (w) => {
      const r = classifyWord(w)
      if (w === 'Cat') expect(r).toBe('short-a')
      else expect(r).toBeNull()
    },
  )

  it('단원 id 와 UNITS 순서가 같다', () => {
    expect(UNITS.map((u) => u.id)).toEqual([...UNIT_IDS])
  })
})

describe('splitTiles', () => {
  it('묶음은 한 조각, 이으면 원래 낱말', () => {
    expect(splitTiles('ship', 'digraph-sh')).toEqual(['sh', 'i', 'p'])
    expect(splitTiles('stop', 'blend-s')).toEqual(['st', 'o', 'p'])
    expect(splitTiles('cake', 'long-a')).toEqual(['c', 'a', 'k', 'e'])
    expect(splitTiles('duck', 'digraph-ck').join('')).toBe('duck')
  })
})

describe('shuffleTiles', () => {
  it('결정적이고 같은 조각을 유지하며 원래 순서를 피한다', () => {
    const t = ['c', 'a', 't']
    const a = shuffleTiles(t, 'cat')
    expect(shuffleTiles(t, 'cat')).toEqual(a)
    expect([...a].sort()).toEqual([...t].sort())
    expect(a).not.toEqual(t)
  })
})

describe('isShortSentenceFor', () => {
  it('짧고 낱말이 통째로 든 예문만', () => {
    expect(isShortSentenceFor('The cat sat on a mat.', 'cat')).toBe(true)
    expect(isShortSentenceFor('Cats are here.', 'cat')).toBe(false)
    expect(isShortSentenceFor('cat', 'cat')).toBe(false)
    expect(isShortSentenceFor('The cat sat on a very long mat near the old red door.', 'cat')).toBe(false)
  })
})

describe('buildUnitTable', () => {
  const rows = [
    { word: 'cat', meaning_ko: '고양이', v_level: 1, example_en: 'The cat sat on a mat.' },
    { word: 'hat', meaning_ko: '모자', v_level: 2, example_en: null },
    { word: 'map', meaning_ko: '', v_level: 1, example_en: null },
    { word: 'bag', meaning_ko: '가방', v_level: 5, example_en: null },
    { word: 'Cat', meaning_ko: '고양이', v_level: 1, example_en: null },
    { word: 'ship', meaning_ko: '배', v_level: 2, example_en: 'Ships are big in many ports today here.' },
  ]
  const t = buildUnitTable(rows)

  it('뜻 없음 · 칸 초과 · 중복을 뺀다', () => {
    expect(t.words['short-a'].map((w) => w.word)).toEqual(['cat', 'hat'])
  })

  it('문장은 실데이터 예문만, 없으면 null', () => {
    expect(t.sentence['short-a']).toEqual({ text: 'The cat sat on a mat.', word: 'cat' })
    expect(t.sentence['digraph-sh']).toBeNull()
    expect(t.sentence['long-u']).toBeNull()
  })
})
