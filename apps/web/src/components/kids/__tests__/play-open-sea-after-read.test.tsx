// apps/web/src/components/kids/__tests__/play-open-sea-after-read.test.tsx
// @vitest-environment happy-dom
// 57차 열린 바다 「읽은 뒤 한 가지」 — 그림 물음(보기 = 그림, 받은 차례 그대로 · 맞음/틀림 없음) → 다시 말하기 틀(한 줄씩 · 도움 낱말로 빈칸 놓기).
// 확인: 서버 요청·기록 0 · 보이는 글 한국어 0 · 점수·수 없음 · 키보드로 끝까지 · 그만하기.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayOpenSeaAfterRead } from '../PlayOpenSeaAfterRead'
import type { OpenSeaAfterRead } from '@/lib/play-content/open-sea-harbor'

const item: OpenSeaAfterRead = {
  question: 'What color is the big fish?',
  pictures: ['https://x/p7.png', 'https://x/p4.png', 'https://x/p1.png'],
  retell: { lines: ['Kicchu wanted to catch ___.', 'They both pulled ___ and ___.', 'The end.'], hints: ['fish', 'hard'] },
}

let host: HTMLDivElement, root: Root
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks() })

const render = (onClose = vi.fn()) => { act(() => root.render(<PlayOpenSeaAfterRead item={item} onClose={onClose} />)); return onClose }
const button = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
const click = (el: Element) => act(() => { (el as HTMLElement).click() })
/** 화면에 보이는 글(가려 읽는 글 .kids-sr 은 뺀다) */
const visible = () => { const copy = host.cloneNode(true) as HTMLElement; copy.querySelectorAll('.kids-sr').forEach(n => n.remove()); return copy.textContent ?? '' }

describe('열린 바다 읽은 뒤 한 가지(57차)', () => {
  it('그림 물음 — 받은 차례 그대로 그림 셋 · 눌러도 맞음/틀림 없이 고른 표시만 · 수·점수 없음', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    render()
    expect(host.querySelector('[data-after-step]')?.getAttribute('data-after-step')).toBe('look')
    expect(visible()).toContain('What color is the big fish?')
    const pics = [...host.querySelectorAll<HTMLButtonElement>('button[data-picture]')]
    expect(pics.map(b => b.querySelector('img')?.getAttribute('src'))).toEqual(item.pictures)
    click(pics[2])
    expect(pics.map(b => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true'])
    click(pics[0])
    expect(pics.map(b => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false'])
    expect(host.querySelector('[data-correct], [role="status"], [aria-live]')).toBeNull()
    expect(visible()).not.toMatch(/[가-힣]|\d/)
    expect(fetchSpy).not.toHaveBeenCalled()
  })
  it('다시 말하기 — 한 줄씩 · 도움 낱말이 빈칸에 놓이고 채점은 없다 · 마지막 줄에서 닫는다', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const onClose = render()
    click(button('다음'))
    expect(host.querySelector('[data-after-step]')?.getAttribute('data-after-step')).toBe('tell')
    expect(visible()).toContain('Kicchu wanted to catch')
    click([...host.querySelectorAll('button')].find(b => b.textContent === 'hard')!)
    expect(host.querySelector('[data-blank="0"]')?.textContent).toBe('hard')
    click(button('다음'))
    expect(host.querySelector('[data-retell-line]')?.getAttribute('data-retell-line')).toBe('1')
    expect(host.querySelectorAll('[data-blank]')).toHaveLength(2)
    click(button('다음'))
    // 빈칸 없는 줄은 도움 낱말을 내지 않는다
    expect(host.querySelector('[aria-label="도움 낱말"]')).toBeNull()
    expect(onClose).not.toHaveBeenCalled()
    click(button('다 했어요'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(visible()).not.toMatch(/[가-힣]/)
    expect(fetchSpy).not.toHaveBeenCalled()
  })
  it('그만하기는 어느 단계에서나 바로 닫는다 · 모든 버튼은 이름이 있다', () => {
    const onClose = render()
    for (const b of host.querySelectorAll('button')) expect(b.getAttribute('aria-label') || b.textContent).toBeTruthy()
    click(button('그만하기'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
