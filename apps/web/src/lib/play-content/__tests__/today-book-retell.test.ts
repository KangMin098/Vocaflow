// apps/web/src/lib/play-content/__tests__/today-book-retell.test.ts
// 보완 10.3 다시 말하기 — 섬별 걸음(retellStepsFor) · 그림 재료 검사(들여온 책 http 그림 허용) · 낱말 타일 틀 · 꾸러미 → 오늘의 책 매핑.
import { describe, expect, it } from 'vitest'
import { retellStepsFor, retellWriteFrame, validRetellScenes, type TodayBook } from '../book-reads'
import { bundleToTodayBook, retellMaterials, type ShelfBook, type ShelfBundleRow } from '../today-book-shelf'
import { validWriteFrame } from '@/components/kids/contracts'

const retell = [
  { image: 'https://cdn.example.org/book/p1.jpg', imageAlt: 'Pip finds cash', keywords: ['Pip', 'cash'] },
  { image: 'https://cdn.example.org/book/p2.jpg', imageAlt: 'Pip goes to the shop', keywords: ['shop'] },
  { image: 'https://cdn.example.org/book/p3.jpg', imageAlt: 'Pip sees a ship', keywords: ['ship', 'wish'] },
]
const patterns = [{ frame: 'The shop has ___.', slot: ['a ship', 'fish', 'cake'] }]
const allowedSentences = ['The shop has a ship.', 'The shop has fish.', 'The shop has cake.', 'Pip is shy.', 'Pip has cash.']
const full: Pick<TodayBook, 'retell' | 'patterns' | 'allowedSentences'> = { retell, patterns, allowedSentences }

describe('retellStepsFor — 섬별 걸음', () => {
  it('island 6 (구간 라 · 열린 바다는 6 으로 온다) → order · say · write', () => {
    expect(retellStepsFor(full, 6, 'today')).toEqual(['order', 'say', 'write'])
    expect(retellStepsFor(full, 7, 'today')).toEqual(['order', 'say', 'write'])
  })
  it('island 5 → order only', () => {
    expect(retellStepsFor(full, 5, 'today')).toEqual(['order'])
  })
  it.each([1, 2, 3, 4])('island %i → none', island => {
    expect(retellStepsFor(full, island, 'today')).toEqual([])
  })
  it('unknown island → none', () => {
    expect(retellStepsFor(full, undefined, 'today')).toEqual([])
    expect(retellStepsFor(full, null, 'today')).toEqual([])
    expect(retellStepsFor(full, Number.NaN, 'today')).toEqual([])
  })
  it.each(['more', 'shelf'] as const)('source %s → none even on island 6', source => {
    expect(retellStepsFor(full, 6, source)).toEqual([])
  })
  it('drops steps whose materials are missing', () => {
    expect(retellStepsFor({ ...full, retell: undefined }, 6, 'today')).toEqual(['write'])
    expect(retellStepsFor({ ...full, patterns: undefined }, 6, 'today')).toEqual(['order', 'say'])
    expect(retellStepsFor({ ...full, allowedSentences: ['Pip is shy.'] }, 6, 'today')).toEqual(['order', 'say'])
    expect(retellStepsFor({ retell: undefined }, 5, 'today')).toEqual([])
    expect(retellStepsFor({}, 6, 'today')).toEqual([])
  })
})

describe('validRetellScenes — 들여온 책 그림(http·https)도 받는다', () => {
  it('accepts three distinct http(s) or /kids/media pictures with alt and English keywords', () => {
    expect(validRetellScenes(retell)).toBe(true)
    expect(validRetellScenes(retell.map((scene, i) => ({ ...scene, image: `/kids/media/books/r${i}.webp` })))).toBe(true)
    expect(validRetellScenes(retell.map((scene, i) => ({ ...scene, image: `http://cdn.example.org/r${i}.png` })))).toBe(true)
  })
  it('refuses wrong count, repeated pictures, other schemes, empty alt, empty or non-English keywords', () => {
    expect(validRetellScenes(retell.slice(0, 2))).toBe(false)
    expect(validRetellScenes([retell[0], retell[0], retell[2]])).toBe(false)
    expect(validRetellScenes([{ ...retell[0], image: 'javascript:alert(1)' }, retell[1], retell[2]])).toBe(false)
    expect(validRetellScenes([{ ...retell[0], image: 'data:image/png;base64,AAAA' }, retell[1], retell[2]])).toBe(false)
    expect(validRetellScenes([{ ...retell[0], imageAlt: ' ' }, retell[1], retell[2]])).toBe(false)
    expect(validRetellScenes([{ ...retell[0], keywords: [] }, retell[1], retell[2]])).toBe(false)
    expect(validRetellScenes([{ ...retell[0], keywords: ['고양이'] }, retell[1], retell[2]])).toBe(false)
    expect(validRetellScenes(undefined)).toBe(false)
  })
})

describe('retellWriteFrame — 낱말 타일(WriteFrame) 한 문장', () => {
  it('picks the first allowed sentence that fits the frame, shuffled deterministically, and passes validWriteFrame', () => {
    const frame = retellWriteFrame(full)!
    expect(frame).toEqual({ frame: 'The shop has ___.', pieces: ['The', 'shop', 'has', 'a', 'ship.'], shown: [1, 3, 0, 2, 4], allowed: ['The shop has a ship.'] })
    expect(frame.shown).not.toEqual([0, 1, 2, 3, 4])
    expect(validWriteFrame({ id: 'w', kind: 'write-frame', instruction: '', instructionAudio: '', ...frame })).toBe(true)
  })
  it('null when no sentence fits the frame or the sentence is too short/long', () => {
    expect(retellWriteFrame({ patterns, allowedSentences: ['Pip is shy.'] })).toBeNull()
    expect(retellWriteFrame({ patterns: [{ frame: 'I ___.', slot: ['go'] }], allowedSentences: ['I go.'] })).toBeNull()
    expect(retellWriteFrame({ patterns: [{ frame: 'no blank', slot: ['x'] }], allowedSentences })).toBeNull()
    expect(retellWriteFrame({})).toBeNull()
  })
})

describe('꾸러미 → 오늘의 책 매핑(읽기 매핑만)', () => {
  const q = (answer: string) => ({ promptAudio: '/a/q.wav', prompt: 'Which?', choices: [{ image: answer, imageAlt: 'a' }, { image: '/x/other.webp', imageAlt: 'b' }], answer })
  const book: ShelfBook = { id: 'b1', title: 'Cat Book', illustrations: [{ idx: 0, url: 'https://cdn.example.org/book/p1.jpg', alt: 'a cat' }, { idx: 1, url: 'https://cdn.example.org/book/p2.jpg', alt: 'cat running' }] }
  const elements = (over: Record<string, unknown> = {}) => ({
    level: 6,
    narration: [{ page: 1, audio: '/a/p1.wav' }, { page: 2, audio: '/a/p2.wav' }],
    page_words: [{ page: 1, text: 'A cat.', words: ['cat'] }, { page: 2, text: 'The cat runs.', words: ['cat'] }],
    motto_questions: [q('/i/1.webp'), q('/i/2.webp'), q('/i/1.webp')],
    ...over,
  })
  const row = (over: Record<string, unknown> = {}): ShelfBundleRow => ({ book_id: 'b1', status: 'approved', elements: elements(over) })

  it('carries retell · patterns · allowed_sentences into TodayBook (snapshot of the mapped fields)', () => {
    const mapped = bundleToTodayBook(row({ retell, patterns, allowed_sentences: allowedSentences }), book)!
    expect({ retell: mapped.retell, patterns: mapped.patterns, allowedSentences: mapped.allowedSentences }).toMatchInlineSnapshot(`
      {
        "allowedSentences": [
          "The shop has a ship.",
          "The shop has fish.",
          "The shop has cake.",
          "Pip is shy.",
          "Pip has cash.",
        ],
        "patterns": [
          {
            "frame": "The shop has ___.",
            "slot": [
              "a ship",
              "fish",
              "cake",
            ],
          },
        ],
        "retell": [
          {
            "image": "https://cdn.example.org/book/p1.jpg",
            "imageAlt": "Pip finds cash",
            "keywords": [
              "Pip",
              "cash",
            ],
          },
          {
            "image": "https://cdn.example.org/book/p2.jpg",
            "imageAlt": "Pip goes to the shop",
            "keywords": [
              "shop",
            ],
          },
          {
            "image": "https://cdn.example.org/book/p3.jpg",
            "imageAlt": "Pip sees a ship",
            "keywords": [
              "ship",
              "wish",
            ],
          },
        ],
      }
    `)
    expect(retellStepsFor(mapped, 6, 'today')).toEqual(['order', 'say', 'write'])
  })

  it('without the materials the book is unchanged (no new keys) and still a today book', () => {
    const mapped = bundleToTodayBook(row(), book)!
    expect(mapped).not.toBeNull()
    expect('retell' in mapped || 'patterns' in mapped || 'allowedSentences' in mapped).toBe(false)
  })

  it('drops malformed fields only — the book itself is still mapped', () => {
    const bad = bundleToTodayBook(row({ retell: retell.slice(0, 2), patterns: [{ frame: 'no blank', slot: [] }], allowed_sentences: [3, ''] }), book)!
    expect(bad).not.toBeNull()
    expect(bad.retell).toBeUndefined()
    expect(bad.patterns).toBeUndefined()
    expect(bad.allowedSentences).toBeUndefined()
    // 문형이 없으면 허용 문장도 옮기지 않는다(쓸 곳이 없다)
    expect(retellMaterials({ allowed_sentences: allowedSentences })).toEqual({})
  })

  it('extra keys on retell scenes are not carried to the child surface', () => {
    const mapped = bundleToTodayBook(row({ retell: retell.map(scene => ({ ...scene, reviewerNote: 'private' })) }), book)!
    expect(JSON.stringify(mapped.retell)).not.toMatch(/private/)
  })
})
