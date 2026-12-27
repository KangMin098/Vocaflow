// apps/web/src/lib/play-content/__tests__/open-sea-shelf.test.ts
import { describe, expect, it } from 'vitest'
import { openSeaBookIds, openSeaPick, openSeaShelf } from '../open-sea-shelf'
import type { DevOpenBook } from '@/lib/play-factory/band-stock'
import type { TodayBook } from '../book-reads'

const dev = (over: Partial<DevOpenBook>): DevOpenBook => ({
  bookId: 'b', title: 'T', island: 3, bands: [], narrationSets: [], kind: 'solo_read', groups: ['라'], usageBands: ['open'] as DevOpenBook['usageBands'],
  meaningLemmas: [], premeetWords: [], nameWords: [], seaStage: 2, ...over,
})
const book = (id: string, title: string, over: Partial<TodayBook> = {}): TodayBook => ({
  id, title, pages: [{ image: `https://x/${id}.png`, imageAlt: title, text: 'A cat.', audio: '' }], questions: [], silent: true, ...over,
} as unknown as TodayBook)

describe('열린 바다 들머리 책장(56차)', () => {
  it('혼자 읽기 · 쓰임 open · 단계가 있는 책만 놓는다', () => {
    const ids = openSeaBookIds([
      dev({ bookId: 'a', seaStage: 1 }),
      dev({ bookId: 'island', usageBands: ['3-4'] as DevOpenBook['usageBands'] }),
      dev({ bookId: 'aloud', kind: 'read_aloud' }),
      dev({ bookId: 'nostage', seaStage: undefined }),
    ])
    expect([...ids]).toEqual([['a', 1]])
  })
  it('단계 → 제목 순 · 소리 있는 책과 표지 없는 책은 뺀다', () => {
    const stages = new Map([['z', 1], ['y', 3], ['x', 1], ['loud', 1], ['bare', 2]] as const)
    const shelf = openSeaShelf([book('y', 'Boat'), book('z', 'Zoo'), book('x', 'Ant'), book('loud', 'Loud', { silent: undefined }), book('bare', 'Bare', { pages: [] })], new Map(stages))
    expect(shelf.map((b) => [b.id, b.stage])).toEqual([['x', 1], ['z', 1], ['y', 3]])
    expect(shelf[0].cover).toBe('https://x/x.png')
  })
  it('열 때는 혼자 읽기 · 혼자 읽은 책 근거가 되지 않는다', () => {
    const pick = openSeaPick(book('x', 'Ant'))
    expect(pick).toMatchObject({ mode: 'alone', reading: 'solo', independentEligible: false, coverage: 0 })
  })
})
