// apps/web/src/app/(main)/spellforge/__tests__/hub-total-unknown.test.tsx
// T-0511 — SpellForge 허브: 전체 단어 수를 세지 못했을 때(vocabTotalKnown=false) 「내 단어 N개 중 M개」를 말하지 않는다.
//   실제 SpellForgeHubClient 정적 렌더. 대역: next/navigation · next/link. 실제 Auth/DB 없음.
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push() {} }), usePathname: () => '/spellforge', useSearchParams: () => new URLSearchParams() }))
vi.mock('next/link', async () => {
  const { createElement } = await import('react')
  return { default: ({ href, prefetch, children, ...rest }: { href: string; prefetch?: boolean; children: ReactNode }) => createElement('a', { ...rest, href, 'data-prefetch': String(prefetch) }, children) }
})

import { SpellForgeHubClient } from '../SpellForgeHubClient'
import type { SessionQueue } from '@/lib/learner/session-queue'

const words = (n: number) => Array.from({ length: n }, (_, i) => ({ word: `w${i}`, state: 'new' as const, overdue: false }))
const q = (o: Partial<SessionQueue> & { n: number }): SessionQueue => ({ words: words(o.n), vocabTotal: o.vocabTotal ?? o.n, vocabTotalKnown: o.vocabTotalKnown, capped: o.capped ?? false })
const render = (queue: SessionQueue) => renderToStaticMarkup(<SpellForgeHubClient queue={queue} recent={[]} best={null} />)

describe('SpellForge 전체 수 모름(vocabTotalKnown=false)', () => {
  it('→ 「내 단어 N개 중」 없음 · 라벨은 세션 수만', () => {
    const html = render(q({ n: 50, vocabTotal: 50, vocabTotalKnown: false, capped: true }))
    expect(html).not.toContain('내 단어')
    expect(html).not.toMatch(/\d+개 중/)
    expect(html).toContain('20개')
  })
})

describe('SpellForge 전체 수 앎 — 그대로', () => {
  it('known → 「내 단어 225개 중 20개」', () => {
    expect(render(q({ n: 50, vocabTotal: 225, vocabTotalKnown: true, capped: true }))).toContain('내 단어 225개 중 20개')
  })
  it('vocabTotalKnown 없음 → 앎으로 취급', () => {
    expect(render(q({ n: 12, vocabTotal: 12 }))).toContain('내 단어 12개 중 12개')
  })
  it('빈 큐 → 0개', () => {
    expect(render(q({ n: 0, vocabTotal: 0, vocabTotalKnown: false }))).toContain('0개')
  })
})
