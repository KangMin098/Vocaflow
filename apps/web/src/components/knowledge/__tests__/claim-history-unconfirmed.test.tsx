// apps/web/src/components/knowledge/__tests__/claim-history-unconfirmed.test.tsx
// U02(T-0324) — 최근 기록의 claimHit=null 은 「놓침」이 아니라 「판정 없음」이다. 이진 data-hit 로 false 처럼 적지 않는다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const requests = vi.hoisted(() => ({ count: 0 }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }) }))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => {
    requests.count += 1
    throw new Error('no client in render')
  },
}))

import { ClaimPractice } from '../ClaimPractice'

type History = Parameters<typeof ClaimPractice>[0]['history']

const judgement = { state: 'unconfirmed' as const, n: 1, hits: 0, message: '기록이 더 쌓이면 판단해요.' }
const pool = [
  { itemId: 'i1', no: 22, examLabel: '2025 6월', typeId: 'claim', phase: 'practice' as const, kind: 'annotated' as const, bars: [1, 2, 3], relationSentence: null, done: false },
]

function render(history: History) {
  return renderToStaticMarkup(
    <ClaimPractice preview={false} judgement={judgement} pool={pool} initialItemId={null} recommendedItemId={null} history={history} />,
  )
}

function items(html: string) {
  const list = html.match(/<ol[^>]*aria-label="최근 기록"[^>]*>(.*?)<\/ol>/)
  if (!list) return []
  return [...list[1].matchAll(/<li([^>]*)>(.*?)<\/li>/g)].map((m) => ({ attrs: m[1], text: m[2].replace(/<!-- -->/g, '') }))
}

describe('ClaimPractice 최근 기록 — 판정 없음', () => {
  it('true/false/null 섞인 기록을 순서·개수 그대로, null 은 「판정 없음」 + 이진 data-hit 없음', () => {
    const html = render([
      { phase: 'practice', claimHit: true, helpLevel: 'independent' },
      { phase: 'transfer', claimHit: null, helpLevel: 'viewed_first' },
      { phase: 'practice', claimHit: false, helpLevel: 'independent' },
      { phase: 'practice', claimHit: null, helpLevel: 'independent' },
      { phase: 'transfer', claimHit: false, helpLevel: 'viewed_first' },
    ])
    const li = items(html)
    expect(li.map((l) => l.text)).toEqual([
      '찾음',
      '판정 없음 · 다른 유형 · 해설 먼저',
      '놓침',
      '판정 없음',
      '놓침 · 다른 유형 · 해설 먼저',
    ])
    expect(li[0].attrs).toContain('data-hit="true"')
    expect(li[2].attrs).toContain('data-hit="false"')
    for (const n of [li[1], li[3]]) {
      expect(n.attrs).not.toContain('data-hit')
      expect(n.attrs).toContain('data-grade="ungraded"')
      expect(n.text).not.toContain('놓침')
    }
    expect(li[0].attrs).not.toContain('data-grade')
    expect(li[2].attrs).not.toContain('data-grade')
  })

  it('빈 기록은 목록을 그리지 않는다 · 현재 상태 표시는 그대로', () => {
    const html = render([])
    expect(html).not.toContain('aria-label="최근 기록"')
    expect(html).toContain('아직 판단하지 않음')
    expect(html).toContain(judgement.message)
  })

  it('새 history 를 넘기면 그 값만 그린다(이전 값 잔존 없음)', () => {
    const first = items(render([{ phase: 'practice', claimHit: false, helpLevel: 'independent' }]))
    expect(first.map((l) => l.text)).toEqual(['놓침'])
    const next = items(render([{ phase: 'practice', claimHit: null, helpLevel: 'independent' }, { phase: 'practice', claimHit: true, helpLevel: 'independent' }]))
    expect(next.map((l) => l.text)).toEqual(['판정 없음', '찾음'])
  })

  it('렌더는 요청을 만들지 않는다', () => {
    render([{ phase: 'practice', claimHit: null, helpLevel: 'independent' }])
    expect(requests.count).toBe(0)
  })
})
