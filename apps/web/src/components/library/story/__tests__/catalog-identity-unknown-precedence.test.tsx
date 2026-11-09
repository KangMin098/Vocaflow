// apps/web/src/components/library/story/__tests__/catalog-identity-unknown-precedence.test.tsx
// 서가 — 서버의 로그인 확인이 일시 실패(signedIn=false · progressError)했는데 브라우저는 로그인돼 있으면,
//   경계(guard)는 viewerId=null 과 다른 uid 를 보고 「바뀜」을 말한다. 그것은 로그인이 바뀐 것도 진도를 지운 것도 아니다 —
//   「로그인 상태가 바뀌었어요 — 내 진도를 지웠어요」(거짓) 대신 T-0467 「확인하지 못했어요 + 다시 시도」가 보여야 한다.
//   renderToString(node) — effect 는 돌지 않는다. 신원은 시험 전용 동기 원천으로 준다.
// @vitest-environment node
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { StoryCatalogPageState } from '@/lib/library/story/learner-types'

import { StoryCatalog } from '../StoryCatalog'
import type { StoryAuthSource } from '../use-story-auth-guard'
import { VIEWER, catalogGuidance, progressRow, release } from './fixtures'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/library/stories',
  useSearchParams: () => new URLSearchParams(''),
}))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))

const knownAuth = (userId: string | null | undefined): StoryAuthSource => ({
  subscribe: () => () => {},
  currentUserId: () => new Promise<string | null>(() => {}),
  testOnlyKnownUserId: () => userId,
})
const temporary = { ok: false as const, code: 'temporary' as const, message: '잠시 연결이 불안정해요.', retryable: true }
const ready = (over: Partial<Extract<StoryCatalogPageState, { status: 'ready' }>>): StoryCatalogPageState => ({
  status: 'ready', signedIn: false, viewerId: null, releases: [release()], progress: null, progressError: null, guidance: catalogGuidance(), ...over,
})
const render = (state: StoryCatalogPageState, browser: string | null | undefined) =>
  renderToString(<StoryCatalog state={state} onEvent={vi.fn()} authSource={knownAuth(browser)} />)

describe('StoryCatalog — 로그인 확인 일시 실패 vs 로그인 바뀜', () => {
  it('서버 확인 실패 + 브라우저 로그인 → 「확인하지 못했어요」 만, 「바뀌었어요 — 내 진도를 지웠어요」 없음', () => {
    const html = render(ready({ progressError: temporary }), VIEWER)
    expect(html).toContain('data-story-identity="unknown"')
    expect(html).toContain('로그인 상태를 확인하지 못했어요')
    expect(html).not.toContain('data-story-auth="changed"')
    expect(html).not.toContain('내 진도를 지웠어요')
  })

  it('서버 확인 실패 + 브라우저 비로그인 → 같은 「확인하지 못했어요」(기존 T-0467 그대로)', () => {
    const html = render(ready({ progressError: temporary }), null)
    expect(html).toContain('data-story-identity="unknown"')
    expect(html).not.toContain('data-story-auth="changed"')
  })

  it('확정된 로그아웃(progressError 없음) + 브라우저 로그인 → 진짜 바뀜 안내는 그대로', () => {
    const html = render(ready({}), VIEWER)
    expect(html).toContain('data-story-auth="changed"')
    expect(html).not.toContain('data-story-identity="unknown"')
  })

  it('로그인 서가(viewerId 일치) 의 진도 조회 실패는 진도 오류 안내 — 바뀜 · 확인 실패 안내 없음', () => {
    const html = render(ready({ signedIn: true, viewerId: VIEWER, progress: [progressRow()], progressError: temporary }), VIEWER)
    expect(html).toContain('data-story-progress="error"')
    expect(html).not.toContain('data-story-auth="changed"')
    expect(html).not.toContain('data-story-identity="unknown"')
  })
})
