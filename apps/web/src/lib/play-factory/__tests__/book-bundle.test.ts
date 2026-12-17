// apps/web/src/lib/play-factory/__tests__/book-bundle.test.ts
import { describe, expect, it } from 'vitest'
import { bundleTemplate, checkBookBundle, type PlayBookBundleElements } from '../book-bundle'
import { bundleSha256 } from '../book-bundle-hash'

const ctx = { pageCount: 5, bookTexts: ['The sun is up.', 'Red rain and a big cat.', 'The cats run.', 'A big red sun.', 'The rain is up.'], allowed: new Set(['sun', 'red', 'rain', 'cat', 'big', 'the', 'is', 'a', 'i', 'see', 'up']), hasApprovedEdition: false }
const good: PlayBookBundleElements = {
  ...bundleTemplate(),
  opening: { illustration: 0, word: 'sun' },
  words: ['sun', 'rain', 'cat'],
  questions: [{ prompt_ko: '누가 달렸나요?', choices: [2, 3], answer: 0 }, { prompt_ko: '무엇이 내렸나요?', choices: [1, 4, 0], answer: 1 }],
  try: { kind: 'repeat', note_ko: '그림을 보며 따라 말해요' },
  home_mission_ko: '집에서 빨간 물건을 찾아요',
  talk_card: { question_ko: '무엇을 보았니?', answer_en: 'I see a cat.' },
}

describe('checkBookBundle', () => {
  it('passes a complete bundle (plural in book counts)', () => {
    expect(checkBookBundle(good, ctx)).toEqual({ passed: true, issues: [] })
  })
  it('rejects words not in the book or out of Play range', () => {
    const r = checkBookBundle({ ...good, words: ['sun', 'moon', 'cat'] }, ctx)
    expect(r.passed).toBe(false)
    expect(r.issues.join()).toContain('"moon" 는 책에 없는')
  })
  it('rejects bad question choices and edition without approval', () => {
    const r = checkBookBundle({ ...good, story: { source: 'edition' }, questions: [{ prompt_ko: '질문입니다', choices: [9, 9], answer: 3 }] }, ctx)
    expect(r.issues.join()).toMatch(/2~3개/)
    expect(r.issues.join()).toMatch(/승인된 판/)
    expect(r.issues.join()).toMatch(/정답 위치/)
  })
  it('flags an opening word missing from its own page', () => {
    const r = checkBookBundle({ ...good, opening: { illustration: 2, word: 'sun' } }, ctx)
    expect(r.issues).toEqual(['여는 장면: "sun" 는 삽화 2 쪽 글에 없다'])
  })
  it('flags question choices on pages without text', () => {
    const c = { ...ctx, bookTexts: ['The sun is up.', 'Red rain and a big cat.', 'The cats run.', '  ', ''] }
    const r = checkBookBundle(good, c)
    expect(r.issues).toEqual(['이해 질문 1: 글 빈 쪽 삽화 3', '이해 질문 2: 글 빈 쪽 삽화 4'])
  })
  it('flags talk card words outside the range', () => {
    expect(checkBookBundle({ ...good, talk_card: { question_ko: '무엇을 보았니?', answer_en: 'I see an elephant.' } }, ctx).issues.join()).toContain('elephant')
  })
  it('accepts story words that passed the gate (inflection matched), but only in the words check', () => {
    const c = { ...ctx, bookTexts: [...ctx.bookTexts, 'Two giraffes and a crow eat mangoes.'] }
    const w = { ...good, words: ['mango', 'giraffe', 'crow'] }
    const before = checkBookBundle(w, c)
    expect(before.issues.filter((i) => i.includes('Play 범위 밖'))).toHaveLength(3)
    expect(checkBookBundle(w, { ...c, storyWords: ['mangoes', 'giraffes', 'crow'] })).toEqual({ passed: true, issues: [] })
    // 관문 통과 낱말이라도 책에 없으면 막는다 · 대화 카드·여는 장면은 그대로 Play 범위
    const off = checkBookBundle({ ...w, words: ['mango', 'giraffe', 'lion'], opening: { illustration: 1, word: 'crow' } }, { ...c, storyWords: ['mangoes', 'giraffes', 'crow', 'lion'] })
    expect(off.issues.join()).toContain('"lion" 는 책에 없는')
    expect(off.issues.join()).toContain('여는 장면: "crow" 는 Play 범위 밖')
    expect(checkBookBundle({ ...w, words: ['mango', 'giraffe', 'eat'] }, { ...c, storyWords: ['mangoes', 'giraffes'] }).issues.join()).toContain('"eat" 는 Play 범위 밖')
  })
  it('hash ignores key order', () => {
    const { talk_card, ...rest } = good
    const reordered = JSON.parse(JSON.stringify({ talk_card, ...rest }))
    expect(bundleSha256(reordered)).toBe(bundleSha256(good))
  })
})
