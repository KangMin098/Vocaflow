// apps/web/src/app/(main)/flashcard/__tests__/hub-total-unknown.test.tsx
// T-0511 — Flashcard 허브: 전체 단어 수를 세지 못했을 때(vocabTotalKnown=false) 「내 단어 N개 중 …」을 말하지 않는다.
//   N 은 그때 세션에 담긴 수로 채운 호환값이라 「225개 중 50개」 대신 「50개 중 50장」 같은 거짓 전체가 된다.
//   실제 FlashcardHubClient 정적 렌더. 대역: next/navigation · next/link. 실제 Auth/DB 없음.
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push() {} }), usePathname: () => '/flashcard', useSearchParams: () => new URLSearchParams() }))
vi.mock('next/link', async () => {
  const { createElement } = await import('react')
  return { default: ({ href, prefetch, children, ...rest }: { href: string; prefetch?: boolean; children: ReactNode }) => createElement('a', { ...rest, href, 'data-prefetch': String(prefetch) }, children) }
})

import { FlashcardHubClient } from '../FlashcardHubClient'
import type { SessionQueue } from '@/lib/learner/session-queue'

// 첫 카드는 복습 대상 — 「복습이 급한 것부터」가 사실인 큐. 전부 새 단어인 큐는 아래 별도 검사.
const words = (n: number) => Array.from({ length: n }, (_, i) => ({ word: `w${i}`, state: (i === 0 ? 'risk' : 'new') as 'risk' | 'new', overdue: i === 0 }))
const q = (o: Partial<SessionQueue> & { n: number }): SessionQueue => ({ words: words(o.n), vocabTotal: o.vocabTotal ?? o.n, vocabTotalKnown: o.vocabTotalKnown, capped: o.capped ?? false })
const render = (queue: SessionQueue) => renderToStaticMarkup(<FlashcardHubClient queue={queue} streak={3} />)

describe('전체 수 모름(vocabTotalKnown=false)', () => {
  for (const capped of [true, false]) {
    it(`capped=${capped} → 「내 단어 N개」 없음 · 라벨은 세션 수만`, () => {
      const html = render(q({ n: 50, vocabTotal: 50, vocabTotalKnown: false, capped }))
      expect(html).not.toContain('내 단어')
      expect(html).toContain('복습이 급한 것부터 담았어요')
      expect(html).toContain('20장')
      expect(html).not.toMatch(/\d+개 중/)
    })
  }
})

describe('전체 수 앎 — 그대로', () => {
  it('capped · known → 「내 단어 225개 중 복습이 급한 것부터」 · 「내 단어 225개 중 20장」', () => {
    const html = render(q({ n: 50, vocabTotal: 225, vocabTotalKnown: true, capped: true }))
    expect(html).toContain('내 단어 225개 중 복습이 급한 것부터 담았어요')
    expect(html).toContain('내 단어 225개 중 20장')
  })
  it('vocabTotalKnown 없음(예전 응답) → 앎으로 취급 · 문구 그대로', () => {
    const html = render(q({ n: 12, vocabTotal: 12 }))
    expect(html).toContain('내 단어 12개를 급한 순서로 담았어요')
    expect(html).toContain('내 단어 12개 중 12장')
  })
  it('빈 큐 → 0개 · 빈 안내', () => {
    const html = render(q({ n: 0, vocabTotal: 0, vocabTotalKnown: false }))
    expect(html).toContain('단어장에 단어를 추가하면 여기에 복습 카드가 채워져요')
    expect(html).toContain('0개')
  })
})

describe('세션이 전부 새 단어 — 「복습이 급한 것부터」라고 말하지 않는다', () => {
  it('capped · known · all new → 「내 단어 225개 중 새 단어부터」', () => {
    const queue: SessionQueue = {
      words: Array.from({ length: 50 }, (_, i) => ({ word: `n${i}`, state: 'new' as const, overdue: false })),
      vocabTotal: 225,
      vocabTotalKnown: true,
      capped: true,
    }
    const html = render(queue)
    expect(html).toContain('내 단어 225개 중 새 단어부터 담았어요')
    expect(html).not.toContain('복습이 급한')
  })
})
