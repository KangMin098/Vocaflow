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

describe('checkBookBundle — 글 없는 책(판 7 wordless)', () => {
  const blank = { pageCount: 5, bookTexts: ['', '', '', '', ''], allowed: new Set(['dog', 'ball', 'red', 'boy', 'cat', 'bed', 'a', 'the', 'is', 'i', 'see', 'has', 'on', 'big']), hasApprovedEdition: false }
  const wordless = {
    version: 1 as const,
    scenes: [
      { illustration: 0, describe_en: 'A boy has a red ball.', words: ['boy', 'ball'] },
      { illustration: 1, describe_en: 'A big dog sees the ball.', words: ['dog'] },
      { illustration: 2, describe_en: 'A cat is on the bed.', words: ['cat', 'bed'] },
    ],
    judged: { kind: 'ai_review' as const, ai_model: 'claude-opus-5.5', images_viewed: true as const, at: '2026-12-17T00:00:00Z' },
  }
  const w: PlayBookBundleElements = {
    ...good,
    opening: { illustration: 1, word: 'dog' },
    words: ['boy', 'ball', 'dog', 'cat'],
    questions: [{ prompt_ko: '공은 누가 가졌나요?', choices: [0, 2], answer: 0 }, { prompt_ko: '침대 위에 누가 있나요?', choices: [1, 2], answer: 1 }],
    talk_card: { question_ko: '무엇이 보이니?', answer_en: 'I see a big dog.' },
    wordless,
  }
  it('passes with scene descriptions as word evidence', () => {
    expect(checkBookBundle(w, blank)).toEqual({ passed: true, issues: [] })
  })
  it('without wordless the same bundle fails on a blank book (old contract unchanged)', () => {
    const { wordless: _x, ...old } = w
    void _x
    expect(checkBookBundle(old, blank).passed).toBe(false)
  })
  it('rejects words that are not pointable scene words, and opening word outside its scene', () => {
    const r = checkBookBundle({ ...w, words: ['boy', 'ball', 'red'], opening: { illustration: 0, word: 'dog' } }, blank)
    expect(r.issues.join()).toContain('"red" 는 그림에서 가리킬 낱말')
    expect(r.issues.join()).toContain('"dog" 는 삽화 0 그림 설명에 없다')
  })
  it('rejects questions on undescribed pictures, bad scenes and missing judgement', () => {
    const r = checkBookBundle({ ...w, questions: [{ prompt_ko: '어디 있나요?', choices: [3, 0], answer: 1 }, w.questions[1]], wordless: { ...wordless, scenes: [...wordless.scenes, { illustration: 2, describe_en: 'x', words: ['moon'] }], judged: { ...wordless.judged, images_viewed: false as unknown as true } } }, blank)
    const s = r.issues.join('|')
    expect(s).toContain('그림 설명 없는 삽화 3')
    expect(s).toContain('삽화 2 중복')
    expect(s).toContain('영어 설명 3~160자')
    expect(s).toContain('설명에 없는 낱말 moon')
    expect(s).toContain('판정 기록')
  })
  it('refuses wordless on a book that has page text', () => {
    expect(checkBookBundle(w, { ...blank, bookTexts: ['A dog.', 'A cat.', '', '', ''] }).issues).toContain('글 없는 책: 쪽 글이 있는 책에는 wordless 를 쓰지 않는다')
  })
  it('a single credit page still counts as wordless', () => {
    expect(checkBookBundle(w, { ...blank, bookTexts: ["Dog's Day Author: X", '', '', '', ''] })).toEqual({ passed: true, issues: [] })
  })
})
