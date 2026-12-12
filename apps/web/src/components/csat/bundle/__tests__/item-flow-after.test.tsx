// @vitest-environment happy-dom
// apps/web/src/components/csat/bundle/__tests__/item-flow-after.test.tsx
//
// 회귀(FULL_WALK): 전이 연결이 제출 전부터 보였다. ItemFlow `after` 칸은 공개 뒤 「한 줄」(take) 장면이 나온 다음에만 그린다.
import { act, createContext } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { PublicBundle } from '@/lib/csat/bundles/model'

type Phase = 'recall' | 'judge' | 'path' | 'take'
vi.mock('../BundleSteps', () => ({
  PaperReadyContext: createContext(null),
  trackStep: () => undefined,
  // 공부 문항 대역 — 단계 단추로 onPhase · onDone 을 부른다
  StudyItem: ({ onPhase, onDone }: { onPhase?: (p: Phase) => void; onDone: (r: unknown) => void }) => (
    <div>
      <button type="button" data-testid="to-path" onClick={() => onPhase?.('path')}>path</button>
      <button type="button" data-testid="to-take" onClick={() => onPhase?.('take')}>take</button>
      <button type="button" data-testid="to-done" onClick={() => onDone({})}>done</button>
    </div>
  ),
}))

import { ItemFlow } from '../ItemFlow'

const FLOW = { id: 'item-2017-33', typeId: 'R-BLANK', relationLabel: '빈칸 추론', items: [{ id: '2017#33', slug: '2017-33', label: '2017 수능 33번', judgeable: true }] } as unknown as PublicBundle

let host: HTMLElement | null = null
let root: Root | null = null
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
})
const mount = () => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root!.render(<ItemFlow flow={FLOW} fullHref="/x" after={<a href="/csat/item/2016-33" data-testid="transfer-link-open">다음</a>} />))
}
const q = (id: string) => host!.querySelector(`[data-testid="${id}"]`)
const click = (id: string) => act(() => (q(id) as HTMLElement).click())

describe('ItemFlow after — 전이 연결은 한 줄 뒤에만', () => {
  it('판단 · 공개 장면에서는 없고, 한 줄에 들어서면 보이고, 마침에도 남는다', () => {
    mount()
    expect(q('transfer-link-open')).toBeNull()
    click('to-path')
    expect(q('transfer-link-open')).toBeNull()
    click('to-take')
    expect(q('transfer-link-open')).not.toBeNull()
    click('to-done')
    expect(q('transfer-link-open')).not.toBeNull()
  })
  it('한 줄 없이 바로 마치는 유형도 마침에서 보인다', () => {
    mount()
    click('to-done')
    expect(q('transfer-link-open')).not.toBeNull()
  })
})
