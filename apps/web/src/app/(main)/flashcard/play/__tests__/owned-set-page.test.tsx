// apps/web/src/app/(main)/flashcard/play/__tests__/owned-set-page.test.tsx
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'

const controlled = vi.hoisted(() => ({ user: 'owner-a' as string | null, authError: false, result: { title: 'Recommended B', words: [{ id: 'personal-b' }] } as { title: string; words: Array<{ id: string }> } | null, ownCalls: [] as unknown[][], dueCalls: 0, scopedCalls: 0 }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: controlled.user ? { id: controlled.user } : null }, error: controlled.authError ? { message: 'controlled auth query error' } : null }) } }) }))
vi.mock('@/lib/flashcard/hub-words', () => ({ fetchDueFlashcardWords: async () => { controlled.dueCalls++; return [] }, adaptPersonalFlashcardRows: async () => [] }))
vi.mock('@/lib/flashcard/scoped-words', () => ({ fetchScopedFlashcardWords: async () => { controlled.scopedCalls++; return { title: 'Legacy shared set', subtitle: '', words: [] } } }))
vi.mock('@/lib/flashcard/owned-set-words', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/flashcard/owned-set-words')>(), fetchOwnedSetFlashcardWords: async (...args: unknown[]) => { controlled.ownCalls.push(args); return controlled.result } }))
vi.mock('@/components/flashcard/FlashcardSession', () => ({ FlashcardSession: ({ initialWords, backHref, content }: { initialWords: Array<{ id: string }>; backHref: string; content: unknown }) => <div data-testid="controlled-card-session" data-ids={initialWords.map(word => word.id).join(',')} data-back={backHref} data-content={JSON.stringify(content)} /> }))
vi.mock('@/components/layout/ResourceContext', () => ({ ResourceContext: () => null }))

import FlashcardPlayPage from '../page'

const B = '22222222-2222-4222-8222-222222222222', TEXT = '11111111-1111-4111-8111-111111111111'
const source = (known: string | undefined): StoryAuthSource => ({ subscribe: () => () => {}, currentUserId: async () => known ?? null, testOnlyKnownUserId: () => known })
const render = (element: ReactElement, known: string | undefined = 'owner-a') => renderToStaticMarkup(<StoryAuthSourceContext.Provider value={source(known)}>{element}</StoryAuthSourceContext.Provider>)
const params = { set: B, owned: '1', limit: '40', from: '/diagnostic' }
const hrefOf = (html: string, marker: string) => {
  const anchor = [...html.matchAll(/<a\b[^>]*>/g)].map(match => match[0]).find(anchor => anchor.includes(marker)) ?? ''
  return /href="([^"]+)"/.exec(anchor)?.[1]?.replaceAll('&amp;', '&') ?? ''
}
beforeEach(() => { controlled.user = 'owner-a'; controlled.authError = false; controlled.result = { title: 'Recommended B', words: [{ id: 'personal-b' }] }; controlled.ownCalls = []; controlled.dueCalls = 0; controlled.scopedCalls = 0 })

describe('owned set page delegates exact owned scope without legacy fallback', () => {
  it('verified user/set/limit reaches own helper and session keeps set content + diagnostic close', async () => {
    const html = render(await FlashcardPlayPage({ searchParams: params }))
    expect(controlled.ownCalls[0]?.slice(1)).toEqual(['owner-a', B, 40])
    expect(html).toContain('data-ids="personal-b"')
    expect(html).toContain('data-back="/diagnostic"')
    expect(html).toContain('&quot;type&quot;:&quot;set&quot;')
    expect(html).toContain(B)
    expect(controlled.dueCalls).toBe(0)
    expect(controlled.scopedCalls).toBe(0)
  })
  it.each([{ owned: ['1', '1'] }, { set: [B, B] }, { set: 'bad' }, { set: undefined }, { owned: '0' }, { text: TEXT }, { chapter: '1' }, { limit: ['40', '40'] }])('invalid/repeated/mixed %j is unavailable before any query or unscoped fallback', async invalid => {
    const html = render(await FlashcardPlayPage({ searchParams: { ...params, ...invalid } as never }))
    expect(html).toContain('flashcard-scope-unavailable')
    expect(html).not.toContain('controlled-card-session')
    expect(controlled.ownCalls).toEqual([])
    expect(controlled.dueCalls + controlled.scopedCalls).toBe(0)
    const retry = new URL(hrefOf(html, 'flashcard-scope-retry'), 'https://local.test')
    expect(retry.pathname).toBe('/flashcard/play')
    expect(retry.searchParams.has('owned')).toBe(true)
  })
  it('query/unpublished unavailable keeps exact owned retry and safe return, not an empty-state lie', async () => {
    controlled.result = null
    const html = render(await FlashcardPlayPage({ searchParams: params }))
    expect(html).toContain('flashcard-scope-unavailable')
    expect(html).not.toContain('비어 있어요')
    expect(Object.fromEntries(new URL(hrefOf(html, 'flashcard-scope-retry'), 'https://local.test').searchParams)).toEqual({ set: B, owned: '1', limit: '40', from: '/diagnostic' })
    expect(hrefOf(html, 'flashcard-empty-return')).toBe('/diagnostic')
    expect(controlled.dueCalls + controlled.scopedCalls).toBe(0)
  })
  it('successful zero says no owned words rather than declaring canonical published set empty', async () => {
    controlled.result = { title: 'Recommended B', words: [] }
    const html = render(await FlashcardPlayPage({ searchParams: params }))
    expect(html).toContain('Recommended B')
    expect(html).toContain('학습할 내 단어가 아직 없어요')
    expect(html).not.toContain('이 자료의 단어장이 비어 있어요')
    expect(html).not.toContain('flashcard-scope-unavailable')
  })
  it('unauthenticated goes through existing login URL helper and never loads personal cards', async () => {
    controlled.user = null
    const html = render(await FlashcardPlayPage({ searchParams: params }))
    expect(html).toContain('로그인이 필요해요')
    expect(html).toContain('next=')
    expect(html).toContain('owned%3D1')
    expect(controlled.ownCalls).toEqual([])
  })
  it('auth query error remains scoped unavailable', async () => {
    controlled.authError = true
    expect(render(await FlashcardPlayPage({ searchParams: params }))).toContain('flashcard-scope-unavailable')
    expect(controlled.ownCalls).toEqual([])
  })
  it('changed/checking identity hides cards and exact owned reopening remains', async () => {
    const element = await FlashcardPlayPage({ searchParams: params })
    const changed = render(element, 'owner-b')
    expect(changed).toContain('data-card-private="changed"')
    expect(changed).not.toContain('personal-b')
    expect(Object.fromEntries(new URL(hrefOf(changed, 'data-card-reopen'), 'https://local.test').searchParams)).toEqual({ set: B, owned: '1', limit: '40', from: '/diagnostic' })
    const checking = renderToStaticMarkup(<StoryAuthSourceContext.Provider value={source(undefined)}>{element}</StoryAuthSourceContext.Provider>)
    expect(checking).toContain('data-card-private="checking"')
    expect(checking).not.toContain('personal-b')
  })
  it('absent owned keeps pre-existing shared/text route behavior', async () => {
    for (const searchParams of [{ set: B }, { text: TEXT }]) {
      const html = render(await FlashcardPlayPage({ searchParams }))
      expect(html).toContain('Legacy shared set')
    }
    expect(controlled.scopedCalls).toBe(2)
    expect(controlled.ownCalls).toEqual([])
    expect(controlled.dueCalls).toBe(0)
  })
})
