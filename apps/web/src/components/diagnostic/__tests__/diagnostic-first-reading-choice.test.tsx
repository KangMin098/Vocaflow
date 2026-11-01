// apps/web/src/components/diagnostic/__tests__/diagnostic-first-reading-choice.test.tsx
// T-0338 — 영역(track) 진단 성공 결과에만 「읽을 짧은 글 직접 고르기」(/library/scripts, prefetch=false)와 「수준 맞춤 아님」 문구.
// vitest 는 node 환경이라 첫 렌더(시작 · 확인 중 · 바뀜)에 링크가 없음을 실제 DiagnosticClient 로 고정하고,
// 결과 화면의 링크 · 키보드 · 기본 진단 경로 보존은 PC 하네스(output/claude-team/diagnostic-first-reading-choice)가 잰다.
import fs from 'node:fs'
import path from 'node:path'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { StoryAuthSource } from '@/components/library/story/use-story-auth-guard'

const h = vi.hoisted(() => ({ links: [] as Array<Record<string, unknown>>, insert: 0, rpc: 0 }))
vi.mock('next/link', () => ({
  default: (p: Record<string, unknown> & { children?: unknown }) => {
    h.links.push({ href: p.href, prefetch: p.prefetch })
    const rest = { ...p }
    delete rest.children
    delete rest.prefetch
    return <a {...(rest as Record<string, string>)}>{p.children as never}</a>
  },
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }) }))
vi.mock('@/app/(main)/library/vocab/actions', () => ({ subscribeSet: vi.fn() }))
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ error: () => {} }) }))
vi.mock('@/lib/supabase/client', () => {
  const chain: Record<string, unknown> = {}
  for (const k of ['select', 'eq', 'order', 'limit', 'maybeSingle', 'single']) chain[k] = () => chain
  chain.insert = () => { h.insert++; return chain }
  chain.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok)
  const client = { from: () => chain, rpc: async () => { h.rpc++; return { data: null, error: null } }, auth: { getUser: async () => ({ data: { user: null } }) } }
  return { createClient: () => client }
})

const { DiagnosticClient } = await import('../DiagnosticClient')

const src = (known: string | null | undefined): StoryAuthSource => ({
  subscribe: () => () => {},
  currentUserId: () => new Promise(() => {}),
  testOnlyKnownUserId: () => known,
})
const KV = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const html = (viewerId: string | null, known: string | null | undefined) =>
  renderToString(<DiagnosticClient viewerId={viewerId} authSource={src(known)} storage={KV} now={() => 0} />)

describe('첫 렌더(결과 전) — 읽기 링크 없음', () => {
  it.each([
    ['본인 확인(same)', 'user-a', 'user-a'],
    ['확인 중(checking)', 'user-a', undefined],
    ['계정 바뀜(changed)', 'user-a', 'user-b'],
    ['비로그인', null, null],
  ] as const)('%s', (_n, viewer, known) => {
    h.links.length = 0
    const out = html(viewer, known)
    expect(out).not.toContain('/library/scripts')
    expect(out).not.toContain('읽을 짧은 글 직접 고르기')
    expect(h.links).toEqual([])
    expect(h.insert + h.rpc).toBe(0)
  })
})

describe('결선 — 영역 진단 결과 분기에만', () => {
  const code = fs.readFileSync(path.join(__dirname, '../DiagnosticClient.tsx'), 'utf8').replace(/\r\n/g, '\n')
  const trackStart = code.indexOf('        if (isTrack) {')
  const trackEnd = code.indexOf('\n        }\n', trackStart)
  const track = code.slice(trackStart, trackEnd)
  it('정확한 경로 · prefetch=false · 쿼리 플래그 없음 · 다른 진단 받기 유지', () => {
    expect(track).toContain('href="/library/scripts"')
    expect(track).toContain('prefetch={false}')
    expect(track).toContain('다른 진단 받기')
    expect(track).toMatch(/setError\(null\)\s+setPhase\('start'\)/)
    expect(code.match(/\/library\/scripts/g)).toHaveLength(1)
  })
  it('수준 맞춤이 아님을 바로 옆에서 말한다', () => {
    expect(track).toContain('어휘 진단과는 별개예요')
    expect(track).toContain('읽기 수준 추천이 아니라')
  })
  it('기본 · 종합 진단 경로(추천 단어장 → 첫 카드)는 그대로', () => {
    const rest = code.slice(trackEnd)
    expect(rest).toContain('startWithRecommendation(first)')
    expect(rest).not.toContain('/library/scripts')
  })
  it('결과 화면(phase results) 안에서만 — view 경계는 기존 personalOk', () => {
    expect(trackStart).toBeGreaterThan(code.indexOf("// phase === 'results'"))
    expect(code).toContain("const view: Phase = personalOk ? phase : 'start'")
  })
})
