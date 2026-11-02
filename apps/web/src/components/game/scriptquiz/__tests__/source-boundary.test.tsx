// apps/web/src/components/game/scriptquiz/__tests__/source-boundary.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => '/scriptquiz/play' }))
vi.mock('@/lib/recommend/use-next-action', () => ({ useNextAction: () => null }))
vi.mock('@/lib/scriptquiz/grade-actions', () => ({ gradeScriptQuizAnswer: vi.fn() }))
vi.mock('@/lib/scores/record-score', () => ({ recordGameScore: vi.fn(), recordGameScoreWithStatus: vi.fn() }))
vi.mock('@/lib/srs/session-storage', () => ({ pushPendingTextResult: vi.fn() }))

import { ScriptQuiz } from '../ScriptQuiz'
import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import type { QuizSession } from '../types'
import { gradeScriptQuizAnswer } from '@/lib/scriptquiz/grade-actions'
import { recordGameScore, recordGameScoreWithStatus } from '@/lib/scores/record-score'
import { pushPendingTextResult } from '@/lib/srs/session-storage'

const empty: QuizSession = { source: { kind: 'text', textId: 'empty-text' }, textTitle: 'Empty supplied text', questions: [] }
const source: StoryAuthSource = { subscribe: () => () => {}, currentUserId: async () => 'viewer-A', testOnlyKnownUserId: () => 'viewer-A' }
const renderKnown = (props: Parameters<typeof ScriptQuiz>[0]) => renderToStaticMarkup(<StoryAuthSourceContext.Provider value={source}><ScriptQuiz {...props} viewerId="viewer-A" /></StoryAuthSourceContext.Provider>)

describe('ScriptQuiz initial source boundary (SSR; mounted races verified separately)', () => {
  it('renders an explicit supplied empty scope with a disabled start and no demo or writes', () => {
    const html = renderKnown({ session: empty })
    expect(html).toContain('Empty supplied text')
    expect(html).toContain('아직 풀 수 있는 문항이 없어요')
    expect(html).toMatch(/<button[^>]*disabled=""/)
    expect(html).not.toContain('The Great Gatsby')
    expect(gradeScriptQuizAnswer).not.toHaveBeenCalled()
    expect(recordGameScore).not.toHaveBeenCalled()
    expect(recordGameScoreWithStatus).not.toHaveBeenCalled()
    expect(pushPendingTextResult).not.toHaveBeenCalled()
  })
  it('keeps nonempty supplied material startable without exposing an answer', () => {
    const session: QuizSession = { ...empty, questions: [{ id: 'q', type: 'multiple', question: 'Question after start', options: [{ text: 'Choice one' }, { text: 'Choice two' }] }] }
    const html = renderKnown({ session, showKorean: true })
    expect(html).not.toMatch(/<button[^>]*disabled=""/)
    expect(html).not.toContain('Question after start')
    expect(html).not.toContain('스크립트 근거')
  })
})
