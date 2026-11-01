// apps/web/src/components/flashcard/__tests__/completion-hardword-return.test.tsx
// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { recordScore } = vi.hoisted(() => ({ recordScore: vi.fn() }))
vi.mock('@/lib/scores/record-score', () => ({ useRecordGameScore: recordScore }))
vi.mock('@/components/recommend/NextActionCard', () => ({ NextActionCard: () => null }))

import { CompletionState } from '@/components/flashcard/CompletionState'
import { sanitizeInternalPath } from '@/lib/layout/session-return'
import type { SessionStats } from '@/types/flashcard'

const stats: SessionStats = {
  totalCards: 2,
  studiedCards: 2,
  startTime: new Date('2026-11-01T00:00:00Z'),
  durationSeconds: 60,
  ratingCounts: { again: 1, hard: 1, good: 0, easy: 0 },
  difficultWords: [
    { word: word('word-a', 'rock & roll?', '로큰롤'), attemptCount: 2 },
    { word: word('word-b', 'context', '맥락'), attemptCount: 1 },
  ],
  honestyScore: 0,
}

function word(id: string, text: string, meaning: string): SessionStats['difficultWords'][number]['word'] {
  return {
    id, text, meaning, pronunciation: '', pos: 'n.', exampleSentence: '', exampleSentenceWithBlank: '',
    textId: 'text-a', textTitle: 'Controlled text', textChapter: '',
    srs: { easinessFactor: 2.5, interval: 0, repetitions: 0, nextReviewAt: new Date('2026-11-01T00:00:00Z'), lapses: 0 },
  }
}

function render(backHref: string, value = stats) {
  const html = renderToStaticMarkup(
    <CompletionState stats={value} backHref={backHref} onRestart={() => {}} />,
  )
  const links = [...html.matchAll(/href="([^"]*)"/g)]
    .map((match) => match[1].replaceAll('&amp;', '&'))
  return { html, links, lookups: links.filter((href) => href.startsWith('/wordvault/browse?')) }
}

beforeEach(() => recordScore.mockClear())

describe('CompletionState difficult-word safe return', () => {
  it('keeps each lexical query and the full reader query/fragment as one outer value', () => {
    const backHref = '/text/T?mode=read&unit=2#s3'
    const { lookups } = render(backHref)
    expect(lookups).toHaveLength(2)
    for (const [index, href] of lookups.entries()) {
      const url = new URL(href, 'https://fixture.invalid')
      expect(url.pathname).toBe('/wordvault/browse')
      expect(url.searchParams.getAll('q')).toEqual([stats.difficultWords[index].word.text])
      expect(url.searchParams.getAll('from')).toEqual([backHref])
      expect([...url.searchParams.keys()]).toEqual(['q', 'from'])
      expect(url.hash).toBe('')
    }
  })

  it.each([
    '/flashcard',
    '/wordvault/browse?q=rock%20%26%20roll%3F&from=%2Ftext%2FT%3Fmode%3Dread%23s3#word',
  ])('preserves a legitimate nested internal return: %s', (backHref) => {
    const { lookups } = render(backHref)
    expect(sanitizeInternalPath(backHref)).toBe(backHref)
    expect(new URL(lookups[0], 'https://fixture.invalid').searchParams.getAll('from')).toEqual([backHref])
    expect(new URL(lookups[0], 'https://fixture.invalid').searchParams.get('q')).toBe('rock & roll?')
  })

  it.each([
    '',
    'https://foreign.invalid/text/T',
    '//foreign.invalid/text/T',
    '/\\foreign.invalid/text/T',
    '/text/T\\more',
    '/text/T\nmore',
    '/text/T\u007fmore',
    '/text/T with-space',
    'text/T',
  ])('retains original q-only lookup for an invalid return: %j', (backHref) => {
    expect(sanitizeInternalPath(backHref)).toBeNull()
    for (const [index, href] of render(backHref).lookups.entries()) {
      const params = new URL(href, 'https://fixture.invalid').searchParams
      expect([...params.keys()]).toEqual(['q'])
      expect(params.get('q')).toBe(stats.difficultWords[index].word.text)
    }
  })

  it('does not invent a lookup for zero difficult words and keeps existing actions', () => {
    const { html, links, lookups } = render('/text/T?mode=read#s3', { ...stats, difficultWords: [] })
    expect(lookups).toEqual([])
    expect(html).not.toContain('어려웠던 단어')
    expect(html).toContain('다시 학습')
    expect(links).toContain('/text/T?mode=read#s3')
    expect(links.at(-1)).toBe('/library/scripts')
  })

  it('does not change the completion score payload when a safe return is attached', () => {
    render('/text/T?mode=read&unit=2#s3')
    expect(recordScore).toHaveBeenCalledTimes(1)
    expect(recordScore).toHaveBeenCalledWith({
      module: 'flashcard', score: 0, totalQuestions: 2, correctCount: 0,
      accuracy: 0, durationSeconds: 60, content: undefined,
      metadata: { ratingCounts: stats.ratingCounts, honestyScore: 0, difficultCount: 2 },
    })
  })
})
