// apps/web/src/components/dictation/__tests__/results-missed-lookup-return.test.tsx
// @vitest-environment node
// T-0394 — 받아쓰기 결과의 놓친 낱말 → WordVault 검색 → 기존 SessionFrame 닫기/Esc → 같은 보호 결과 → 기존 읽던 글 복귀.
//   복귀 경로는 지금 확인된 결과(detail.session.id === 요청 sessionId · 주인 same)에서만 만든다. 원래 from 은 기존 dictationFrom 그대로.
//   스크롤 · 펼친 카드 보존은 약속하지 않는다. 실제 Auth · DB 없음(경계 대역). 실제 SessionFrame 닫기/Esc 합성은 results-missed-lookup-return.frame.test.ts(chromium).
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  seeded: [] as unknown[],
  search: new URLSearchParams(),
  auth: 'same' as 'same' | 'checking' | 'changed',
  calls: 0,
}))

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useState: (init: unknown) => (h.seeded.length > 0 ? [h.seeded.shift(), () => {}] : actual.useState(init)),
  }
})
vi.mock('next/link', async () => {
  const React = await vi.importActual<typeof import('react')>('react')
  return {
    default: ({ href, prefetch, children, ...rest }: { href: string; prefetch?: boolean; children?: React.ReactNode }) =>
      React.createElement('a', { href, 'data-prefetch': String(prefetch), ...rest }, children),
  }
})
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => h.search,
}))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => { h.calls++; return {} } }))
vi.mock('@/lib/recommend/use-next-action', () => ({ useNextAction: () => null }))
vi.mock('@/components/recommend/NextActionCard', () => ({ NextActionCard: () => null }))
vi.mock('@/lib/dictation/persist', () => ({ readDictationSessionDetail: vi.fn(async () => { h.calls++; return { status: 'absent' } }) }))
vi.mock('@/components/library/story/use-story-auth-guard', async () => {
  const actual = await vi.importActual<typeof import('@/components/library/story/use-story-auth-guard')>(
    '@/components/library/story/use-story-auth-guard',
  )
  return {
    ...actual,
    useStoryAuthGuard: (owner: string | null) => {
      const guard = new actual.StoryAuthGuard(owner)
      if (owner && h.auth === 'same') guard.observe({ event: 'KNOWN', userId: owner })
      if (owner && h.auth === 'changed') guard.observe({ event: 'KNOWN', userId: 'someone-else' })
      return { guard, status: guard.status }
    },
  }
})

import type { SessionDetail } from '@/lib/dictation/persist'
import { normalizeQuery } from '@/lib/wordvault/list-params'
import { wordVaultSearchHref } from '@/lib/dictation/word-vault-link'
import { dictationFrom, dictationResultHref, missedWordLookupHref } from '@/lib/dictation/return'
import { DictationResultsClient } from '../DictationResultsClient'

const UPSTREAM = '/text/t1?mode=read'

function snap(id: string, misses: string[]): SessionDetail {
  return {
    session: {
      id, title: 'T', sourceKind: 'text', avgAccuracy: 50, completedItems: 1, totalItems: 1,
      completedAt: '2026-11-02T00:00:00Z', startedAt: '2026-11-02T00:00:00Z', totalHints: 0, durationMs: 1000, longestPerfectWords: 0,
      textId: 't1', sharedSetId: null, chapterIdx: null, userId: 'user-a',
    },
    attempts: [{
      itemIdx: 0, expected: 'Sentence is here.', userInput: 'typed', accuracy: 50, hintsUsed: 0, replayCount: 0,
      skipped: false, wordResults: [], errorTags: [], targetWords: misses, targetHits: [],
    }],
  } as SessionDetail
}
function render(stored: SessionDetail, query: Record<string, string>) {
  h.seeded = [stored, 'ready']
  h.search = new URLSearchParams(query)
  return renderToString(<DictationResultsClient />)
}
const links = (html: string) =>
  [...html.matchAll(/<a[^>]*data-testid="missed-word-vault-link"[^>]*>/g)].map((m) => ({
    href: m[0].match(/href="([^"]*)"/)?.[1].replace(/&amp;/g, '&') ?? '',
    tag: m[0],
  }))

beforeEach(() => {
  h.seeded = []
  h.auth = 'same'
  h.calls = 0
})

describe('missedWordLookupHref — 확인된 결과로만 복귀를 잇는다', () => {
  it('결과 경로는 sessionId 를 인코딩하고 안전한 원래 from 만 잇는다(기존 withDictationFrom)', () => {
    expect(dictationResultHref('sess-a', UPSTREAM)).toBe('/dictate/results?sessionId=sess-a&from=%2Ftext%2Ft1%3Fmode%3Dread')
    expect(dictationResultHref('a&b=c', null)).toBe('/dictate/results?sessionId=a%26b%3Dc')
    for (const bad of ['https://evil.example', '//evil.example', '/\\evil', '/dictate/setup?text=t1', 'text/t1']) {
      expect(dictationResultHref('sess-a', bad)).toBe('/dictate/results?sessionId=sess-a')
    }
  })
  it('확인된 세션이 없거나 로컬 · 비어 있으면 새 복귀를 만들지 않는다 — 기존 검색 링크 그대로', () => {
    for (const id of [null, undefined, '', 'local-123']) {
      expect(missedWordLookupHref('drought', id, UPSTREAM)).toBe(wordVaultSearchHref('drought'))
    }
    expect(missedWordLookupHref('  ', 'sess-a', UPSTREAM)).toBeNull()
  })
  it('특수문자 q · 중첩 from 이 두 단계 디코드 뒤 그대로 돌아온다', () => {
    for (const w of ["don't", 'rock & roll', 'a+b=c', '100%', '#tag?x=1', 'café']) {
      const u = new URL(missedWordLookupHref(w, 'sess-a', UPSTREAM)!, 'https://x.test')
      expect(u.pathname).toBe('/wordvault/browse')
      expect(normalizeQuery(u.searchParams.get('q'))).toBe(w)
      const back = new URL(u.searchParams.get('from')!, 'https://x.test')
      expect(back.pathname).toBe('/dictate/results')
      expect(back.searchParams.get('sessionId')).toBe('sess-a')
      expect(dictationFrom(back.searchParams.get('from'))).toBe(UPSTREAM)
    }
  })
  it('기존 wordVaultSearchHref 기본 출력은 바뀌지 않는다(교사 · 진단 · 만화 소비자)', () => {
    expect(wordVaultSearchHref('drought')).toBe('/wordvault/browse?q=drought')
    expect(wordVaultSearchHref('rock & roll')).toBe('/wordvault/browse?q=rock+%26+roll')
  })
})

describe('결과 화면 — 놓친 낱말 링크의 복귀', () => {
  it('지금 확인된 결과(sessionId 일치 · 주인 same) → 같은 결과 + 원래 from 으로 돌아오는 링크, prefetch=false, 조회 0', () => {
    const html = render(snap('sess-a', ['drought']), { sessionId: 'sess-a', from: UPSTREAM })
    const l = links(html)
    expect(l).toHaveLength(1)
    const u = new URL(l[0].href, 'https://x.test')
    expect(u.searchParams.get('q')).toBe('drought')
    expect(u.searchParams.get('from')).toBe('/dictate/results?sessionId=sess-a&from=%2Ftext%2Ft1%3Fmode%3Dread')
    expect(l[0].tag).toContain('data-prefetch="false"')
    expect(l[0].href).not.toMatch(/user-a|typed|uid/i)
    expect(h.calls).toBe(0)
  })
  it('원래 from 이 불량 · 외부 · 받아쓰기 자신이면 결과 복귀만 남는다', () => {
    for (const bad of ['https://evil.example', '//evil.example', '/dictate/setup?text=t1']) {
      const l = links(render(snap('sess-a', ['drought']), { sessionId: 'sess-a', from: bad }))
      expect(new URL(l[0].href, 'https://x.test').searchParams.get('from')).toBe('/dictate/results?sessionId=sess-a')
    }
  })
  it('보관된 결과가 지금 요청한 세션이 아니면(옛 결과) 링크가 없다', () => {
    const html = render(snap('sess-old', ['drought']), { sessionId: 'sess-a', from: UPSTREAM })
    expect(links(html)).toEqual([])
  })
  it('주인 확인 중 · 다른 계정이면 링크가 없다(기존 인증 관문)', () => {
    for (const a of ['checking', 'changed'] as const) {
      h.auth = a
      expect(links(render(snap('sess-a', ['drought']), { sessionId: 'sess-a', from: UPSTREAM }))).toEqual([])
    }
  })
})
