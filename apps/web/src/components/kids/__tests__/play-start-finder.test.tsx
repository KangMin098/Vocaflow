// apps/web/src/components/kids/__tests__/play-start-finder.test.tsx
// @vitest-environment happy-dom
// M7 17: 아이 시작 섬 찾기 화면에는 보이는 한국어 · 점수 · 맞음/틀림이 없다. 두 번 놓치면(서버 판정) 같은 끝 화면.
// 보호자 「시작 섬 낮추기」는 지금 섬보다 낮은 섬만 보이고 고른 섬으로만 부른다.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { KidsWord } from '../contracts'
import type { PublicStartFinderItem } from '@/app/kids/_data/start-finder'
import { HANGUL } from './child-text-scan'

vi.mock('@/app/kids/_data/start-finder-actions', () => ({ lowerPlayStart: vi.fn() }))
const push = vi.fn(), refresh = vi.fn()
vi.mock('@/lib/play-port/nav', () => ({ usePlayNav: () => ({ push, refresh }) }))
const play = vi.fn()
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play, stop: vi.fn(), failed: false, retry: vi.fn() }) }))

import { PlayStartFinderRoute, StartFinderPlay, StartFinderFinish } from '../PlayStartFinder'
import { PlayGuardianStartLower } from '../PlayGuardianStartLower'

const word = (name: string): KidsWord => ({ word: name, ko: `뜻${name}`, kind: 'object', value: name, audio: `/kids/media/${name}.wav` } as unknown as KidsWord)
const items: PublicStartFinderItem[] = [
  { id: '1:listen:c1:a1', kind: 'listen', promptAudio: '/kids/media/cat.wav', choices: [word('dog'), word('cat'), word('sun')] },
  { id: '1:read:c1:b1', kind: 'read', promptAudio: '', text: 'sun', choices: [word('sun'), word('hat'), word('pig')] },
  { id: '2:listen:c2:a2', kind: 'listen', promptAudio: '/kids/media/map.wav', choices: [word('map'), word('pen'), word('bag')] },
]

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); push.mockReset(); refresh.mockReset(); play.mockReset() })
afterEach(() => { act(() => root.unmount()); host.remove() })
const render = (node: React.ReactNode) => act(() => root.render(node))
const click = async (el: Element | null) => { expect(el).toBeTruthy(); await act(async () => { (el as HTMLElement).click() }) }

/** 화면 읽기 전용 칸(.kids-sr)을 뺀 보이는 글 */
function visibleText(): string {
  const clone = host.cloneNode(true) as HTMLElement
  clone.querySelectorAll('.kids-sr').forEach(node => node.remove())
  return clone.textContent ?? ''
}
const noScoreWords = (text: string) => !/score|point|pass|fail|correct|wrong|\d+\s*\/\s*\d+/i.test(text)

describe('아이 시작 섬 찾기 화면', () => {
  it('듣고 고르기 → 읽고 고르기, 보이는 한국어 · 점수 없음, 서버가 멈추라 하면 끝낸다', async () => {
    const onStep = vi.fn().mockResolvedValueOnce({ stop: false }).mockResolvedValueOnce({ stop: true })
    const onFinish = vi.fn()
    render(<StartFinderPlay items={items} play={play} onStep={onStep} onFinish={onFinish} />)
    expect(HANGUL.test(visibleText())).toBe(false)
    await click(host.querySelector('button[aria-label="Start"]'))
    expect(play).toHaveBeenCalledWith('/kids/media/cat.wav')
    expect(host.querySelector('.play-start-word')).toBeNull()
    expect(host.querySelector('[data-place-walk] .play-start-finder')).toBeTruthy()
    expect(host.querySelector('.kids-progress')).toBeNull()
    await click(host.querySelectorAll('.kids-answer')[0])
    await click(host.querySelector('button[aria-label="Next"]'))
    expect(onStep).toHaveBeenLastCalledWith([{ questionId: items[0].id, choiceWord: 'dog' }])
    // 읽기 문항: 영어 낱말 글 · 소리 없음 · 맞음/틀림 표시 없음
    expect(host.querySelector('.play-start-word')?.textContent).toBe('sun')
    expect(host.querySelector('[data-correct]')).toBeNull()
    const text = visibleText()
    expect(HANGUL.test(text)).toBe(false)
    expect(noScoreWords(text)).toBe(true)
    await click(host.querySelectorAll('.kids-answer')[1])
    await click(host.querySelector('button[aria-label="Next"]'))
    expect(onFinish).toHaveBeenCalledWith([{ questionId: items[0].id, choiceWord: 'dog' }, { questionId: items[1].id, choiceWord: 'hat' }])
    for (const el of host.querySelectorAll('[title],[placeholder]')) expect(HANGUL.test(el.getAttribute('title') ?? '') || HANGUL.test(el.getAttribute('placeholder') ?? '')).toBe(false)
  })

  it('끝 화면은 점수 없이 같은 인사 하나', () => {
    render(<StartFinderFinish onHome={() => {}} />)
    const text = visibleText()
    expect(text).toContain("Let's go!")
    expect(HANGUL.test(text)).toBe(false)
    expect(noScoreWords(text)).toBe(true)
  })

  it('처음 화면(어른 부르기)에도 보이는 한국어가 없다', () => {
    render(<PlayStartFinderRoute items={items} bundleIslands={6} onStep={vi.fn()} onSubmit={vi.fn()} />)
    expect(host.querySelector('button[aria-label="Ask a grown-up"]')).toBeTruthy()
    expect(HANGUL.test(visibleText())).toBe(false)
  })
})

describe('보호자 시작 섬 낮추기', () => {
  const islands = [1, 2, 3, 4, 5, 6].map(n => ({ id: `island-${n}`, title: `섬${n}`, levels: [{ id: `level-${n}` }] }))
  it('지금 섬 3이면 섬 1·2만 보이고, 확인 뒤 고른 낮은 섬으로만 부른다', async () => {
    const onLower = vi.fn().mockResolvedValue({})
    render(<PlayGuardianStartLower childId="child" islands={islands} adjustments={[{ levelId: 'level-3' }]} onLower={onLower} />)
    const buttons = [...host.querySelectorAll('[aria-label="낮출 섬 고르기"] button')].map(el => el.textContent)
    expect(buttons).toEqual(['섬 1', '섬 2'])
    await click([...host.querySelectorAll('button')].find(el => el.textContent === '섬 2')!)
    expect(onLower).not.toHaveBeenCalled() // 확인 전에는 옮기지 않는다
    await click([...host.querySelectorAll('button')].find(el => el.textContent === '네, 섬 2로')!)
    expect(onLower).toHaveBeenCalledTimes(1)
    expect(onLower.mock.calls[0][0]).toBe('child')
    expect(onLower.mock.calls[0][1]).toBe(2)
    expect(refresh).toHaveBeenCalled()
  })
  it('섬 1에서는 낮출 곳이 없고 올리는 단추도 없다', () => {
    render(<PlayGuardianStartLower childId="child" islands={islands} adjustments={[]} onLower={vi.fn()} />)
    expect(host.querySelectorAll('[aria-label="낮출 섬 고르기"] button')).toHaveLength(0)
    expect(host.textContent).toContain('이미 가장 낮은 섬')
  })
})
