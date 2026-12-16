// apps/web/src/lib/play-factory/__tests__/premeet-split.test.ts
import { describe, expect, it } from 'vitest'

import { checkPremeetSplit, dailyTaughtCount, metNeedsBridge, readPremeetSplit, splitPremeet, PREMEET_TAUGHT_MAX } from '../premeet-split'

const cand = (word: string, page = 1) => ({ word, page })
const twelve = 'ant bee cat dog egg fox goat hen ink jam kite lamp'.split(' ').map((w, i) => cand(w, i + 1))

describe('splitPremeet', () => {
  it('가르치는 낱말은 최대 8, 나머지 새 낱말은 만나는 낱말', () => {
    const { premeet } = splitPremeet(twelve, twelve.map((c) => c.word))
    expect(PREMEET_TAUGHT_MAX).toBe(8)
    expect(premeet.words.map((w) => w.word)).toEqual(['ant', 'bee', 'cat', 'dog', 'egg', 'fox', 'goat', 'hen'])
    expect(premeet.met).toEqual(['ink', 'jam', 'kite', 'lamp'])
    expect(premeet.words[2]).toEqual({ word: 'cat', layer: 'story', page: 3 })
  })
  it('고른 차례를 지키고, 책의 새 낱말이 아닌 것과 이름은 버린다', () => {
    const { premeet, dropped } = splitPremeet([...twelve, cand('Gappu')], ['Kite', 'zebra', 'ant', 'gappu'], ['Gappu'])
    expect(premeet.words.map((w) => w.word)).toEqual(['kite', 'ant'])
    expect(dropped).toEqual(['zebra'])
    expect(premeet.met).not.toContain('gappu')
    expect(premeet.met).toHaveLength(10)
    expect(premeet.names).toEqual(['Gappu'])
  })
  it('다리 판정은 만나는 낱말 비율 5% 초과', () => {
    expect(splitPremeet(twelve, [], [], 200).bridge).toBe(true) // 12/200 = 6%
    expect(splitPremeet(twelve, twelve.map((c) => c.word), [], 80).bridge).toBe(false) // 4/80 = 5%
    expect(splitPremeet(twelve, twelve.map((c) => c.word), [], 79).bridge).toBe(true)
  })
})

describe('metNeedsBridge', () => {
  it('본문 길이를 모르면 11개 초과', () => {
    expect(metNeedsBridge(11, null)).toBe(false)
    expect(metNeedsBridge(12, undefined)).toBe(true)
    expect(metNeedsBridge(0, 1)).toBe(false)
  })
})

describe('readPremeetSplit · checkPremeetSplit', () => {
  it('met 칸 없는 옛 꾸러미도 읽고, 8 넘는 가르치는 낱말은 만나는 낱말로 내린다', () => {
    expect(readPremeetSplit({})).toEqual({ words: [], names: [], met: [] })
    const words = twelve.slice(0, 10).map((c) => ({ word: c.word, layer: 'story', page: c.page }))
    const r = readPremeetSplit({ premeet: { words, names: [], met: ['Lamp', 'ant', 7] } })
    expect(r.words).toHaveLength(8)
    expect(r.met).toEqual(['ink', 'jam', 'lamp'])
  })
  it('형식 검사', () => {
    expect(checkPremeetSplit({})).toEqual([])
    expect(checkPremeetSplit({ premeet: { words: twelve.map((c) => ({ word: c.word })) } })).toHaveLength(1)
    expect(checkPremeetSplit({ premeet: { words: [{ word: 'ant' }], met: ['Ant'] } })).toEqual(['만나는 낱말: 가르치는 낱말과 겹친다'])
    expect(checkPremeetSplit({ premeet: { words: [{ word: 'ant' }], met: ['bee'] } })).toEqual([])
  })
})

describe('dailyTaughtCount', () => {
  it('하루 상한은 가르치는 낱말만 센다(만나는 낱말·아는 낱말·중복 제외)', () => {
    const a = { premeet: { words: [{ word: 'ant' }, { word: 'bee' }], met: ['cat', 'dog', 'egg'] } }
    const b = { premeet: { words: [{ word: 'bee' }, { word: 'fox' }], met: ['goat'] } }
    expect(dailyTaughtCount([a, b])).toBe(3)
    expect(dailyTaughtCount([a, b], new Set(['ant']))).toBe(2)
  })
})

describe('checkBookMaterials — 미리 만날 낱말 검사 연결', () => {
  it('premeet 이 없으면 통과, 가르치는 낱말 9개·겹치는 met 은 문제로 낸다', async () => {
    const { checkBookMaterials } = await import('../book-bundle')
    expect(checkBookMaterials({}, 4)).toEqual([])
    const words = Array.from({ length: 9 }, (_, i) => ({ word: `w${i}`, layer: 'story' as const, page: 1 }))
    expect(checkBookMaterials({ premeet: { words, names: [] } }, 4).some((m) => m.startsWith('가르치는 낱말'))).toBe(true)
    const over = { premeet: { words: [{ word: 'kite', layer: 'story' as const, page: 1 }], names: [], met: ['kite'] } }
    expect(checkBookMaterials(over as never, 4)).toContain('만나는 낱말: 가르치는 낱말과 겹친다')
  })
})
