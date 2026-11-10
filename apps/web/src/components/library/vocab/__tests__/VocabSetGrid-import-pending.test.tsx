// apps/web/src/components/library/vocab/__tests__/VocabSetGrid-import-pending.test.tsx
// 서버가 가려낸 담기 부분 성공 세트(importPendingIds) — 새로고침 뒤에도 「구독 중」이 아니라 「다시 담기」로 그린다.
//   (a) importPendingIds 의 세트: 「다시 담기」 목록에 있고 카드는 구독 상태가 아니다(추가 단추 → subscribeSet 재호출 경로) · 「내 단어장만」 수에서 빠진다
//   (b) importPendingIds 가 없으면 예전 그대로(목록 없음 · 구독 카드)
// 대역: next/navigation · 계측 · 선반 · 모달 · 토스트. 평탄 그리드(?sort=most_words)로 카드 단추를 읽는다.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => '/library/vocab',
  useSearchParams: () => new URLSearchParams('sort=most_words'),
}))
vi.mock('@/lib/analytics/client', () => ({ track: () => {} }))
vi.mock('@/components/library/vocab/VocabSetCarousel', () => ({ VocabSetCarousel: () => createElement('div', { 'data-testid': 'carousel' }) }))
vi.mock('@/components/library/vocab/VocabSetPreviewModal', () => ({ VocabSetPreviewModal: () => null }))
vi.mock('@/components/library/vocab/SubscribeSuccessToast', () => ({ SubscribeSuccessToast: () => null }))

import { VocabSetGrid } from '@/components/library/vocab/VocabSetGrid'
import type { PublishedVocabSet } from '@/lib/library/vocab/queries'

const set = (id: string, title: string): PublishedVocabSet =>
  ({
    id, title, description: null, category: 'themed', categoryNode: null, additionalCategoryIds: [],
    cefrLevel: 'B1', coverEmoji: null, sortOrder: 0, wordCount: 40, subscriberCount: 3, createdAt: '2026-10-01T00:00:00Z',
    kind: null, coverImageUrl: null, coverImageMeta: null, brandFingerprint: null, ladderStep: null, brandFamily: null,
    brandLockup: null, slug: null, imprintCode: null, qa: null, level: null, ownedCount: 0,
  })

const PENDING = set('11111111-1111-4111-8111-111111111111', '항해 단어')
const OWNED = set('22222222-2222-4222-8222-222222222222', '시장 단어')

function render(importPendingIds?: string[]): string {
  return renderToStaticMarkup(
    createElement(VocabSetGrid, {
      sets: [PENDING, OWNED],
      subscribedIds: [PENDING.id, OWNED.id],
      importPendingIds,
      isLoggedIn: true,
      userVLevel: 0,
      recommended: [],
    }),
  )
}

describe('VocabSetGrid — 서버가 가려낸 담기 부분 성공', () => {
  it('(a) 「다시 담기」 목록 · 구독 카드 아님 · 내 단어장만 수에서 제외', () => {
    const html = render([PENDING.id])
    expect(html).toContain('data-testid="vocab-import-retry"')
    expect(html).toContain('다시 담기')
    expect(html).toContain('항해 단어</span> — 단어 담기를 마치지 못했어요')
    // 부분 성공 카드는 「추가」 단추(subscribeSet 재호출 경로), 구독 카드는 「제외」 단추
    expect(html).toContain('항해 단어 내 단어장에 추가')
    expect(html).toContain('시장 단어 내 학습에서 제외')
    // 「내 단어장만」 수 1
    expect(html).toMatch(/내 단어장만<span[^>]*>1<\/span>/)
  })

  it('(b) importPendingIds 없음 → 목록 없음 · 두 카드 모두 구독', () => {
    const html = render()
    expect(html).not.toContain('vocab-import-retry')
    expect(html).toContain('항해 단어 내 학습에서 제외')
    expect(html).toContain('시장 단어 내 학습에서 제외')
    expect(html).toMatch(/내 단어장만<span[^>]*>2<\/span>/)
  })
})
