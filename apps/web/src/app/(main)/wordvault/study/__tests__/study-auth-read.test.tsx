// apps/web/src/app/(main)/wordvault/study/__tests__/study-auth-read.test.tsx
// T-0414 — /wordvault/study 에서 로그인 조회 **실패**를 「로그인 안 됨」으로 위장하지 않는다(T-0405 review 와 같은 판정).
//   조회 오류(AuthSessionMissingError 가 아닌 것) · 조회 예외 → 기존 loadFailed 화면, 단어 조회 0회, 로그인 이동 없음.
//   확정 비로그인(오류 없음 · AuthSessionMissingError) → 로그인 이동, next = 범위를 지킨 reopenHref.
// 대역: getUser · redirect(던져서 기록) · 단어 조회 · 화면 구성 요소. 실제 Auth/DB 없음.
import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ user: 'owner-a' as string | null, authError: null as null | string, throws: false, reads: 0, redirects: [] as string[] }))
vi.mock('next/navigation', () => ({ redirect: (href: string) => { h.redirects.push(href); throw Error(`REDIRECT ${href}`) } }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (h.throws) throw Error('controlled getUser rejection')
        return { data: { user: h.user ? { id: h.user } : null }, error: h.authError ? { name: h.authError, message: 'controlled' } : null }
      },
    },
  }),
}))
vi.mock('@/lib/wordvault/study-queries', async (original) => ({
  ...(await original<typeof import('@/lib/wordvault/study-queries')>()),
  fetchStudyVocabularies: async () => { h.reads++; return [] },
  fetchDueFirstVocabularies: async () => { h.reads++; return [] },
  fetchAllStudyVocabulariesOrdered: async () => { h.reads++; return [] },
}))
vi.mock('@/lib/wordvault/set-membership-query', () => ({ loadArticleSetMembership: async () => { h.reads++; return null } }))
vi.mock('@/components/wordvault/WordVaultBrowseClient', () => ({ WordVaultViewerGate: function WordVaultViewerGate() { return null } }))
vi.mock('@/components/wordvault/WordVaultStudyClient', () => ({ WordVaultStudyClient: () => null }))

import Page from '../page'

type ClientProps = { words: unknown[]; mode?: string; loadFailed?: boolean; viewerId?: string; source?: unknown }
const SCOPED = { filter: 'state:new', q: 'harb', from: '/wordvault/browse' }

async function run(sp: Record<string, string> = {}) {
  const tree = (await Page({ searchParams: sp })) as ReactElement<ClientProps & { reopenHref?: string; children?: ReactElement<ClientProps> }>
  const isGate = typeof tree.type === 'function' && tree.type.name === 'WordVaultViewerGate'
  if (isGate) return { gate: tree.props.reopenHref ?? null, props: tree.props.children!.props }
  return { gate: null, props: tree.props }
}
const nextOf = (href: string) => new URL(href, 'http://x').searchParams.get('next') ?? ''

beforeEach(() => { h.user = 'owner-a'; h.authError = null; h.throws = false; h.reads = 0; h.redirects = [] })

describe('조회 실패는 로그인 안 됨이 아니다', () => {
  it('AuthApiError(user=null) · 범위 세션: 이동 없이 loadFailed, 단어 조회 0회', async () => {
    h.user = null; h.authError = 'AuthApiError'
    const r = await run(SCOPED)
    expect(h.redirects).toEqual([])
    expect(r.gate).toBeNull()
    expect(r.props.loadFailed).toBe(true)
    expect(r.props.words).toEqual([])
    expect(h.reads).toBe(0)
  })

  it('AuthApiError · 일반 진입: 이동 없이 loadFailed', async () => {
    h.user = null; h.authError = 'AuthApiError'
    const r = await run()
    expect(h.redirects).toEqual([])
    expect(r.props.loadFailed).toBe(true)
    expect(h.reads).toBe(0)
  })

  it('getUser rejected: 이동 없이 loadFailed, 단어 조회 0회', async () => {
    h.throws = true
    const r = await run({ filter: 'set:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' })
    expect(h.redirects).toEqual([])
    expect(r.props.loadFailed).toBe(true)
    expect(h.reads).toBe(0)
  })

  it('오류와 함께 user 가 와도 믿지 않는다', async () => {
    h.authError = 'AuthApiError'
    const r = await run()
    expect(r.props.loadFailed).toBe(true)
    expect(r.props.viewerId).toBeUndefined()
    expect(h.reads).toBe(0)
  })
})

describe('확정 비로그인 — 로그인 이동, 복귀 주소는 범위 보존', () => {
  it('AuthSessionMissingError · 범위 세션: next 가 필터를 지킨다', async () => {
    h.user = null; h.authError = 'AuthSessionMissingError'
    await expect(run(SCOPED)).rejects.toThrow(/REDIRECT/)
    expect(h.redirects).toHaveLength(1)
    const next = nextOf(h.redirects[0])
    expect(next.startsWith('/wordvault/study?')).toBe(true)
    expect(new URL(next, 'http://x').searchParams.get('filter')).toBe('state:new')
    expect(h.reads).toBe(0)
  })

  it('오류 없음 · user 없음: 기존처럼 로그인 이동', async () => {
    h.user = null
    await expect(run()).rejects.toThrow(/REDIRECT/)
    expect(nextOf(h.redirects[0]).startsWith('/wordvault/study')).toBe(true)
  })
})

describe('회귀 — 로그인된 경우는 그대로', () => {
  it('로그인: 게이트 + viewerId, loadFailed 아님', async () => {
    const r = await run()
    expect(r.gate).toMatch(/^\/wordvault\/study/)
    expect(r.props.viewerId).toBe('owner-a')
    expect(r.props.loadFailed).toBeUndefined()
    expect(h.reads).toBe(1)
  })
})
