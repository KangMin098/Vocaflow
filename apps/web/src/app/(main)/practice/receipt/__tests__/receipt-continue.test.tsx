// apps/web/src/app/(main)/practice/receipt/__tests__/receipt-continue.test.tsx
// RECEIPT-LEARNING-CONTINUE-20261103 — 지난 기록(ready)에 「내 글 다시 읽기」 · 「이 글의 단어 보기」 보조 링크.
//   (1) 순수 결정(readReceiptContinuation): 같은 주인만 · vocab set/text/unknown · loader 실패 · 예외 · 다른 주인 · ready 아님/viewer 없음 = loader 0회.
//   (2) 실제 page.tsx 조립(서버 렌더): 같은 신원 확인(same)일 때 링크 정확한 주소 · 미리 가져오기 없음 · 기록 내용(그때 문항 · 답 · 피드백)은
//       링크 유무와 무관하게 같다 · 확인 중(checking) · 계정 바뀜(changed)이면 기록과 함께 링크도 숨는다.
//   대역: 영수증 읽기 · loader · 신원 경계(useStoryAuthGuard) · next/link. 실제 Auth · DB 0.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ArticlePracticeLoad } from '@/lib/learner/article-practice-actions'
import type { ArticlePracticeReceiptView, ReadyReceipt } from '@/lib/learner/article-feedback-receipt/types'

const h = vi.hoisted(() => ({
  view: null as unknown,
  viewerId: 'user-a' as string | null,
  load: null as unknown as (id: string) => Promise<unknown>,
  loadCalls: [] as string[],
  auth: 'same' as 'same' | 'checking' | 'changed',
}))

vi.mock('server-only', () => ({}))
vi.mock('next/link', () => ({
  default: ({ href, prefetch, children, ...rest }: { href: string; prefetch?: boolean; children: React.ReactNode }) => (
    <a href={href} data-prefetch={String(prefetch)} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock('@/lib/learner/article-feedback-receipt/repository.server', () => ({
  readArticlePracticeReceiptForViewer: async () => ({ view: h.view, viewerId: h.viewerId }),
}))
vi.mock('@/lib/learner/article-practice-actions', () => ({
  loadArticlePractice: async (id: string) => {
    h.loadCalls.push(id)
    return h.load(id)
  },
}))
vi.mock('@/components/library/story/use-story-auth-guard', () => ({
  useStoryAuthGuard: () => ({ guard: { status: h.auth }, status: h.auth }),
}))

import { readReceiptContinuation } from '@/lib/learner/receipt-continue.server'
import ReceiptPage from '../[attemptId]/page'

const ARTICLE = '11111111-1111-4111-8111-111111111111'
const TEXT = '22222222-2222-4222-8222-222222222222'
const SET = '33333333-3333-4333-8333-333333333333'
const ATTEMPT = '44444444-4444-4444-8444-444444444444'

const ready = (): ReadyReceipt => ({
  schema: 'vocaflow.article-practice-receipt/1' as ReadyReceipt['schema'],
  state: 'ready',
  attemptId: ATTEMPT,
  capturedAt: '2026-11-01T03:00:00Z',
  itemType: 'title',
  articleId: ARTICLE,
  presentation: { stem_ko: '알맞은 제목은?', passage: 'Lincoln spoke briefly.', choices: ['A short speech', 'A long war'], choice_language: 'en' },
  submittedChoiceIndex: 1,
  correct: false,
  returned: { answerIndex: 0, explanation_ko: '짧은 연설이 중심이다.' },
  feedbackRevisionId: 'rev-1',
  currentFeedbackChanged: false,
})
const okLoad = (vocab: Extract<ArticlePracticeLoad, { ok: true }>['vocab'], ownerId = 'user-a'): ArticlePracticeLoad =>
  ({ ok: true, textId: TEXT, ownerId, items: [], vocab, readingText: null, presentations: {} }) as ArticlePracticeLoad

beforeEach(() => {
  h.view = ready()
  h.viewerId = 'user-a'
  h.loadCalls = []
  h.auth = 'same'
  h.load = async () => okLoad({ kind: 'set', setId: SET })
})

describe('readReceiptContinuation — 순수 결정', () => {
  const run = (view: ArticlePracticeReceiptView, viewer: string | null, load: (id: string) => Promise<ArticlePracticeLoad>) => {
    const calls: string[] = []
    return readReceiptContinuation(view, viewer, async (id) => (calls.push(id), load(id))).then((r) => ({ r, calls }))
  }

  it('같은 주인 · vocab=set → 내 글 + 그 세트 단어 목록', async () => {
    const { r, calls } = await run(ready(), 'user-a', async () => okLoad({ kind: 'set', setId: SET }))
    expect(calls).toEqual([ARTICLE])
    expect(r).toEqual({ textHref: `/text/${TEXT}`, wordsHref: `/wordvault/browse?filter=${encodeURIComponent(`set:${SET}`)}&from=${encodeURIComponent(`/text/${TEXT}`)}` })
  })
  it('vocab=text → 그 본인 글 범위 단어', async () => {
    const { r } = await run(ready(), 'user-a', async () => okLoad({ kind: 'text' }))
    expect(r).toEqual({ textHref: `/text/${TEXT}`, wordsHref: `/wordvault/browse?filter=${encodeURIComponent(`text:${TEXT}`)}&from=${encodeURIComponent(`/text/${TEXT}`)}` })
  })
  it('vocab=unknown → 내 글만 · 단어 링크 없음', async () => {
    const { r } = await run(ready(), 'user-a', async () => okLoad({ kind: 'unknown' }))
    expect(r).toEqual({ textHref: `/text/${TEXT}`, wordsHref: null })
  })
  it('loader 실패(ok:false) · 예외 · 다른 주인 → null(링크만 숨김)', async () => {
    expect((await run(ready(), 'user-a', async () => ({ ok: false, reason: 'lookup_failed' }) as ArticlePracticeLoad)).r).toBeNull()
    expect((await run(ready(), 'user-a', async () => { throw new Error('net') })).r).toBeNull()
    expect((await run(ready(), 'user-a', async () => okLoad({ kind: 'set', setId: SET }, 'user-b'))).r).toBeNull()
  })
  it('ready 아님 · 읽은 사람 없음 → loader 0회', async () => {
    for (const v of [
      { state: 'legacy_summary', attemptId: ATTEMPT, correct: true, respondedAt: '2026-11-01T03:00:00Z' },
      { state: 'withheld', attemptId: ATTEMPT },
      { state: 'not_found' },
      { state: 'signed_out' },
      { state: 'invalid' },
      { state: 'unavailable', reason: 'error' },
    ] as ArticlePracticeReceiptView[]) {
      const { r, calls } = await run(v, 'user-a', async () => okLoad({ kind: 'text' }))
      expect(r).toBeNull()
      expect(calls).toEqual([])
    }
    const { calls } = await run(ready(), null, async () => okLoad({ kind: 'text' }))
    expect(calls).toEqual([])
  })
})

describe('실제 page.tsx 조립(서버 렌더)', () => {
  const render = async () => renderToStaticMarkup(await ReceiptPage({ params: { attemptId: ATTEMPT } }))
  /** 링크 두 개를 뺀 기록 본문 — 링크 유무와 무관하게 같아야 한다 */
  const historical = (html: string) =>
    html.replace(/<a [^>]*data-testid="receipt-(read-text|scope-words)"[^>]*>[^<]*<\/a>/g, '')

  it('same · 같은 주인 → 연습 다시 열기 + 내 글 + 단어(정확한 주소 · prefetch=false)', async () => {
    const html = await render()
    expect(h.loadCalls).toEqual([ARTICLE])
    expect(html).toContain('data-testid="receipt-practice-again"')
    expect(html).toMatch(new RegExp(`href="/text/${TEXT}" data-prefetch="false"[^>]*data-testid="receipt-read-text"`))
    // 단어 목록에서 같은 글로 돌아오는 from(확인된 본인 글) — HTML 속성에서는 & 가 &amp; 로 나온다
    expect(html).toContain(`href="/wordvault/browse?filter=${encodeURIComponent(`set:${SET}`)}&amp;from=${encodeURIComponent(`/text/${TEXT}`)}"`)
    expect(html).toMatch(/data-prefetch="false"[^>]*data-testid="receipt-scope-words"/)
  })

  it('기록 내용은 링크 유무와 무관하게 같다(loader 실패 · 다른 주인 · 예외)', async () => {
    const withLinks = historical(await render())
    for (const load of [
      async () => ({ ok: false, reason: 'lookup_failed' }),
      async () => okLoad({ kind: 'set', setId: SET }, 'user-b'),
      async () => { throw new Error('net') },
    ]) {
      h.load = load
      const html = await render()
      expect(html).not.toContain('receipt-read-text')
      expect(html).not.toContain('receipt-scope-words')
      expect(html).toBe(withLinks)
      expect(html).toContain('짧은 연설이 중심이다.')
      expect(html).toContain('data-testid="receipt-practice-again"')
    }
  })

  it('확인 중(checking) · 계정 바뀜(changed) → 기록과 함께 링크도 숨김', async () => {
    for (const a of ['checking', 'changed'] as const) {
      h.auth = a
      const html = await render()
      expect(html).toContain('data-testid="receipt-viewer-hidden"')
      expect(html).not.toContain('receipt-read-text')
      expect(html).not.toContain('receipt-scope-words')
      expect(html).not.toContain('짧은 연설이 중심이다.')
    }
  })

  it('ready 아님(legacy · unavailable) → loader 0회 · 링크 없음', async () => {
    for (const v of [
      { state: 'legacy_summary', attemptId: ATTEMPT, correct: true, respondedAt: '2026-11-01T03:00:00Z' },
      { state: 'unavailable', reason: 'error' },
    ]) {
      h.view = v
      h.loadCalls = []
      const html = await render()
      expect(h.loadCalls).toEqual([])
      expect(html).not.toContain('receipt-read-text')
    }
  })
})
