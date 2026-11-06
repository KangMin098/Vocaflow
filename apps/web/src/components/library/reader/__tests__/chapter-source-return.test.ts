// apps/web/src/components/library/reader/__tests__/chapter-source-return.test.ts
import { describe, expect, it, vi } from 'vitest'
import { chapterSourceAction, chapterSourceIdentity, nextChapterQuizRequest, visibleChapterSourceAnchor } from '../ChapterLevelWords'
import { anchorAfterTake, anchorAfterMoved, contentHash, visibleReaderAnchor } from '@/lib/scriptquiz/reader-anchor'

const sentences = [{ id: 7, text: 'The harbor was quiet.' }, { id: 12, text: 'A boat came home.' }]

describe('chapter vocabulary source return', () => {
  it('a new same-text Quiz request takes priority over an older word highlight', () => {
    const key = 'text|same-body'
    const oldQuiz = anchorAfterMoved(anchorAfterTake(null, key, 0, [12]), key)
    expect(visibleReaderAnchor(oldQuiz, key).anchorAutoMove).toBe(false)
    const newerQuiz = anchorAfterTake(oldQuiz, key, 0, [12])
    expect(visibleReaderAnchor(newerQuiz, key)).toEqual({ anchorSentenceId: 12, anchorAutoMove: true })
    expect(visibleChapterSourceAnchor({ context: 'current', sentenceId: 7, quizGeneration: 0 }, 'current', 1)).toBeNull()
  })
  it('uses exact text and sentence IDs even for a pair of texts with the same old 32-bit hash', () => {
    const scope = { ownerId: 'owner', bookId: 'book', chapterIdx: 1, textId: 'text' }
    const before = [{ id: 7, text: 'costarring' }]
    const after = [{ id: 7, text: 'liquid' }]
    expect(contentHash(before[0]!.text)).toBe(contentHash(after[0]!.text))
    const old = chapterSourceIdentity(scope, before)!
    const current = chapterSourceIdentity(scope, after)
    expect(current).not.toBe(old)
    expect(chapterSourceIdentity(scope, [{ ...before[0]!, id: 9 }])).not.toBe(old)
    const reveal = vi.fn()
    const action = chapterSourceAction('costarring', before, old, () => current, reveal)
    action!()
    expect(reveal).not.toHaveBeenCalled()
    expect(visibleChapterSourceAnchor({ context: old, sentenceId: 7 }, current)).toBeNull()
  })
  it('a newer Quiz request keeps priority after its movement acknowledgement; a later word choice then wins', () => {
    let quiz = nextChapterQuizRequest(null, 12, true)
    quiz = nextChapterQuizRequest(quiz, 12, false)
    const oldWord = { context: 'current', sentenceId: 7, quizGeneration: quiz.generation }
    expect(visibleChapterSourceAnchor(oldWord, 'current', quiz.generation)).toBe(7)
    quiz = nextChapterQuizRequest(quiz, 12, true)
    expect(visibleChapterSourceAnchor(oldWord, 'current', quiz.generation)).toBeNull()
    quiz = nextChapterQuizRequest(quiz, 12, false)
    expect(visibleChapterSourceAnchor(oldWord, 'current', quiz.generation)).toBeNull()
    expect(visibleChapterSourceAnchor({ ...oldWord, quizGeneration: quiz.generation }, 'current', quiz.generation)).toBe(7)
  })
  it('offers an explicit action only for one full source sentence, including existing whitespace normalization', () => {
    const reveal = vi.fn()
    const action = chapterSourceAction('The  harbor was quiet.', sentences, 'current', () => 'current', reveal)
    expect(reveal).not.toHaveBeenCalled()
    action!()
    action!()
    expect(reveal.mock.calls).toEqual([[7], [7]])
  })
  it.each(['', 'A different chapter.', 'harbor was quiet'])('does not guess a destination for %s', (source) => {
    expect(chapterSourceAction(source, sentences, 'current', () => 'current', vi.fn())).toBeNull()
  })
  it('does not choose between duplicate source sentences', () => {
    expect(chapterSourceAction(sentences[0]!.text, [...sentences, { id: 18, text: sentences[0]!.text }], 'current', () => 'current', vi.fn())).toBeNull()
  })
  it('does not offer an action without a verified chapter context', () => {
    expect(chapterSourceAction(sentences[0]!.text, sentences, null, () => null, vi.fn())).toBeNull()
  })
  it.each(['other-owner', 'other-chapter', 'new-body', null])('discards an old callback after context becomes %s', (next) => {
    let context: string | null = 'current'
    const reveal = vi.fn()
    const action = chapterSourceAction(sentences[0]!.text, sentences, context, () => context, reveal)
    context = next
    action!()
    expect(reveal).not.toHaveBeenCalled()
  })
  it.each(['other-owner', 'other-chapter', 'new-body', null])('hides an old highlight after context becomes %s and leaves the Quiz anchor available', (context) => {
    const selected = visibleChapterSourceAnchor({ context: 'current', sentenceId: 7 }, context)
    expect(selected).toBeNull()
    expect(selected ?? 12).toBe(12)
  })
  it('preserves sentence zero for the current chapter and leaves the original anchor available before an explicit choice', () => {
    expect(visibleChapterSourceAnchor(null, 'current') ?? 12).toBe(12)
    expect(visibleChapterSourceAnchor({ context: 'current', sentenceId: 0 }, 'current')).toBe(0)
  })
})
