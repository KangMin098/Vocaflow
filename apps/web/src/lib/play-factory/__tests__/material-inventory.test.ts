// apps/web/src/lib/play-factory/__tests__/material-inventory.test.ts
import { describe, expect, it } from 'vitest'
import { aggregateMaterialInventory } from '../material-inventory'
import { bundleMaterials, checkBookMaterials } from '../book-bundle'
import { MIN_INVENTORY } from '@/lib/play-content/motto'

const q = { promptAudio: '/q.wav', choices: [{ image: '/a.webp', imageAlt: 'a' }, { image: '/b.webp', imageAlt: 'b' }], answer: '/a.webp' }
const today = { narration: [{ page: 1, audio: '/n.wav' }], page_words: [{ page: 1, text: 'A cat.', words: ['cat'] }], motto_questions: [q, q, q] }
const central = { ...today, retell: [0, 1, 2].map(i => ({ image: `/r${i}.webp`, imageAlt: 'r', keywords: ['cat'] })), patterns: [{ frame: 'I see a ___.', slot: ['cat', 'dog'] }], allowed_sentences: ['I see a cat.', 'I see a dog.'], guardian: { talkKo: '무엇을 봤니?' } }

describe('book materials check', () => {
  it('accepts absent optional keys and valid materials', () => {
    expect(checkBookMaterials({}, 3)).toEqual([])
    expect(checkBookMaterials({ ...central, level: 2 }, 3)).toEqual([])
  })
  it('rejects bad level, readalong narration, broken questions, patterns and retell', () => {
    const issues = checkBookMaterials({ level: 9, narration: [{ page: 1, audio: 'https://storyweaver.org.in/readalong/1.mp3' }], motto_questions: [q, q, { ...q, answer: '/z.webp' }], patterns: [{ frame: 'no blank', slot: ['x'] }], retell: [] }, 3).join('|')
    expect(issues).toMatch(/level/)
    expect(issues).toMatch(/Readalong/)
    expect(issues).toMatch(/정답이 선택지에 없다/)
    expect(issues).toMatch(/문형/)
    expect(issues).toMatch(/다시 말하기/)
  })
  it('reads narration and page_words pages from 1 to pageCount (not illustration index)', () => {
    expect(checkBookMaterials({ narration: [{ page: 3, audio: '/n.wav' }], page_words: [{ page: 3, text: 'A cat.', words: ['cat'] }] }, 3)).toEqual([])
    const zero = checkBookMaterials({ narration: [{ page: 0, audio: '/n.wav' }], page_words: [{ page: 0, text: 'A cat.', words: ['cat'] }] }, 3).join('|')
    expect(zero).toMatch(/낭독 소리/)
    expect(zero).toMatch(/쪽별 글/)
    expect(checkBookMaterials({ page_words: [{ page: 4, text: 'A cat.', words: ['cat'] }] }, 3)).toEqual(['쪽별 글: 쪽 번호·글·낱말 목록'])
  })
  it('maps motto_questions to the shared questions slot', () => {
    expect(bundleMaterials({ motto_questions: [q], level: 1 })).toMatchObject({ questions: [q], level: 1 })
  })
})

describe('material inventory', () => {
  it('counts per level vs minimum, latest revision only, skipping rejected and unleveled', () => {
    const inv = aggregateMaterialInventory([
      { book_id: 'b1', revision: 1, status: 'draft', elements: { level: 1, ...today } },
      { book_id: 'b1', revision: 2, status: 'approved', elements: { level: 1, ...central } },
      { book_id: 'b2', revision: 1, status: 'approved', elements: { level: 1, ...today } },
      { book_id: 'b3', revision: 1, status: 'rejected', elements: { level: 1, ...central } },
      { book_id: 'b4', revision: 1, status: 'approved', elements: { ...central } },
    ])
    const one = inv.levels.find(l => l.level === 1)!
    expect(one.counts).toEqual({ central: 1, today: 2, listenSets: 2, outputTasks: 6 })
    expect(one.shortage).toEqual(['central', 'today', 'listenSets', 'outputTasks'])
    expect(inv.unleveled).toBe(1)
    expect(inv.levels).toHaveLength(6)
    expect(inv.minimum).toEqual(MIN_INVENTORY)
  })
  it('clears shortage once the minimum is met', () => {
    const rows = Array.from({ length: 45 }, (_, i) => ({ book_id: `b${i}`, revision: 1, status: 'approved', elements: { level: 3, ...central } }))
    expect(aggregateMaterialInventory(rows).levels.find(l => l.level === 3)!.shortage).toEqual([])
  })
})
