// @vitest-environment happy-dom
// apps/web/src/components/csat/bundle/__tests__/item-flow.test.tsx
//
// 단독 문항 새 과정(지시 10 P5) — item-v1 자료가 공부 문항 하나짜리 흐름으로 바뀌고 묶음 라우트 · 채점 예외가 그 흐름 id 를 받는다.
// 도표 · 안내문 계산 장면 — 끝 박자에서 범주 · 단위 · 값 · 계산이 보이고, 원본 값이 없으면 방법만 보인다.
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { bundleAcceptEvidence, bundleHasItem, getBundle, getBundleLecture, isFlowId, itemFlowFor, itemRevealOf, pickFragment, publicBundleOf } from '@/lib/csat/bundles/load'
import type { CalcScene } from '@/lib/csat/bundles/model'
import { ITEM_FLOW_ID, itemFlowId, itemIdOfFlow } from '@/lib/csat/items/flow'

import { TypeAnswerScene } from '../TypeScenes'

function mount(node: ReactNode): HTMLElement {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const host = document.createElement('div')
  document.body.appendChild(host)
  act(() => createRoot(host).render(node))
  return host
}

describe('단독 문항 흐름', () => {
  const prev = process.env.CSAT_BUNDLE_SAMPLES
  beforeEach(() => {
    process.env.CSAT_BUNDLE_SAMPLES = '1'
  })
  afterEach(() => {
    process.env.CSAT_BUNDLE_SAMPLES = prev
  })

  it('흐름 id 는 item-<slug> 이고 자료가 있는 문항만 돌아온다', () => {
    expect(itemFlowId('2026#28')).toBe('item-2026-28')
    expect(ITEM_FLOW_ID.test('item-M2609-30')).toBe(true)
    expect(itemIdOfFlow('item-2026-28')).toBe('2026#28')
    expect(itemIdOfFlow('item-2026-99')).toBeNull()
    expect(isFlowId('item-2026-28')).toBe(true)
    expect(isFlowId('purpose-01')).toBe(true)
    expect(isFlowId('item-../x')).toBe(false)
  })

  it('스위치가 꺼지면 단독 흐름을 열지 않는다', () => {
    process.env.CSAT_BUNDLE_SAMPLES = ''
    expect(itemFlowFor('2026#28')).toBeNull()
    process.env.CSAT_BUNDLE_SAMPLES = '1'
    expect(itemFlowFor('2026#28')).toBe('item-2026-28')
    expect(itemFlowFor('2099#1')).toBeNull()
  })

  it('정의는 공부 문항 하나 · 분석 판본에 묶이고 첫 응답에는 정답을 싣지 않는다', () => {
    const def = getBundle('item-2026-28')!
    expect(def.items).toEqual([{ id: '2026#28', role: 'study', analysisVersion: expect.any(Number) }])
    const pub = publicBundleOf(def, { '2026#28': { label: '2026 수능 28번', analysisVersion: def.items[0].analysisVersion, sentences: [10, 20], judgeable: true } }, '안내문')
    expect(pub.items[0].judgeable).toBe(true)
    expect(JSON.stringify(pub)).not.toMatch(/evidence|lureHow|typeScene/)
    // 판본이 다르면 받지 않는다
    const stale = publicBundleOf(def, { '2026#28': { label: 'x', analysisVersion: def.items[0].analysisVersion + 1, sentences: null, judgeable: true } }, '안내문')
    expect(stale.items[0].judgeable).toBe(false)
  })

  it('공개 뒤 자료 · 강의 조각은 묶음과 같은 길로 나온다', () => {
    const def = getBundle('item-2026-28')!
    const reveal = itemRevealOf(def, '2026#28')!
    expect(reveal.evidence.length).toBeGreaterThan(0)
    expect(reveal.typeScene?.kind).toBe('calc')
    const lec = getBundleLecture('item-2026-28')!
    expect(pickFragment(lec, { kind: 'open', itemId: '2026#28', choice: null, size: null, reveal: false })?.kind).toBe('open')
    expect(pickFragment(lec, { kind: 'transform', itemId: '2026#28', choice: null, size: null, reveal: false })).toBeNull()
    expect(pickFragment(lec, { kind: 'transform', itemId: '2026#28', choice: null, size: null, reveal: true })?.kind).toBe('transform')
  })

  it('판단 제출의 묶음 예외 · 허용 근거가 흐름 id 에도 걸린다', () => {
    expect(bundleHasItem('item-2026-43', '2026#43')).toBe(true)
    expect(bundleHasItem('item-2026-43', '2026#44')).toBe(false)
    const def = getBundle('item-2026-43')!
    expect(bundleAcceptEvidence('item-2026-43', '2026#43')).toEqual(def.acceptEvidence?.['2026#43'] ?? [])
  })
})

describe('도표 · 안내문 계산 장면', () => {
  const notice = itemRevealOf(getBundle('item-2026-28')!, '2026#28')!.typeScene as CalcScene

  it('끝 박자 — 어긋난 계산 줄이 표시되고 정답이 잠긴다', () => {
    const host = mount(<TypeAnswerScene scene={notice} answer={4} beat={3} />)
    expect(host.querySelector('[data-testid="bundle-calc"]')?.getAttribute('data-source')).toBe('notice')
    expect(host.querySelectorAll('[data-testid="bundle-calc-off"]').length).toBe(notice.rows.filter((r) => r.off).length)
    expect(host.querySelector('[data-testid="bundle-answer"]')?.textContent).toBe('④')
  })

  it('첫 박자 — 정답은 비어 있다', () => {
    const host = mount(<TypeAnswerScene scene={notice} answer={4} beat={0} />)
    expect(host.querySelector('[data-testid="bundle-answer"]')?.textContent).toBe('')
  })

  it('도표 원본 값이 없으면 값 대신 방법만 — 정답 원도 그리지 않는다', () => {
    const chart: CalcScene = {
      kind: 'calc',
      source: 'chart',
      rows: [
        { choice: '①', cat: '2020년 남학생', unit: '% 비율', value: null, how: '두 해 비율을 빼서 증감을 본다' },
        { choice: '②', cat: '여학생 순위', unit: '순위', value: null, how: '같은 해 범주끼리 크기를 줄 세운다' },
      ],
      content: '원본 도표 확인 뒤 계산한다',
      pick: '일치하지 않는 것을 찾는다',
    }
    const host = mount(<TypeAnswerScene scene={chart} answer={2} beat={3} />)
    expect(host.querySelector('[data-testid="bundle-calc"]')?.getAttribute('data-method')).toBe('true')
    expect(host.querySelectorAll('[data-testid="bundle-calc-novalue"]').length).toBe(2)
    expect(host.querySelector('[data-testid="bundle-answer"]')?.textContent).toBe('')
  })
})
