// apps/web/src/components/game/scriptquiz/__tests__/session-scope.test.ts
import { describe, expect, it } from 'vitest'

import { scriptQuizSessionScope } from '../session-scope'
import type { QuizSession } from '../types'

const makeSession = (): QuizSession => ({
  textTitle: 'A text', textChapter: 'Chapter 1',
  source: { kind: 'book', bookId: 'book-a', chapterIdx: 1 },
  content: { type: 'book', id: 'book-a', chapter: 1 },
  questions: [{ id: 'q1', type: 'multiple', question: 'What happened?', questionKo: '무슨 일인가요?', options: [{ text: 'First' }, { text: 'Second' }] }, { id: 'q2', type: 'truefalse', question: 'Is it true?', options: [{ text: 'True' }, { text: 'False' }] }],
})

describe('ScriptQuiz semantic session lifetime', () => {
  it('retains equal values despite new object references and property insertion order', () => {
    const first = makeSession(); const equal = makeSession()
    equal.source = { chapterIdx: 1, bookId: 'book-a', kind: 'book' }
    equal.content = { chapter: 1, id: 'book-a', type: 'book' }
    expect(scriptQuizSessionScope(first, 'text-a', 'Passage.')).toBe(scriptQuizSessionScope(equal, 'text-a', 'Passage.'))
  })
  it.each(['source', 'chapter', 'textId', 'content', 'title', 'passage', 'question', 'questionId', 'questionType', 'options', 'orderedQuestions', 'shorter', 'empty'] as const)('separates %s changes', (change) => {
    const original = makeSession(); const changed = makeSession()
    let textId = 'text-a'; let passage = 'Passage.'
    if (change === 'source') changed.source = { kind: 'text', textId: 'text-a' }
    if (change === 'chapter') changed.source = { kind: 'book', bookId: 'book-a', chapterIdx: 2 }
    if (change === 'textId') textId = 'text-b'
    if (change === 'content') changed.content = { type: 'book', id: 'book-b', chapter: 1 }
    if (change === 'title') changed.textTitle = 'Other score attribution'
    if (change === 'passage') passage = 'New passage.'
    if (change === 'question') changed.questions[0].question = 'Updated edition?'
    if (change === 'questionId') changed.questions[0].id = 'different-q'
    if (change === 'questionType') changed.questions[0].type = 'blank'
    if (change === 'options') changed.questions[0].options.reverse()
    if (change === 'orderedQuestions') changed.questions.reverse()
    if (change === 'shorter') changed.questions.pop()
    if (change === 'empty') changed.questions = []
    expect(scriptQuizSessionScope(changed, textId, passage)).not.toBe(scriptQuizSessionScope(original, 'text-a', 'Passage.'))
  })
  it('does not mutate supplied sessions or use an ambiguous delimiter key', () => {
    const session = makeSession(); const before = JSON.stringify(session)
    scriptQuizSessionScope(session, 'a|b', 'c'); expect(JSON.stringify(session)).toBe(before)
    expect(scriptQuizSessionScope(session, 'a|b', 'c')).not.toBe(scriptQuizSessionScope(session, 'a', 'b|c'))
  })
})
