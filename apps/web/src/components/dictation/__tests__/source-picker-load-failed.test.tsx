// apps/web/src/components/dictation/__tests__/source-picker-load-failed.test.tsx
// T-0488 — 받아쓰기 허브 조회 실패 때 「자료 고르기」가 「학습에 추가한 도서가 아직 없어요」 같은 빈 단정과 추가 링크 · 0 개수를
//   그리지 않는다. 실제 SourcePicker · 실제 DictationHubClient 를 정적 렌더한다.
//   대역: next/navigation · next/link · 세션 시작 훅(호출 없음). 실제 Auth/DB 없음.
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push() {}, replace() {}, refresh() {}, prefetch() {}, back() {} }) }))
vi.mock('next/link', async () => {
  const { createElement } = await import('react')
  return { default: ({ href, prefetch, children, ...rest }: { href: string; prefetch?: boolean; children: ReactNode }) => createElement('a', { ...rest, href, 'data-prefetch': String(prefetch) }, children) }
})
vi.mock('@/hooks/dictation/useDictationSession', () => ({
  createDictationSession: async () => { throw Error('not called in this test') },
  DictationStartError: class extends Error { reason = 'x' },
}))

import { DictationHubClient } from '@/components/dictation/DictationHubClient'
import { SourcePicker } from '@/components/dictation/SourcePicker'
import type { DictationCatalog } from '@/lib/dictation/catalog'
import type { DictationHubData } from '@/lib/dictation/hub-query'

const EMPTY: DictationCatalog = { books: [], scripts: [], sets: [] }
const EMPTY_CLAIMS = ['학습에 추가한 도서가 아직 없어요', '내가 넣은 스크립트가 없어요', '구독한 단어장이 없어요']
const EMPTY_HREFS = ['href="/library"', 'href="/text/new"', 'href="/wordvault"']
const NEUTRAL = '자료 목록을 불러오지 못했어요'
const badges = (html: string) => [...html.matchAll(/<span class="font-mono text-\[10px\] tabular-nums opacity-70">([^<]*)<\/span>/g)].map((m) => m[1])

const hub = (failed: boolean, catalog: DictationCatalog = EMPTY): DictationHubData => ({
  overview: { streak: 0, span: 0, weeklyAccuracy: null, totalSentences: 0, totalSessions: 0, bestAccuracy: null },
  catalog,
  weakness: [],
  recent: [],
  daily: null,
  resumeSessionId: null,
  failed,
})

describe('SourcePicker — 조회 실패(loadFailed)', () => {
  it('빈 카탈로그 + loadFailed → 빈 단정 · 추가 링크 · 0 개수 없음, 중립 한 줄', () => {
    const html = renderToStaticMarkup(<SourcePicker catalog={EMPTY} loadFailed />)
    for (const c of EMPTY_CLAIMS) expect(html).not.toContain(c)
    for (const h of EMPTY_HREFS) expect(html).not.toContain(h)
    expect(badges(html)).toEqual(['–', '–', '–'])
    expect(html).toContain('data-testid="dictation-picker-load-failed"')
    expect(html).toContain(NEUTRAL)
  })
})

describe('DictationHubClient — 허브 실패가 자료 고르기에 전달된다', () => {
  it('data.failed + 빈 카탈로그 → 배너는 있고 「도서가 아직 없어요」 · /library 링크는 없다', () => {
    const html = renderToStaticMarkup(<DictationHubClient data={hub(true)} />)
    expect(html).toContain('지금은 받아쓰기 자료를 불러오지 못했어요')
    expect(html).not.toContain(EMPTY_CLAIMS[0])
    expect(html).not.toContain('href="/library"')
    expect(html).toContain(NEUTRAL)
    expect(badges(html)).toEqual(['–', '–', '–'])
  })
})

describe('기존 경로 그대로', () => {
  it('빈 카탈로그(실패 아님) → 빈 안내 · 추가 링크 · 0 개수', () => {
    const html = renderToStaticMarkup(<SourcePicker catalog={EMPTY} />)
    expect(html).toContain(EMPTY_CLAIMS[0])
    expect(html).toContain('href="/library"')
    expect(badges(html)).toEqual(['0', '0', '0'])
    expect(html).not.toContain(NEUTRAL)
  })
  it('허브 정상 + 빈 카탈로그 → 빈 안내 그대로', () => {
    const html = renderToStaticMarkup(<DictationHubClient data={hub(false)} />)
    expect(html).toContain(EMPTY_CLAIMS[0])
    expect(html).not.toContain(NEUTRAL)
  })
})
