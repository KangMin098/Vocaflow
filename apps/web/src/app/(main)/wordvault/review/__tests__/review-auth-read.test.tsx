// apps/web/src/app/(main)/wordvault/review/__tests__/review-auth-read.test.tsx
// T-0405 — /wordvault/review 에서 로그인 조회 **실패**를 「로그인 안 됨」으로 위장하지 않고, 확정 비로그인의 복귀 주소는 지도 문맥을 지킨다.
//   조회 오류(AuthSessionMissingError 가 아닌 것) · 조회 예외 → 기존 loadFailed 화면(지도에서 왔으면 지도 복귀), 단어 조회 0회, 로그인 이동 없음.
//   확정 비로그인(오류 없음 · AuthSessionMissingError) → 로그인 이동, next = 48행과 같은 문맥 보존 주소.
// 대역: getUser · redirect(던져서 기록) · 단어 조회 · 화면 구성 요소(받은 props 기록). 실제 Auth/DB 없음.
import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ user: 'owner-a' as string | null, authError: null as null | string, throws: false, reads: 0, readFails: false, redirects: [] as string[] }))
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
  fetchStudyVocabularies: async () => {
    h.reads++
    if (h.readFails) throw Error('controlled vocab read failure')
    return []
  },
}))
vi.mock('@/components/wordvault/WordVaultBrowseClient', () => ({ WordVaultViewerGate: function WordVaultViewerGate() { return null } }))
vi.mock('@/components/wordvault/WordVaultStudyClient', () => ({ WordVaultStudyClient: () => null }))

import Page from '../page'
import { vocabMapLink, vocabMapReturnHref } from '@/lib/csat/map-return'

type ClientProps = { words: unknown[]; mode?: string; mapBack?: string | null; loadFailed?: boolean; viewerId?: string; backHref?: string }
const MAP_SP = { from: 'map', task: 'vocab' }
const mapBack = vocabMapReturnHref(MAP_SP)
const MAP_REOPEN = vocabMapLink('/wordvault/review', mapBack)

/** 렌더 결과 → 화면 구성 요소가 받은 props(게이트로 감쌌으면 그 안쪽) */
async function run(sp: Record<string, string> = {}) {
  const tree = (await Page({ searchParams: sp })) as ReactElement<ClientProps & { reopenHref?: string; children?: ReactElement<ClientProps> }>
  const isGate = typeof tree.type === 'function' && tree.type.name === 'WordVaultViewerGate'
  if (isGate) return { gate: tree.props.reopenHref ?? null, props: tree.props.children!.props }
  return { gate: null, props: tree.props }
}
const nextOf = (href: string) => decodeURIComponent(new URL(href, 'http://x').searchParams.get('next') ?? '')

beforeEach(() => { h.user = 'owner-a'; h.authError = null; h.throws = false; h.reads = 0; h.readFails = false; h.redirects = [] })

describe('조회 실패는 로그인 안 됨이 아니다', () => {
  it('지도 진입 · AuthApiError(user=null): 이동 없이 loadFailed + 지도 복귀, 단어 조회 0회', async () => {
    expect(mapBack).toBeTruthy()
    h.user = null; h.authError = 'AuthApiError'
    const r = await run(MAP_SP)
    expect(h.redirects).toEqual([])
    expect(r.props.loadFailed).toBe(true)
    expect(r.props.mode).toBe('review')
    expect(r.props.mapBack).toBe(mapBack)
    expect(r.props.words).toEqual([])
    expect(h.reads).toBe(0)
  })

  it('일반 진입 · AuthApiError: 이동 없이 loadFailed, 단어 조회 0회', async () => {
    h.user = null; h.authError = 'AuthApiError'
    const r = await run()
    expect(h.redirects).toEqual([])
    expect(r.props.loadFailed).toBe(true)
    expect(r.props.mapBack ?? null).toBeNull()
    expect(h.reads).toBe(0)
  })

  it('getUser rejected: 이동 없이 loadFailed, 단어 조회 0회', async () => {
    h.throws = true
    const r = await run(MAP_SP)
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

describe('확정 비로그인 — 로그인 이동, 복귀 주소는 문맥 보존', () => {
  it('지도 진입 · AuthSessionMissingError: next 가 지도 문맥을 지킨다(48행 주소와 같다)', async () => {
    h.user = null; h.authError = 'AuthSessionMissingError'
    await expect(run(MAP_SP)).rejects.toThrow(/REDIRECT/)
    expect(MAP_REOPEN).not.toBe('/wordvault/review')
    expect(h.redirects).toHaveLength(1)
    expect(h.redirects[0].startsWith('/login?next=')).toBe(true)
    expect(nextOf(h.redirects[0])).toBe(MAP_REOPEN)
    expect(h.reads).toBe(0)
  })

  it('일반 진입 · 오류 없음: 기존과 같은 /login?next=/wordvault/review', async () => {
    h.user = null
    await expect(run()).rejects.toThrow(/REDIRECT/)
    expect(nextOf(h.redirects[0])).toBe('/wordvault/review')
  })

  it('위조 지도 문맥(from 이 map 이 아님 · 외부 주소)은 next 에 싣지 않는다', async () => {
    h.user = null
    await expect(run({ from: 'https://evil.example', task: 'vocab' })).rejects.toThrow(/REDIRECT/)
    expect(nextOf(h.redirects[0])).toBe('/wordvault/review')
    expect(h.redirects[0]).not.toMatch(/evil/)
  })
})

describe('회귀 — 로그인된 경우는 그대로', () => {
  it('로그인 · 단어 조회 성공: 게이트 reopenHref 와 props 그대로', async () => {
    const plain = await run()
    expect(plain.gate).toBe('/wordvault/review')
    expect(plain.props.viewerId).toBe('owner-a')
    expect(plain.props.loadFailed).toBeUndefined()
    const map = await run(MAP_SP)
    expect(map.gate).toBe(MAP_REOPEN)
    expect(map.props.mapBack).toBe(mapBack)
    expect(map.props.backHref).toBe(mapBack)
    expect(h.reads).toBe(2)
  })

  it('로그인 · 단어 조회 실패: 지도 진입은 loadFailed, 일반 진입은 기존 오류 경계(throw)', async () => {
    h.readFails = true
    expect((await run(MAP_SP)).props.loadFailed).toBe(true)
    await expect(run()).rejects.toThrow('controlled vocab read failure')
  })
})
