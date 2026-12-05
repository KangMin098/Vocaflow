// packages/library-pipeline/src/textbook/generated-inventory.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { buildRhyme, buildSpellBlank, buildWordMeaning } from './elementary'
import {
  GENERATED_LIST_TAG,
  generatedCells,
  measureGenerated,
  toElementaryPool,
  toSpellDictionary,
} from './generated-inventory'

const ROWS = [
  { word: 'Cat', meaning_ko: '고양이', rhyme_key: '-æt', synonyms: [] },
  { word: 'hat', meaning_ko: '모자', rhyme_key: '-æt', synonyms: [] },
  { word: 'bat', meaning_ko: '박쥐', rhyme_key: '-æt', synonyms: [] },
  { word: 'dog', meaning_ko: '개', rhyme_key: '-ɔɡ', synonyms: [] },
  { word: 'desk', meaning_ko: '책상', rhyme_key: '-ɛsk', synonyms: [] },
  { word: 'milk', meaning_ko: '우유', rhyme_key: '-ɪlk', synonyms: [] },
  { word: 'tree', meaning_ko: '나무', rhyme_key: '-i', synonyms: [] },
  { word: 'ice cream', meaning_ko: '아이스크림', rhyme_key: null, synonyms: [] },
  { word: 'sun', meaning_ko: '', rhyme_key: '-ʌn', synonyms: [] },
]

describe('생성형 재고 — 빌더를 실제로 돌려 센다', () => {
  const pool = toElementaryPool(ROWS)
  const dict = toSpellDictionary([...ROWS.map((r) => r.word), 'cot', 'cut', 'hit', 'hot', 'hut'])

  it('조판기와 같은 거름 — 띄어쓰기·뜻 없는 낱말은 빠지고 소문자가 된다', () => {
    expect(pool.map((w) => w.word)).toEqual(['cat', 'hat', 'bat', 'dog', 'desk', 'milk', 'tree'])
  })

  it('수는 빌더가 null 이 아닌 수와 같다(상수가 아니다)', () => {
    const m = measureGenerated(pool, dict)
    const expected = {
      rhyme: pool.filter((w) => buildRhyme(w, pool)).length,
      word_meaning: pool.filter((w) => buildWordMeaning(w, pool)).length,
      spell_blank: pool.filter((w) => buildSpellBlank(w, dict)).length,
    }
    expect(m.rhyme.items).toBe(expected.rhyme)
    expect(m.word_meaning.items).toBe(expected.word_meaning)
    expect(m.spell_blank.items).toBe(expected.spell_blank)
    expect(m.word_meaning.items).toBeGreaterThan(0)
  })

  it('생성형 해설은 빌더 문항마다 explainElementary 로 나온다', () => {
    const m = measureGenerated(pool, dict)
    for (const t of ['rhyme', 'word_meaning', 'spell_blank'] as const) {
      expect(m[t].explained).toBe(m[t].items)
    }
  })

  it('V 마다 칸을 내고, 같은 태그의 V 는 같은 수다', () => {
    const cells = generatedCells(new Map([['kcurr2022_1', pool]]), dict)
    const v1 = cells.filter((c) => c.vLevel === 1)
    const v2 = cells.filter((c) => c.vLevel === 2)
    expect(v1).toHaveLength(3)
    expect(v1.map((c) => c.items)).toEqual(v2.map((c) => c.items))
    // 풀을 못 받은 태그(V3)는 칸을 지어내지 않는다.
    expect(cells.some((c) => c.vLevel === 3)).toBe(false)
  })

  it('V → 태그 표가 조판기(volume-pool.mjs ELEMENTARY_TAG)와 같다', () => {
    const src = readFileSync(
      resolve(__dirname, '../../../../scripts/textbook/volume-pool.mjs'),
      'utf8',
    )
    const m = src.match(/export const ELEMENTARY_TAG = (\{[^}]*\})/)
    expect(m, 'volume-pool.mjs 에 ELEMENTARY_TAG 가 없다').toBeTruthy()
    const tags = Object.fromEntries(
      [...m![1]!.matchAll(/(\d+):\s*'([^']+)'/g)].map((x) => [Number(x[1]), x[2]]),
    )
    expect(tags).toEqual(GENERATED_LIST_TAG)
  })
})
