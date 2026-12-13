// apps/web/src/lib/play-factory/__tests__/book-workbench.test.ts
import { describe, expect, it } from 'vitest'

import { planFor, reviewBookForPlay, type BookCurationInput } from '../book-curation'
import { draftEdition, draftLine, pointCandidates } from '../book-workbench'

const base: BookCurationInput = {
  title: 'The Race', license: 'CC BY 4.0', ageBand: 'kids', vLevel: 2, publisher: 'Pratham Books', swLevel: '1', emergent: false,
  categories: ['Animal Stories', 'Fiction'], pageTexts: ['Lucky the dog runs.', 'Lucky wins the race.'],
}

describe('reviewBookForPlay', () => {
  it('proceeds with a clean Pratham book and plans a Play edition for SW level 1 above V1', () => {
    const r = reviewBookForPlay(base)
    expect(r).toMatchObject({ verdict: 'proceed', plan: 'play_edition', riskWords: [], communityBook: false })
  })

  it('excludes community books created by children and books with several risk signals (2026-12-13 bank)', () => {
    const community = reviewBookForPlay({ ...base, publisher: 'StoryWeaver Community', swLevel: '4', categories: ['Created by Children', 'Fantasy'], pageTexts: ['The king smiled.'] })
    expect(community.verdict).toBe('exclude')
    expect(community.plan).toBe('picture_walk')
    const violent = reviewBookForPlay({ ...base, pageTexts: ['He reached for the gun.', 'Blood was on the grass. Many died in the war.'] })
    expect(violent.verdict).toBe('exclude')
    expect(violent.riskWords).toEqual(['blood', 'death', 'gun', 'war'])
    expect(reviewBookForPlay({ ...base, categories: ['Scary'] }).verdict).toBe('exclude')
  })

  it('asks for a content check on one risk word, an unreviewed age band or an uncategorised community book', () => {
    expect(reviewBookForPlay({ ...base, pageTexts: ['The plants were dead without water.'] })).toMatchObject({ verdict: 'check', riskWords: ['death'] })
    expect(reviewBookForPlay({ ...base, ageBand: null }).verdict).toBe('check')
    expect(reviewBookForPlay({ ...base, publisher: 'StoryWeaver Community', categories: ['Fantasy'] }).verdict).toBe('check')
  })

  it('does not read "war" inside other words or "die" inside "diet"', () => {
    expect(reviewBookForPlay({ ...base, pageTexts: ['A warm diet of award winning food.'] }).riskWords).toEqual([])
  })

  it('finds in-book learning pages (make-it, fact box, draw) as bundle material', () => {
    const r = reviewBookForPlay({ ...base, pageTexts: ['Akku was angry.', '10 Things to Do If You Feel ANGRY like Akku: 1. Laugh', 'MEET THE LIGHT-MAKERS Did you know…', 'Here’s how to make a butterfly rest station'] })
    expect(r.learningPages).toEqual([1, 2, 3])
    expect(r.reasons.some(x => x.includes('2·3·4쪽'))).toBe(true)
  })

  it('blocks adaptation licences only when the book needs an edition', () => {
    expect(reviewBookForPlay({ ...base, license: 'CC BY-NC 4.0' }).verdict).toBe('exclude')
    expect(reviewBookForPlay({ ...base, license: 'CC BY-SA 4.0', emergent: true }).verdict).toBe('proceed')
  })

  it('judges books from other picture-book sources by V level and blocks those without page pictures', () => {
    const dash = { ...base, source: 'book_dash', publisher: 'Book Dash', swLevel: null, pageTexts: [], pageImages: 0 }
    const r = reviewBookForPlay({ ...dash, vLevel: 1 })
    expect(r).toMatchObject({ verdict: 'proceed', plan: 'original', communityBook: false })
    // 입고기가 쪽 그림을 내게 된 뒤(2026-12-13) 그림 없는 옛 입고본은 「다시 입고」
    expect(r.blocker).toContain('다시 입고')
    expect(reviewBookForPlay({ ...dash, source: 'bloom', vLevel: 1 }).blocker).toContain('글만 저장')
    expect(reviewBookForPlay({ ...dash, vLevel: 2 }).plan).toBe('play_edition')
    expect(reviewBookForPlay({ ...dash, vLevel: 5 }).plan).toBe('picture_walk')
    expect(reviewBookForPlay({ ...base, source: 'storyweaver', pageImages: 2 }).blocker).toBeNull()
    expect(reviewBookForPlay({ ...base, source: 'storyweaver', pageImages: 0 }).blocker).toContain('다시 입고')
  })

  it('maps StoryWeaver levels to the Play plan', () => {
    expect(planFor({ emergent: true, swLevel: null, vLevel: 2 })).toBe('original')
    expect(planFor({ emergent: false, swLevel: '1', vLevel: 1 })).toBe('original')
    expect(planFor({ emergent: false, swLevel: '2', vLevel: 2 })).toBe('play_edition')
    expect(planFor({ emergent: false, swLevel: '4', vLevel: 3 })).toBe('picture_walk')
  })
})

describe('book workbench drafts', () => {
  const allowed = new Set(['dog', 'cat', 'run', 'the', 'sun', 'big', 'and', 'see', 'is'])

  it('picks pointable in-scope words, unit words first, as base forms', () => {
    expect(pointCandidates('The dogs and the cat run under the big sun.', allowed, ['sun'])).toEqual(['sun', 'dog', 'cat', 'run', 'big'])
    expect(pointCandidates('Is it there?', allowed, [])).toEqual([])
  })

  it('writes draft lines only from the chosen words', () => {
    expect(draftLine('picture_walk', ['dog'])).toBe('Where is the dog?')
    expect(draftLine('play_edition', ['dog', 'cat'])).toBe('I see a dog and a cat.')
    expect(draftLine('play_edition', [])).toBe('')
  })

  it('drafts an edition from pages with candidates, keeping original illustration numbers and a page cap', () => {
    const pages = [{ illustration: 0, candidates: ['dog'] }, { illustration: 1, candidates: [] }, ...Array.from({ length: 10 }, (_, i) => ({ illustration: i + 2, candidates: ['cat', 'sun'] }))]
    const d = draftEdition({ bookId: 'b', title: 'T', unit: 'animals', kind: 'picture_walk', pages })
    expect(d.pages).toHaveLength(8)
    expect(d.pages[0]).toEqual({ illustration: 0, text: 'Where is the dog?', point: ['dog'] })
    expect(d.pages.map(p => p.illustration)).not.toContain(1)
    expect(draftEdition({ bookId: 'b', title: 'T', unit: 'animals', kind: 'play_edition', pages }).pages[1].point).toEqual(['cat', 'sun'])
  })
})
