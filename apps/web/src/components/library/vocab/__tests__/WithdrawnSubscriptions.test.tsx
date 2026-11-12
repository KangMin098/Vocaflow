// apps/web/src/components/library/vocab/__tests__/WithdrawnSubscriptions.test.tsx
// @vitest-environment node
// WP-A — 회수된 단어장 구독: 「회수됨」 글자 그룹 · 구독일 · 44px 정리 버튼 · 단어는 남는다는 안내. 없으면 그리지 않는다.
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/app/(main)/library/vocab/actions', () => ({ unsubscribeSet: vi.fn(async () => ({ ok: true })) }))
import { WithdrawnSubscriptions } from '../WithdrawnSubscriptions'

describe('WithdrawnSubscriptions', () => {
  it('renders a labelled withdrawn group with an unsubscribe action per row', () => {
    const html = renderToString(
      createElement(WithdrawnSubscriptions, {
        items: [{ setId: 's1', subscribedAt: '2026-10-01T00:00:00Z' }, { setId: 's2', subscribedAt: 'bad' }],
        onChanged: () => {},
      }),
    )
    expect(html).toContain('data-withdrawn-sets')
    expect(html).toContain('회수됨<!-- --> 단어장 <!-- -->2<!-- -->개')
    expect(html).toContain('2026.10.01 구독')
    expect(html.match(/구독 정리/g)?.length).toBe(2)
    expect(html).toContain('min-h-[44px]')
    expect(html).toContain('focus-visible:outline')
    expect(html).toContain('단어는 지워지지 않아요')
  })
  it('renders nothing when there are no withdrawn subscriptions', () => {
    expect(renderToString(createElement(WithdrawnSubscriptions, { items: [], onChanged: () => {} }))).toBe('')
  })
})
