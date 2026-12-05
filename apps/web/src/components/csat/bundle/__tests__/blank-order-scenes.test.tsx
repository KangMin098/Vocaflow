// @vitest-environment happy-dom
// apps/web/src/components/csat/bundle/__tests__/blank-order-scenes.test.tsx
//
// 빈칸 두 개 · 장문 순서 장면(지시 10 P5) — 금표본 자료로 끝 화면이 한 쌍만 남기고, 사슬 순서가 정답 선지와 같은지 본다.
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'

import type { Blank2Scene, ChainScene, TypeScene } from '@/lib/csat/bundles/model'
import y2015 from '@/lib/csat/items/2015.json'
import y2017 from '@/lib/csat/items/2017.json'
import y2026 from '@/lib/csat/items/2026.json'

import { survivors } from '../BlankOrderScenes'
import { TypeAnswerScene } from '../TypeScenes'

type File = { items: Record<string, { note: { typeScene?: TypeScene } }> }
const sceneOf = (f: unknown, id: string) => (f as File).items[id].note.typeScene!

function mount(node: ReactNode): HTMLElement {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const host = document.createElement('div')
  document.body.appendChild(host)
  act(() => createRoot(host).render(node))
  return host.querySelector('[data-testid="bundle-transform"]') as HTMLElement
}

const BLANK2: [unknown, string, number][] = [
  [y2015, '2015#34', 1],
  [y2017, '2017#42', 4],
]

describe('빈칸 두 개 장면', () => {
  it.each(BLANK2)('%#: 두 칸 조건을 다 지난 선지는 정답 하나뿐이다', (f, id, answer) => {
    const s = sceneOf(f, id) as Blank2Scene
    expect(s.kind).toBe('blank2')
    expect(survivors(s, s.slots.length)).toEqual([answer])
    // 한 칸만 걸었을 때는 정답이 살아 있다
    expect(survivors(s, 1)).toContain(answer)
  })

  it('끝 화면 — 빠진 쌍은 회색, 남은 쌍 하나 · 정답 고리', () => {
    const stage = mount(<TypeAnswerScene scene={sceneOf(y2015, '2015#34')} answer={1} beat={3} />)
    expect(stage.dataset.kind).toBe('blank2')
    const rows = [...stage.querySelectorAll('[data-testid="bundle-blank2-pair"]')]
    expect(rows.filter((r) => r.getAttribute('data-out') === 'false')).toHaveLength(1)
    expect(stage.querySelectorAll('[data-testid="bundle-blank2-slot"]')).toHaveLength(2)
  })

  it('첫 박자 — (A) 칸만 걸려 두 쌍이 남는다', () => {
    const stage = mount(<TypeAnswerScene scene={sceneOf(y2015, '2015#34')} answer={1} beat={1} />)
    const left = [...stage.querySelectorAll('[data-testid="bundle-blank2-pair"]')].filter((r) => r.getAttribute('data-out') === 'false')
    expect(left).toHaveLength(2)
  })
})

describe('장문 순서 장면', () => {
  it('고리 셋이 (A)에서 시작해 정답 배열 (D)-(C)-(B)로 이어진다', () => {
    const s = sceneOf(y2026, '2026#43') as ChainScene
    expect(s.kind).toBe('chain')
    expect(s.links[0].from).toBe('(A)')
    for (let i = 1; i < s.links.length; i++) expect(s.links[i].from).toBe(s.links[i - 1].to)
    expect(s.links.map((l) => l.to).join('-')).toBe('(D)-(C)-(B)')
    for (const l of s.links) for (const q of [l.tail, l.head]) expect(q.split(/\s+/).length).toBeLessThanOrEqual(6)
  })

  it('끝 화면 — 사슬 순서와 정답 고리', () => {
    const stage = mount(<TypeAnswerScene scene={sceneOf(y2026, '2026#43')} answer={5} beat={3} />)
    expect(stage.dataset.kind).toBe('chain')
    expect(stage.querySelector('[data-testid="bundle-chain-order"]')!.textContent).toBe('(A) → (D) → (C) → (B)')
    expect(stage.querySelectorAll('[data-testid="bundle-chain-link"]')).toHaveLength(3)
  })
})
