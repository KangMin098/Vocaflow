// apps/web/src/components/kids/guide/__tests__/guide-who-open.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GuideView } from '@/lib/play-content/guide-view'
import { GuideWho } from '../GuideWho'
import { GuideOpen } from '../GuideOpen'
import { AdultBand } from '../AdultBand'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const moment = { parentKo: '물고기가 몇 마리일까?', parentTipKo: '답을 고르게 기다려 주세요.', en: 'How many fish?', pipKo: '몇 마리일까?', clip: 'guide/a-open' }
const guide: GuideView = {
  bookId: 'b', revision: 2, island: 1, kind: 'find_count', learnKo: '', questionEn: 'How many fish?', options: [4, 5, 6], openPage: 0, evidencePage: 4,
  method: 'tap_count', items: [], groups: [], countChoices: [4, 5, 6], cue: null, moments: { open: moment, point: null, link: null }, linkKind: null, materialsKo: null, silent: false,
}
let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers() })
const click = (el: Element | null) => act(() => { (el as HTMLElement).click() })

describe('GuideWho', () => {
  it('picks adult or pip with large buttons', async () => {
    const onPick = vi.fn()
    await act(async () => root.render(<GuideWho onPick={onPick} />))
    click(host.querySelector('[data-lead="pip"]'))
    click(host.querySelector('[data-lead="adult"]'))
    expect(onPick.mock.calls).toEqual([['pip'], ['adult']])
  })
})

describe('GuideOpen', () => {
  it('never shows right or wrong after an estimate and hands the value on', async () => {
    vi.useFakeTimers()
    const onEstimate = vi.fn(), play = vi.fn()
    await act(async () => root.render(<GuideOpen guide={guide} image="/x.jpg" imageAlt="" lead="pip" play={play} onEstimate={onEstimate} />))
    // 핍 판: 한국어 소리 없이 영어 질문 한 문장만 들려주고, 보기가 차례로 반짝이며 핍이 가리킨다
    expect(play.mock.calls).toEqual([['guide/a-open']])
    expect(host.textContent).not.toContain('몇 마리일까?')
    expect(host.textContent).not.toMatch(/[가-힣]/)
    expect(host.querySelector('.guide-open')?.getAttribute('data-cue')).toBe('options')
    expect(host.querySelector('.guide-pip')?.getAttribute('data-pose')).toBe('point')
    const four = [...host.querySelectorAll('.guide-option')].find(b => b.textContent === '4')!
    click(four)
    const text = host.textContent ?? ''
    expect(host.querySelector('[data-testid="guide-after"]')).toBeTruthy()
    expect(host.querySelector('.guide-pip')?.getAttribute('data-pose')).toBe('open-book')
    expect(host.querySelector('.guide-open')?.getAttribute('data-cue')).toBeNull()
    expect(text).not.toMatch(/맞|틀|정답|✓|✗|★/)
    expect(host.querySelector('[data-correct]')).toBeNull()
    await act(async () => { vi.advanceTimersByTime(1300) })
    expect(onEstimate).toHaveBeenCalledTimes(1)
    expect(onEstimate).toHaveBeenCalledWith('4')
  })
  it('adult lead plays nothing by itself and hides pip speech', async () => {
    const play = vi.fn()
    await act(async () => root.render(<GuideOpen guide={guide} image="/x.jpg" imageAlt="" lead="adult" play={play} onEstimate={vi.fn()} />))
    expect(play).not.toHaveBeenCalled()
    expect(host.textContent).not.toContain('몇 마리일까?')
  })
})

describe('AdultBand', () => {
  it('shows script in korean mode, plays English and hands over to pip', async () => {
    const play = vi.fn(), hand = vi.fn()
    await act(async () => root.render(<AdultBand moment={moment} play={play} onHandToPip={hand} korean />))
    expect(host.textContent).toContain('물고기가 몇 마리일까?')
    // 핍 한국어 대사는 어른 띠의 「이렇게 말해 주세요」 보기로
    expect(host.querySelector('.guide-band-say')?.textContent).toContain('이렇게 말해 주세요')
    expect(host.querySelector('.guide-band-say')?.textContent).toContain('몇 마리일까?')
    click([...host.querySelectorAll('button')].find(b => b.textContent?.includes('듣기'))!)
    expect(play).toHaveBeenCalledWith('guide/a-open')
    click(host.querySelector('.guide-band-pip'))
    expect(hand).toHaveBeenCalledTimes(1)
  })
  it('English-comfortable mode drops the Korean script and never speaks pip lines', async () => {
    await act(async () => root.render(<AdultBand moment={moment} play={vi.fn()} onHandToPip={vi.fn()} korean={false} />))
    expect(host.textContent).not.toContain('물고기가 몇 마리일까?')
    expect(host.textContent).not.toContain(moment.pipKo)
    expect(host.textContent).toContain('How many fish?')
  })
})
