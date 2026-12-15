// apps/web/src/components/kids/guide/__tests__/guardian-explore.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { GuardianExploreCard } from '../GuardianExploreCard'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLDivElement, root: Root
afterEach(() => { act(() => root.unmount()); host.remove() })
const mount = async (node: React.ReactNode) => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); await act(async () => root.render(node)) }

describe('GuardianExploreCard (STEM L7)', () => {
  it('shows the six fields, at most two questions, and thoughts without marks', async () => {
    await mount(<GuardianExploreCard unit={{ title: '식물', meets: '씨앗이 자라는 데 필요한 것', questions: ['물이 없으면?', '빛이 없으면?', '세 번째'], homeTry: { text: '콩을 젖은 휴지에 올려 두기', materials: ['콩', '휴지'] }, findAtHome: '집에서 씨앗 찾기', misconception: '식물은 흙만 먹고 자란다', thoughts: [{ question: 'What do seeds need?', picked: 'water' }], skills: ['observe', 'predict'] }} />)
    for (const text of ['이번 탐험에서 만나는 것', '같이 이야기해 볼 질문', '집에서 해 보기', '준비물: 콩, 휴지', '우리 집에서 찾아보기', '자주 헷갈리는 생각', '이번 주에 한 생각', '관찰 · 예상']) expect(host.textContent).toContain(text)
    expect(host.textContent).not.toContain('세 번째')
    expect(host.textContent).not.toMatch(/틀렸|정답|맞았/)
  })
  it('draws nothing without a unit and skips empty fields', async () => {
    await mount(<GuardianExploreCard unit={null} />)
    expect(host.innerHTML).toBe('')
    act(() => root.unmount()); host.remove()
    await mount(<GuardianExploreCard unit={{ title: 't', meets: 'm', questions: [], homeTry: null, findAtHome: null, misconception: null, thoughts: [], skills: [] }} />)
    expect(host.textContent).not.toContain('집에서 해 보기')
  })
})
