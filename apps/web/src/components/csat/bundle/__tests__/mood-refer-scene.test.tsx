// @vitest-environment happy-dom
// apps/web/src/components/csat/bundle/__tests__/mood-refer-scene.test.tsx
//
// 심경 · 지칭 유형 장면(지시 10 P5) — 끝 박자에서 무엇이 무엇으로 갔는지 읽히고, 그 전에는 정답이 잠겨 있다.
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'

import type { TypeScene } from '@/lib/csat/bundles/model'
import items2026 from '@/lib/csat/items/2026.json'
import itemsM1809 from '@/lib/csat/items/M1809.json'

import { TypeAnswerScene } from '../TypeScenes'

function mount(node: ReactNode): HTMLElement {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const host = document.createElement('div')
  document.body.appendChild(host)
  act(() => createRoot(host).render(node))
  return host
}

type Items = { items: Record<string, { typeScene?: TypeScene }> }
const sceneOf = (f: unknown, id: string) => (f as Items).items[id]?.typeScene as TypeScene

describe('심경 장면', () => {
  const scene = sceneOf(items2026, '2026#19')
  it('금표본에 심경 장면 자료가 있다', () => expect(scene.kind).toBe('mood'))
  it('끝 박자 — 앞 감정 → 전환 → 뒤 감정, 정답이 잠긴다', () => {
    const host = mount(<TypeAnswerScene scene={scene} answer={1} beat={3} />)
    expect(host.querySelector('[data-testid="bundle-mood-turn"]')?.textContent).toContain('Suddenly')
    expect(host.querySelector('[data-testid="bundle-answer"]')?.textContent).toBe('①')
  })
  it('첫 박자 — 정답은 아직 비어 있다', () => {
    const host = mount(<TypeAnswerScene scene={scene} answer={1} beat={0} />)
    expect(host.querySelector('[data-testid="bundle-answer"]')?.textContent).toBe('')
  })
})

describe('지칭 장면', () => {
  for (const [file, id, answer, mark] of [[items2026, '2026#44', 3, '(c)'], [itemsM1809, 'M1809#30', 5, '⑤']] as const) {
    it(`${id} — 주인이 다른 하나만 갈라진다`, () => {
      const scene = sceneOf(file, id)
      expect(scene.kind).toBe('refer')
      if (scene.kind !== 'refer') return
      expect(scene.marks.filter((m) => m.odd).map((m) => m.n)).toEqual([mark])
      const host = mount(<TypeAnswerScene scene={scene} answer={answer} beat={3} />)
      expect(host.querySelector('[data-testid="bundle-refer-odd"]')?.textContent).not.toBe('')
      expect(host.querySelector('[data-testid="bundle-transform"]')?.getAttribute('data-kind') ?? 'refer').toBe('refer')
    })
  }
})
