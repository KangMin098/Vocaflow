// apps/web/src/lib/play-factory/__tests__/guide-words.test.ts
import { describe, expect, it } from 'vitest'
import { englishOutsideIsland, englishTokens, gatedStoryWords, storyWordLookups } from '../guide-words'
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

describe('englishTokens — 굽은 따옴표 · 줄임꼴 풀기', () => {
  it('굽은 따옴표도 곧은 따옴표와 같다(don’t 가 don·t 로 갈라지지 않는다)', () => {
    expect(englishTokens('I don’t see. It‘s a cat. Itʼs red.')).toEqual(englishTokens("I don't see. It's a cat. It's red."))
    expect(englishTokens('I don’t see.')).toEqual(['i', 'do', 'not', 'see'])
  })
  it('섬 범위 판정은 줄임꼴의 부분마다, 사유는 글의 겉 낱말로 — can’t 는 not 이 섬 밖이라 겉 낱말 그대로', () => {
    expect(englishOutsideIsland('I can’t see.', 1)).toEqual(["can't"])
    expect(englishOutsideIsland("It's red.", 1)).toEqual([])
    expect(englishOutsideIsland('It’s red.', 1)).toEqual([])
    expect(englishOutsideIsland("Let's count.", 1, ['let', 'us'])).toEqual(['count'])
  })
})
