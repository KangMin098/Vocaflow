// apps/web/src/lib/play-content/__tests__/picture-walk.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bundleToPictureWalk, pickPictureWalk, pictureWalkOffer, pictureWalkShelf, pointWordOf, walksFirst, type PictureWalkBook } from '../picture-walk'
import { todayBookShelf, type ShelfBook, type ShelfBundleRow } from '../today-book-shelf'
import { parseWalkSeen, seenWalkIds } from '@/lib/play-device/walk-seen'
import { readingTotals, readShelfIds } from '../reading-amount'

const scenes = [
  { illustration: 0, describe_en: 'A girl hugs a red doll.', words: ['girl', 'red'] },
  { illustration: 1, describe_en: 'A dog sleeps by a car.', words: ['car', 'dog'] },
  { illustration: 2, describe_en: 'The sun is in the sky.', words: ['sun'] },
]
const wordless = { version: 1, scenes, judged: { kind: 'ai_review', ai_model: 'claude-opus-5-5', images_viewed: true, at: '2026-12-21T12:00:00Z' } }
const row = (over: Partial<ShelfBundleRow> = {}, elements: Record<string, unknown> = {}): ShelfBundleRow => ({ book_id: 'walk-1', revision: 2, status: 'approved', elements: { level: 1, word_count: 0, wordless, ...elements } as ShelfBundleRow['elements'], ...over })
const book = (over: Partial<ShelfBook> = {}): ShelfBook => ({ id: 'walk-1', title: 'Dog Day', cover_image_url: null, illustrations: [0, 1, 2, 3].map(idx => ({ idx, url: `https://img.test/${idx}.png`, alt: '' })), ...over })
const clipOf = (word: string) => `/kids/media/word/${word}.wav`

describe('그림 산책 책 만들기(계약 판 10)', () => {
  it('글 없는 책 층 + 낱말 수 0 이면 장면마다 그림·가리킬 낱말을 낸다', () => {
    const walk = bundleToPictureWalk(row(), book(), clipOf)!
    expect(walk.pages.map(page => page.point)).toEqual(['red', 'dog', 'sun'])
    expect(walk.pages[0].image).toBe('https://img.test/0.png')
    expect(walk.cover).toBe('https://img.test/0.png')
  })
  it('섬 1~2 낱말만 소리를 붙이고, 아니면 가리키기만(null)', () => {
    const walk = bundleToPictureWalk(row(), book(), clipOf)!
    expect(walk.pages[0].sound).toBe('/kids/media/word/red.wav')
    expect(walk.pages[1].sound).toBe('/kids/media/word/dog.wav')
    expect(walk.pages[2].sound).toBeNull()
  })
  it('클립이 없으면 가리키기만', () => {
    expect(bundleToPictureWalk(row(), book(), () => null)!.pages.every(page => page.sound === null)).toBe(true)
  })
  it('받지 않는 꾸러미: 낱말 수가 0 이 아니거나 없음 · 층 없음 · 승인도 개발 열림도 아님 · 쪽 글이 있는 책', () => {
    expect(bundleToPictureWalk(row({}, { word_count: 12 }), book(), clipOf)).toBeNull()
    expect(bundleToPictureWalk(row({}, { word_count: undefined }), book(), clipOf)).toBeNull()
    expect(bundleToPictureWalk(row({}, { wordless: undefined }), book(), clipOf)).toBeNull()
    expect(bundleToPictureWalk(row({ status: 'draft' }), book(), clipOf)).toBeNull()
    expect(bundleToPictureWalk(row({ status: 'draft' }), book(), clipOf, { devOpen: new Set(['walk-1']) })).not.toBeNull()
    expect(bundleToPictureWalk(row(), book({ illustrations: [0, 1, 2].map(idx => ({ idx, url: `https://img.test/${idx}.png`, alt: 'Some words here.' })) }), clipOf)).toBeNull()
  })
  it('그림 산책 책은 오늘의 책(읽어 줄 책) 책장에 들지 않는다 — 낭독 조건 없음', () => {
    expect(todayBookShelf([row()], [book()])).toEqual([])
    expect(pictureWalkShelf([row(), row({ revision: 1 })], [book()], clipOf)).toHaveLength(1)
  })
  it('가리킬 낱말: 섬 낱말 먼저, 없으면 첫 낱말, 꼴이 틀린 값은 버림', () => {
    expect(pointWordOf(['giraffe', 'bag', 'cat'])).toBe('cat')
    expect(pointWordOf(['giraffe', 'bag'])).toBe('giraffe')
    expect(pointWordOf([3, '', '<b>'])).toBeNull()
  })
})

describe('그림 산책 walk 층(계약 판 11 §30 · 판 13 「가리킬 것 없음」) — 9차', () => {
  const four = book({ illustrations: [0, 1, 2, 3].map(idx => ({ idx, url: `https://img.test/${idx}.png`, alt: '' })) })
  const scenes4 = [...scenes, { illustration: 3, describe_en: 'A cat naps.', words: ['cat'] }]
  const walkRow = (layer: Record<string, unknown>) => row({}, { wordless: { ...wordless, scenes: scenes4 }, walk: { version: 1, judges: [], ...layer } })
  it('walk 층이 있으면 그 가리킬 것으로 가리킨다(장면 낱말이 아니라)', () => {
    const w = bundleToPictureWalk(walkRow({ points: [{ illustration: 0, word: 'girl' }, { illustration: 1, word: 'car' }, { illustration: 2, word: 'sky' }, { illustration: 3, word: 'cat' }] }), four, clipOf)!
    expect(w.pages.map(page => page.point)).toEqual(['girl', 'car', 'sky', 'cat'])
  })
  it('가리킬 것 없음 쪽은 그림만(point null · 소리 없음) — 책은 빠지지 않는다', () => {
    const w = bundleToPictureWalk(walkRow({ points: [{ illustration: 0, word: 'red' }, { illustration: 1, word: 'dog' }, { illustration: 3, word: 'cat' }], no_point: [2] }), four, clipOf)!
    expect(w.pages).toHaveLength(4)
    expect(w.pages[2]).toMatchObject({ image: 'https://img.test/2.png', point: null, sound: null })
    expect(w.pages[0].point).toBe('red')
  })
  it('판권·제목 쪽(word_count_basis.excluded)은 넘기는 쪽에서 뺀다', () => {
    const w = bundleToPictureWalk(row({}, { wordless: { ...wordless, scenes: scenes4 }, word_count_basis: { excluded: [0] }, walk: { version: 1, judges: [], points: [{ illustration: 1, word: 'dog' }, { illustration: 2, word: 'sun' }, { illustration: 3, word: 'cat' }] } }), four, clipOf)!
    expect(w.pages.map(page => page.image)).toEqual(['https://img.test/1.png', 'https://img.test/2.png', 'https://img.test/3.png'])
  })
  it('가리킬 쪽이 하나도 없으면 받지 않는다', () => {
    expect(bundleToPictureWalk(walkRow({ points: [], no_point: [0, 1, 2, 3] }), four, clipOf)).toBeNull()
  })
})

const walk = (id: string): PictureWalkBook => ({ id, revision: 1, title: id, cover: 'c', pages: [] })

describe('구간 가 책 자리 — 읽어 줄 책이 먼저', () => {
  const base = { stageIsGa: true, slotOpen: true, hasReadAloud: false, walks: ['a', 'b', 'c', 'd', 'e'].map(walk), readBookIds: [] as string[] }
  it('읽어 줄 책이 있으면 그림 산책은 없다', () => {
    expect(pictureWalkOffer({ ...base, hasReadAloud: true })).toEqual([])
  })
  it('구간 가가 아니거나 책 자리가 아니면 없다', () => {
    expect(pictureWalkOffer({ ...base, stageIsGa: false })).toEqual([])
    expect(pictureWalkOffer({ ...base, slotOpen: false })).toEqual([])
  })
  it('읽어 줄 책이 없을 때만 후보 — 열린 그림 산책 모두(앞 넷으로 자르지 않는다, 11차), 읽은 책 기록에 있는 책은 뺀다', () => {
    const offer = pictureWalkOffer({ ...base, readBookIds: ['a'] })
    expect(offer.map(item => item.id)).toEqual(['b', 'c', 'd', 'e'])
    const twelve = Array.from({ length: 12 }, (_, i) => walk(`w${String(i + 1).padStart(2, '0')}`))
    expect(pictureWalkOffer({ ...base, walks: twelve })).toHaveLength(12)
  })
})

describe('12권이 12일에 한 번씩 돈다(11차)', () => {
  const twelve = Array.from({ length: 12 }, (_, i) => walk(`w${String(i + 1).padStart(2, '0')}`))
  // 날마다 KST 10시에 그날 고른 책을 끝까지 넘긴다(기기 기록). 36일 = 세 바퀴.
  const days = (count: number, skip: (day: number) => boolean = () => false) => {
    const seen: { bookId: string; at: string }[] = []
    const picks: (string | null)[] = []
    for (let day = 0; day < count; day++) {
      const now = new Date(Date.parse('2026-12-01T01:00:00Z') + day * 86400000)
      const pick = pickPictureWalk(twelve, seen, now)
      picks.push(pick?.id ?? null)
      if (pick && !skip(day)) seen.push({ bookId: pick.id, at: now.toISOString() })
      // 같은 날 다시 열면 없다(하루 한 권).
      if (pick && !skip(day)) expect(pickPictureWalk(twelve, seen, new Date(now.getTime() + 3600000))).toBeNull()
    }
    return picks
  }
  it('안 본 책 먼저 열두 날, 그다음은 가장 오래전에 본 책부터 — 같은 책은 정확히 12일마다', () => {
    const picks = days(36)
    expect(picks.slice(0, 12)).toEqual(twelve.map(item => item.id))
    for (let day = 12; day < 36; day++) expect(picks[day]).toBe(picks[day - 12])
    for (const item of twelve) {
      const at = picks.flatMap((id, day) => id === item.id ? [day] : [])
      expect(at).toHaveLength(3)
      expect(at[1] - at[0]).toBe(12); expect(at[2] - at[1]).toBe(12)
    }
  })
  it('건너뛴 날(끝까지 넘기지 않음)은 그 책이 다음 날 다시 나온다 — 빠지는 책이 없다', () => {
    const picks = days(14, day => day === 3)
    expect(picks[3]).toBe('w04'); expect(picks[4]).toBe('w04')
    expect(new Set(picks.slice(0, 13))).toEqual(new Set(twelve.map(item => item.id)))
  })
})

describe('기기에서 하루 한 권 고르기', () => {
  const now = new Date('2026-12-22T01:00:00Z') // KST 12-22 10:00
  it('오늘(KST) 이미 걸었으면 없음', () => {
    expect(pickPictureWalk([walk('a')], [{ bookId: 'b', at: '2026-12-21T15:30:00Z' }], now)).toBeNull()
  })
  it('어제(KST) 걸은 책이 있으면 아직 안 본 첫 책', () => {
    expect(pickPictureWalk([walk('a'), walk('b')], [{ bookId: 'a', at: '2026-12-21T14:00:00Z' }], now)?.id).toBe('b')
  })
  it('모두 봤으면 가장 오래전에 본 책', () => {
    const seen = [{ bookId: 'a', at: '2026-12-20T01:00:00Z' }, { bookId: 'b', at: '2026-12-19T01:00:00Z' }]
    expect(pickPictureWalk([walk('a'), walk('b')], seen, now)?.id).toBe('b')
  })
  it('후보가 없으면 없음', () => {
    expect(pickPictureWalk([], [], now)).toBeNull()
  })
})

describe('본 책 기록(기기) — 읽은 양 밖', () => {
  it('꼴이 맞지 않는 값은 버리고 최근 순 중복 없이', () => {
    const seen = parseWalkSeen(JSON.stringify([{ bookId: 'a', at: '2026-12-20T00:00:00Z' }, { bookId: 'b', at: 'x' }, 3, { bookId: 'a', at: '2026-12-21T00:00:00Z' }, { bookId: 'c', at: '2026-12-20T05:00:00Z' }]))
    expect(seen).toHaveLength(3)
    expect(seenWalkIds(seen)).toEqual(['a', 'c'])
    expect(parseWalkSeen('{bad')).toEqual([])
  })
  it('그림 산책 화면은 읽기 기록(play_book_reads) 경로를 부르지 않는다 — 읽은 책·낱말·들은 시간 0', () => {
    const source = readFileSync(join(__dirname, '../../../components/kids/PlayPictureWalk.tsx'), 'utf8').replace(/^\s*\/\/.*$/gm, '')
    expect(source).not.toMatch(/recordTodayBookRead|recordListenOnly|today-book-actions|play_book_reads|speechSynthesis/)
    // 기록이 없으니 읽은 양 계산에는 나타날 수 없다.
    expect(readingTotals([])).toEqual({ books: 0, rereads: 0, byWay: { alone: 0, together: 0, aloud: 0 }, words: 0, listenedSeconds: 0 })
    expect(readShelfIds([])).toEqual([])
  })
})

describe('walksFirst — 개발 확인용 앞세우기(10차)', () => {
  const w = (id: string) => ({ id }) as unknown as PictureWalkBook
  const all = [w('a'), w('b'), w('c'), w('d'), w('e')]
  it('지정한 책을 그 순서대로 앞에, 나머지 순서는 그대로', () => {
    expect(walksFirst(all, ['e', 'c']).map(x => x.id)).toEqual(['e', 'c', 'a', 'b', 'd'])
  })
  it('없는 id 는 무시하고, 빈 목록이면 그대로', () => {
    expect(walksFirst(all, ['zz']).map(x => x.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(walksFirst(all, []).map(x => x.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})
