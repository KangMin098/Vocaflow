// apps/web/src/components/flashcard/__tests__/difficult-word-recall.test.tsx
// @vitest-environment node
//
// T-0326 — 「어려웠던 단어」 채점 없는 다시 떠올리기의 첫 표시(SSR) 계약. 실제 CompletionState → DifficultWordRecall 을
// 렌더한다. 이 저장소 vitest 에는 DOM 환경이 없어 선택·확인·다음·닫기·결과 교체·낡은 콜백·초점 복귀는
// 실제 Chromium 하네스(output/claude-team/flashcard-difficult-recall/harness)가 같은 컴포넌트로 검증한다.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { recordScore } = vi.hoisted(() => ({ recordScore: vi.fn() }))
vi.mock('@/lib/scores/record-score', () => ({ useRecordGameScore: recordScore }))
vi.mock('@/components/recommend/NextActionCard', () => ({ NextActionCard: () => null }))

import { CompletionState } from '@/components/flashcard/CompletionState'
import { RECALL_DRAFT_MAX } from '@/components/flashcard/DifficultWordRecall'
import type { SessionStats } from '@/types/flashcard'

function word(id: string, text: string, meaning: string): SessionStats['difficultWords'][number]['word'] {
  return {
    id, text, meaning, pronunciation: '', pos: 'n.', exampleSentence: '', exampleSentenceWithBlank: '',
    textId: 'text-a', textTitle: 'Controlled text', textChapter: '',
    srs: { easinessFactor: 2.5, interval: 0, repetitions: 0, nextReviewAt: new Date('2026-11-01T00:00:00Z'), lapses: 0 },
  }
}

function stats(words: Array<[string, string, string]>): SessionStats {
  return {
    totalCards: 3,
    studiedCards: 3,
    startTime: new Date('2026-11-01T00:00:00Z'),
    durationSeconds: 120,
    ratingCounts: { again: 1, hard: 1, good: 1, easy: 0 },
    difficultWords: words.map(([id, text, meaning], i) => ({ word: word(id, text, meaning), attemptCount: i + 1 })),
    honestyScore: 0,
  }
}

const render = (value: SessionStats, backHref = '/text/T?mode=read#s3') =>
  renderToStaticMarkup(<CompletionState stats={value} backHref={backHref} onRestart={() => {}} />)

beforeEach(() => recordScore.mockClear())

describe('DifficultWordRecall first paint inside CompletionState', () => {
  it('keeps the original list (meanings + lookup) and adds a separate unscored recall button per word', () => {
    const html = render(stats([['a', 'rock & roll?', '로큰롤'], ['b', 'context', '맥락']]))
    expect(html).toContain('로큰롤')
    expect(html).toContain('맥락')
    const lookups = [...html.matchAll(/href="(\/wordvault\/browse[^"]*)"/g)].map((m) => m[1].replaceAll('&amp;', '&'))
    expect(lookups.map((h) => new URL(h, 'https://x.invalid').searchParams.get('q'))).toEqual(['rock & roll?', 'context'])
    expect(lookups.map((h) => new URL(h, 'https://x.invalid').searchParams.get('from'))).toEqual(['/text/T?mode=read#s3', '/text/T?mode=read#s3'])
    expect(html.match(/다시 떠올리기<\/button>/g)).toHaveLength(2)
    expect(html).toContain('aria-label="rock &amp; roll? 뜻 다시 떠올리기 (채점 없음)"')
    // 회상 버튼은 링크 안에 넣지 않는다(중첩 상호작용 금지).
    for (const anchor of html.match(/<a [\s\S]*?<\/a>/g) ?? []) expect(anchor).not.toContain('<button')
    expect(html).not.toContain('difficult-recall-panel')
  })

  it('shows no recall entry when there are zero difficult words', () => {
    const html = render(stats([]))
    expect(html).not.toContain('어려웠던 단어')
    expect(html).not.toContain('다시 떠올리기')
  })

  it('does not fabricate a recall answer for an empty meaning but keeps its lookup', () => {
    const html = render(stats([['a', 'void', '   '], ['b', 'context', '맥락']]))
    expect(html.match(/다시 떠올리기<\/button>/g)).toHaveLength(1)
    expect(html).toContain('등록된 뜻이 없어 연습할 수 없어요')
    expect(html).toContain('/wordvault/browse?q=void')
  })

  it('keeps the parent score hook to exactly one call with the unchanged payload', () => {
    render(stats([['a', 'context', '맥락']]))
    expect(recordScore).toHaveBeenCalledTimes(1)
    expect(recordScore.mock.calls[0][0].metadata.difficultCount).toBe(1)
    expect(RECALL_DRAFT_MAX).toBe(60)
  })
})
