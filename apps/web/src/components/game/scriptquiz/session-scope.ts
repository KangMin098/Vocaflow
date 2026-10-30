// apps/web/src/components/game/scriptquiz/session-scope.ts
import type { QuizSession } from './types'

/** Exact semantic lifetime, independent of object allocation or presentation toggles. */
export function scriptQuizSessionScope(session: QuizSession, textId?: string, passage?: string): string {
  const source = session.source
  const sourceScope = source.kind === 'book'
    ? [source.kind, source.bookId, source.chapterIdx]
    : source.kind === 'text' ? [source.kind, source.textId] : [source.kind]
  return JSON.stringify([
    sourceScope, textId ?? null,
    [session.content?.type ?? null, session.content?.id ?? null, session.content?.chapter ?? null],
    session.textTitle, session.textChapter ?? null, passage ?? null,
    session.questions.map(q => [q.id, q.type, q.question, q.questionKo ?? null, q.options.map(option => [option.text, option.textKo ?? null])]),
  ])
}
