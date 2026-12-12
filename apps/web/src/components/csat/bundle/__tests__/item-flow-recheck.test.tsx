// @vitest-environment happy-dom
// apps/web/src/components/csat/bundle/__tests__/item-flow-recheck.test.tsx
//
// 지시 10 P5 — 단독 문항 재확인(?phase=delayed&src=)은 한 줄 · 강의 권유를 가린 채 판단부터 받고 delayed 로 기록한다.
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))

import { getBundle, publicBundleOf } from '@/lib/csat/bundles/load'

import { submitJudge } from '../bundle-api'
import { ItemFlow } from '../ItemFlow'

function mount(node: ReactNode): HTMLElement {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const host = document.createElement('div')
  document.body.appendChild(host)
  act(() => createRoot(host).render(node))
  return host
}

describe('단독 문항 재확인', () => {
  const prev = process.env.CSAT_BUNDLE_SAMPLES
  beforeEach(() => {
    process.env.CSAT_BUNDLE_SAMPLES = '1'
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })))
  })
  afterEach(() => {
    process.env.CSAT_BUNDLE_SAMPLES = prev
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  const flow = () => {
    const def = getBundle('item-2026-28')!
    return publicBundleOf(def, { '2026#28': { label: '2026 수능 28번', analysisVersion: def.items[0].analysisVersion, sentences: [10, 20], judgeable: true } }, '안내문')
  }

  it('재확인이면 강의 권유 없이 판단부터 — 한 줄은 가려 둔다', () => {
    const host = mount(<ItemFlow flow={flow()} fullHref="/x?view=full" recheck={{ src: '2025-28' }} />)
    expect(host.querySelector('[data-testid="item-flow"]')?.getAttribute('data-recheck')).toBe('true')
    expect(host.querySelector('[data-testid="bundle-recommend"]')).toBeNull()
    expect(host.querySelector('[data-testid="bundle-first-step"]')).not.toBeNull()
    expect(host.querySelector('[data-testid="bundle-take-line"]')).toBeNull()
    expect(host.textContent).toContain('한 줄은 가려 두었어요')
  })

  it('처음 진입은 그대로 강의 권유를 보인다', () => {
    const host = mount(<ItemFlow flow={flow()} fullHref="/x?view=full" />)
    expect(host.querySelector('[data-testid="item-flow"]')?.getAttribute('data-recheck')).toBeNull()
    expect(host.querySelector('[data-testid="bundle-recommend"]')).not.toBeNull()
  })

  it('재확인 제출은 phase=delayed · src 를 싣는다', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({}), { status: 200 }))
    vi.stubGlobal('fetch', f)
    await submitJudge({ slug: '2026-28', analysisVersion: 1, sessionId: 's', mutationId: 'm', commit: { choice: 1, evidenceSentence: 2, sec: 3, answeredAt: '2026-12-05T00:00:00.000Z', confidence: null }, phase: 'delayed', src: '2025-28' }).catch(() => null)
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, { body: string }])[1].body)
    expect(body.phase).toBe('delayed')
    expect(body.src).toBe('2025-28')
  })
})
