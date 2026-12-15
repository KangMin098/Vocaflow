// apps/web/src/lib/play-factory/__tests__/guide-words.test.ts
import { describe, expect, it } from 'vitest'
import { englishOutsideIsland, gatedStoryWords, storyWordLookups } from '../guide-words'
import { islandEnglishCheck, type PlayGuidePack } from '../guide-pack'

describe('story-word inflection matching', () => {
  it('book plural matches kid_core base (legs ↔ leg, crayons ↔ crayon, puppies ↔ puppy, boxes ↔ box)', () => {
    const gated = new Set(['leg', 'crayon', 'puppy', 'box'])
    expect(gatedStoryWords(['legs', 'crayons', 'puppies', 'boxes', 'tables'], gated)).toEqual(['legs', 'crayons', 'puppies', 'boxes'])
  })
  it('lookups include the base forms', () => expect(storyWordLookups(['legs', 'puppies'])).toEqual(expect.arrayContaining(['legs', 'leg', 'puppies', 'puppy'])))
  it('guide English accepts both singular and plural of a gated plural book word', () => {
    expect(englishOutsideIsland('How many legs? One leg.', 1, ['legs'])).toEqual([])
  })
  it('islandEnglishCheck no longer blocks story_word_ungated for inflected gated words', () => {
    const g = { island: 1, moments: { open: { en: 'How many legs?' } } } as unknown as PlayGuidePack
    const r = islandEnglishCheck(g, ['legs'], gatedStoryWords(['legs'], new Set(['leg'])))
    expect(r.blocking).toEqual([])
  })
})
