// apps/web/src/components/kids/guide/__tests__/guardian-guide-today.test.tsx
// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GuardianGuideToday, type GuardianGuideLineView } from '../GuardianGuideToday'
import { PlayGuideMailCard } from '../PlayGuideMailCard'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLDivElement | null = null
let root: Root | null = null
const mount = async (node: ReactNode) => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); await act(async () => root!.render(node)) }
afterEach(() => { act(() => root?.unmount()); host?.remove(); host = null; root = null })
const byText = (selector: string, text: RegExp) => [...host!.querySelectorAll<HTMLElement>(selector)].find(el => text.test(el.textContent ?? ''))!

const line = (over: Partial<GuardianGuideLineView> = {}): GuardianGuideLineView => ({ bookId: 'b', readAt: '2026-12-15T01:00:00.000Z', line: '오늘 《X》에서 하나는 4라고 어림했고, 세어 보니 5였어요.', replies: ['직접 세어 봤구나!', '끝까지 알아냈네!', '다음 책도 같이 알아보자!'], materialsKo: null, reply: null, ...over })

describe('GuardianGuideToday', () => {
  it('shows the words met before the book with their layer (guardian only)', async () => {
    await mount(<GuardianGuideToday childId="c3" actions={{ lines: async () => ({ today: [line({ met: [{ word: 'loom', layer: 'story' }, { word: 'cat', layer: 'curriculum' }] })], week: [] }), reply: vi.fn() }} />)
    const text = host!.querySelector('.guide-guardian-met')!.textContent
    expect(text).toContain('loom(이야기 낱말)')
    expect(text).toContain('cat(교육과정)')
  })
  it('shows today\'s line and sends only a fixed choice index', async () => {
    const reply = vi.fn(async () => ({ reply: '끝까지 알아냈네!' }))
    await mount(<GuardianGuideToday childId="c" actions={{ lines: async () => ({ today: [line()], week: [line()] }), reply }} />)
    expect(host!.textContent).toContain('4라고 어림했고')
    expect(host!.textContent).not.toContain('이번 주의 순간')
    await act(async () => { byText('button', /끝까지 알아냈네/).click() })
    expect(reply).toHaveBeenCalledWith('b', '2026-12-15T01:00:00.000Z', 1)
    expect(host!.querySelector('[role=status]')!.textContent).toContain('끝까지 알아냈네!')
    expect(host!.querySelector('input,textarea')).toBeNull()
  })
  it('lists the week and keeps the lead default on the device', async () => {
    await mount(<GuardianGuideToday childId="c2" actions={{ lines: async () => ({ today: [], week: [line({ bookId: 'w' })] }), reply: vi.fn() }} />)
    expect(host!.textContent).toContain('이번 주의 순간')
    await act(async () => { byText('[role=radio]', /핍이 이끌기/).click() })
    expect(localStorage.getItem('everyen-play-guide-lead:c2')).toBe('pip')
  })
  it('puts the guardian reply on the child mail card', async () => {
    await mount(<PlayGuideMailCard title="X" en="How many shoes?" pipKo="세어 볼까?" done={false} reply="끝까지 알아냈네!" onDidIt={vi.fn()} />)
    expect(host!.querySelector('.guide-mail-reply')!.textContent).toContain('끝까지 알아냈네!')
  })
})

describe('GuideWeekReport (stage F)', () => {
  it('shows moments and thoughts without right or wrong marks, and nothing in an empty week', async () => {
    const { GuideWeekReport } = await import('../GuideWeekReport')
    await mount(<GuideWeekReport load={async () => ({ week: [{ bookId: 'b', readAt: 'r', line: '하나는 4라고 어림했고, 세어 보니 5였어요.' }], thoughts: [{ bookId: 'b', readAt: 'r', questionEn: 'How many fish?', estimate: '4' }] })} />)
    expect(host!.textContent).toContain('이번 주의 순간')
    expect(host!.textContent).toContain('How many fish? → 4')
    expect(host!.textContent).not.toMatch(/틀렸|정답|맞았|✗|×/)
    act(() => root?.unmount()); host?.remove()
    await mount(<GuideWeekReport load={async () => ({ week: [], thoughts: [] })} />)
    expect(host!.querySelector('.guide-week-report')).toBeNull()
  })
})
