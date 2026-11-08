// apps/web/src/components/flashcard/__tests__/difficult-word-recall.test.tsx
// @vitest-environment node
//
// T-0326 — 「어려웠던 단어」 채점 없는 다시 떠올리기의 첫 표시(SSR) 계약. 실제 CompletionState → DifficultWordRecall 을
// 렌더한다. 이 저장소 vitest 에는 DOM 환경이 없어 선택·확인·다음·닫기·결과 교체·낡은 콜백·초점 복귀는
// 실제 Chromium 하네스(output/claude-team/flashcard-difficult-recall/harness)가 같은 컴포넌트로 검증한다.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { recordScore, recallSeed } = vi.hoisted(() => ({
  recordScore: vi.fn(),
  recallSeed: { revealed: null as boolean | null, held: null as Record<string, unknown> | null, initial: null as Record<string, unknown> | null },
}))
vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useState: (initial: unknown) => {
      const value = typeof initial === 'function' ? initial() : initial
      const recall = value && typeof value === 'object' && 'activeId' in value
      if (recall) recallSeed.initial = value as Record<string, unknown>
      return actual.useState(recall
        ? recallSeed.held ?? (recallSeed.revealed !== null ? { ...value, activeId: 'a', triggerId: 'a', draft: '떠올린 뜻', revealed: recallSeed.revealed } : value)
        : value)
    },
  }
})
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

beforeEach(() => { recordScore.mockClear(); recallSeed.revealed = null; recallSeed.held = null; recallSeed.initial = null })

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

  it('lets the learner return from the last recallable word without closing the exercise', () => {
    const value = stats([['a', 'context', '맥락'], ['b', 'void', ''], ['c', 'retain', '간직하다']])
    render(value)
    recallSeed.held = { ...recallSeed.initial!, activeId: 'c', triggerId: 'a', draft: '', revealed: false }
    const html = render(value)
    expect(html).toContain('2/2')
    expect(html).toMatch(/<button[^>]*min-h-\[44px\][^>]*>이전 단어<\/button>/)
    expect(html).not.toContain('다음 단어')
    expect(html).toContain('목록으로 돌아가기')
    expect(html).not.toContain('difficult-recall-compare')
  })

  it('does not offer a previous word at the start, including a single-word exercise', () => {
    recallSeed.revealed = false
    const html = render(stats([['a', 'context', '맥락']]))
    expect(html).toContain('1/1')
    expect(html).not.toContain('이전 단어')
    expect(html).not.toContain('다음 단어')
  })
})

describe('DifficultWordRecall meaning comparison to existing card context', () => {
  function withExample(exampleSentence = 'Context makes the meaning clear.', translation?: string) {
    const value = stats([['a', 'context', '맥락']])
    value.difficultWords[0].word.exampleSentence = exampleSentence
    value.difficultWords[0].word.exampleTranslation = translation
    return value
  }

  it('after meaning comparison offers a closed, keyboard accessible disclosure of the existing card example', () => {
    recallSeed.revealed = true
    const html = render(withExample('Context makes the meaning clear.', '문맥은 뜻을 분명하게 해요.'))
    expect(html).toContain('학습 카드의 예문 보기')
    expect(html).toMatch(/<details[^>]*data-testid="difficult-recall-example"/)
    expect(html).not.toMatch(/<details[^>]*\sopen(?:=|\s|>)/)
    expect(html).toMatch(/<summary[^>]*min-h-\[44px\][^>]*focus-visible:outline/)
    expect(html).toContain('Context makes the meaning clear.')
    expect(html).toContain('문맥은 뜻을 분명하게 해요.')
    expect(html).not.toContain('원문')
    expect(recordScore).toHaveBeenCalledTimes(1)
  })

  it('keeps the example unavailable until the learner reveals the meaning', () => {
    recallSeed.revealed = false
    const html = render(withExample())
    expect(html).toContain('difficult-recall-panel')
    expect(html).not.toContain('difficult-recall-example')
    expect(html).not.toContain('Context makes the meaning clear.')
  })

  it.each(['', '   '])('does not invent a context action without an example: %j', example => {
    recallSeed.revealed = true
    const html = render(withExample(example, '번역만 있어요.'))
    expect(html).not.toContain('difficult-recall-example')
    expect(html).not.toContain('번역만 있어요.')
  })

  it('uses only the supplied English example when there is no translation, escaping markup', () => {
    recallSeed.revealed = true
    const html = render(withExample('A <script> is only text & context.'))
    expect(html).toContain('A &lt;script&gt; is only text &amp; context.')
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('번역이 없')
  })

  it.each(['exampleSentence', 'exampleTranslation'] as const)('same-id %s replacement discards the old open recall before first paint', field => {
    const value = withExample('Old card example.', '기존 카드 예문.')
    recallSeed.revealed = true
    render(value)
    recallSeed.held = { ...recallSeed.initial!, activeId: 'a', triggerId: 'a', draft: '이전 초안', revealed: true }
    value.difficultWords[0].word[field] = 'Changed card context.'
    const html = render(value)
    expect(html).not.toContain('difficult-recall-panel')
    expect(html).not.toContain('difficult-recall-example')
    expect(html).not.toContain('이전 초안')
    expect(html).toContain('다시 떠올리기')
  })
})
