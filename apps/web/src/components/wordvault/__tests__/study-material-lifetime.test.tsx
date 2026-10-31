// apps/web/src/components/wordvault/__tests__/study-material-lifetime.test.tsx
import { describe, expect, it } from 'vitest'
import { studyMaterialScope } from '../study-material-scope'
import type { WordItem } from '../types'

const harbor: WordItem = { id: 1, word: 'harbor', pos: 'n.', meaning: '항구', exampleEn: 'The ship entered the harbor.', level: 'B1', levelClass: 'b', mastery: 1, lastDays: 0, nextDays: 0 }
const apple: WordItem = { ...harbor, id: 2, word: 'apple', meaning: '사과', exampleEn: 'An apple lay on the desk.' }

describe('ordered lexical material identity', () => {
  it('equivalent value copies and changed SRS statistics retain the same lifetime', () => {
    const initial = studyMaterialScope([harbor, apple], ['viewer-a', 'study'])
    expect(studyMaterialScope([{ ...harbor }, { ...apple }], ['viewer-a', 'study'])).toBe(initial)
    expect(studyMaterialScope([{ ...harbor, mastery: 5, lastDays: 7, nextDays: 20, level: 'C1', levelClass: 'c' }, apple], ['viewer-a', 'study'])).toBe(initial)
  })
  it.each([
    { id: 99 }, { word: 'port' }, { meaning: '피난처' }, { exampleEn: 'The harbor was quiet.' }, { pos: 'v.' },
  ])('a lexical revision starts a new lifetime: %j', (revision) => {
    expect(studyMaterialScope([{ ...harbor, ...revision }])).not.toBe(studyMaterialScope([harbor]))
  })
  it('reorder, replacement, shorter and empty lists each invalidate the earlier scope', () => {
    const original = studyMaterialScope([harbor, apple])
    for (const words of [[apple, harbor], [apple], [harbor], []]) expect(studyMaterialScope(words)).not.toBe(original)
  })
  it('viewer, source, mode and return context changes do not share completion state', () => {
    const original = ['viewer-a', 'study', '/wordvault/browse?filter=text%3Aa', 'source-a']
    const initial = studyMaterialScope([harbor], original)
    for (const context of [
      ['viewer-b', ...original.slice(1)], ['viewer-a', 'review', ...original.slice(2)],
      ['viewer-a', 'study', '/wordvault', 'source-a'], ['viewer-a', 'study', original[2], 'source-b'],
    ]) expect(studyMaterialScope([harbor], context)).not.toBe(initial)
  })
})
