// apps/web/src/components/kids/guide/__tests__/guide-compare-link.test.tsx
// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GuideCompare } from '../GuideCompare'
import { PlayGuideMailCard } from '../PlayGuideMailCard'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLDivElement | null = null
let root: Root | null = null
const mount = async (node: ReactNode) => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); await act(async () => root!.render(node)) }
afterEach(() => { act(() => root?.unmount()); host?.remove(); host = null; root = null })

describe('GuideCompare', () => {
  it.each([['7', '7'], ['5', '7']])('estimate %s vs checked %s: same celebration, no wrong mark', async (estimate, checked) => {
    await mount(<GuideCompare estimate={estimate} checked={checked} kind="find_count" island={1} play={vi.fn()} onSay={vi.fn()} onDone={vi.fn()} />)
    expect(host!.querySelector('.guide-compare-cheer')).not.toBeNull()
    expect(host!.textContent).not.toMatch(/틀렸|✗|×/)
    expect(host!.textContent).toContain(estimate)
  })
  it('say-one can be skipped', async () => {
    const onSay = vi.fn(); const onDone = vi.fn()
    await mount(<GuideCompare estimate="5" checked="7" kind="find_count" island={1} play={vi.fn()} onSay={onSay} onDone={onDone} />)
    await act(async () => (host!.querySelector('.guide-next') as HTMLButtonElement).click())
    await act(async () => (host!.querySelector('.guide-skip') as HTMLButtonElement).click())
    expect(onSay).toHaveBeenCalledWith('skipped')
    expect(onDone).toHaveBeenCalledTimes(1)
  })
})

describe('PlayGuideMailCard', () => {
  it('did-it fires once and shows done', async () => {
    const onDidIt = vi.fn()
    await mount(<PlayGuideMailCard title="How Many?" en="How many shoes?" pipKo="신발을 세어 볼까?" done={false} onDidIt={onDidIt} />)
    await act(async () => (host!.querySelector('.guide-mail-didit') as HTMLButtonElement).click())
    expect(onDidIt).toHaveBeenCalledTimes(1)
    expect(host!.querySelector('.guide-mail-didit')).toBeNull()
    expect(host!.textContent).toContain('한 일')
  })
})
