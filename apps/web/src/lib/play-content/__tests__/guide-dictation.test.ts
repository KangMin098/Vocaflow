// apps/web/src/lib/play-content/__tests__/guide-dictation.test.ts
import { describe, expect, it } from 'vitest'
import { blankIndex, dictationAssisted, dictationPage, dictationTask, judgeDictation, shuffled, wordsOf } from '../guide-dictation'
import { guideGrowthReceipts, emptyMoments } from '../guide-moments'

const pages = [
  { text: 'Ammachi builds machines. She likes to make things every day.', audio: 'a.mp3' },
  { text: 'The loom goes clack clack.', audio: 'b.mp3' },
  { text: 'Look at the big red bag.', audio: null },
  { text: 'I see a cat.', audio: 'c.mp3' },
]

describe('guide dictation (stage E)', () => {
  it('picks the shortest one-sentence narrated page of 3–7 words', () => {
    expect(dictationPage(pages)).toBe(3)
    expect(dictationPage([{ text: 'Hi.', audio: 'x' }])).toBe(-1)
  })
  it('blanks the longest word and shuffles deterministically, never in the original order', () => {
    expect(blankIndex(wordsOf('The loom goes clack clack.'))).toBe(4)
    const words = ['a', 'b', 'c']
    expect(shuffled(words, 's')).toEqual(shuffled(words, 's'))
    expect(shuffled(words, 's')).not.toEqual(words)
  })
  it('builds three tasks whose answers are only mixed into the tiles', () => {
    const fill = dictationTask('fill-blank', pages, 1, 'book')!
    expect(fill.tiles).toHaveLength(3)
    expect(fill.tiles).toContain('clack')
    expect(fill.shown.filter(w => w === null)).toHaveLength(1)
    const write = dictationTask('write-word', pages, 1, 'book')!
    expect([...write.tiles].sort().join('')).toBe('acckl')
    const build = dictationTask('build-sentence', pages, 1, 'book')!
    expect([...build.tiles].sort()).toEqual(['The', 'clack', 'clack', 'goes', 'loom'].sort())
    expect(build.shown.every(w => w === null)).toBe(true)
  })
  it('judges on the server text, ignoring case', () => {
    const text = 'The loom goes clack clack.'
    expect(judgeDictation('fill-blank', text, ['Clack'])).toBe(true)
    expect(judgeDictation('fill-blank', text, ['loom'])).toBe(false)
    expect(judgeDictation('write-word', text, ['c', 'l', 'a', 'c', 'k'])).toBe(true)
    expect(judgeDictation('build-sentence', text, ['the', 'loom', 'goes', 'clack', 'clack'])).toBe(true)
    expect(judgeDictation('build-sentence', text, ['loom', 'the', 'goes', 'clack', 'clack'])).toBe(false)
  })
  it('counts the first hearing and one replay as unassisted, more as assisted', () => {
    expect(dictationAssisted(0)).toBe(false)
    expect(dictationAssisted(1)).toBe(false)
    expect(dictationAssisted(2)).toBe(true)
  })
  it('adds a writing receipt whose independence follows the replay rule, not the check', () => {
    const m = emptyMoments(1)
    m.check = { method: 'count', firstResponse: ['3'], correct: true, assisted: true, independent: false, unseen: true, island: 3 }
    m.dictation = { kind: 'build-sentence', page: 1, firstResponse: [], correct: true, assisted: false, replays: 1 }
    const receipts = guideGrowthReceipts([{ childId: 'c', bookId: 'b', readAt: '2026-12-15T01:00:00.000Z', moments: m }])
    const d = receipts.find(r => r.activityId?.endsWith(':dictation'))!
    expect(d.kind).toBe('sentence-build')
    expect(d.independent).toBe(true)
    expect(d.stair).toBe(3)
  })
})
