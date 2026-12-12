// apps/web/src/components/kids/__tests__/play-museum.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayMuseum } from '../PlayMuseum'
import type { PlayGrowth } from '@/lib/play-content/growth'

let host: HTMLDivElement, root: Root
const spoken: string[] = []
beforeEach(() => {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  window.localStorage.clear()
  spoken.length = 0
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(window, 'speechSynthesis')
})

const growth = (known: number): PlayGrowth => ({
  skills: { listen: { total: 0, today: 0, week: 0 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known, met: known, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0,
})

function stubSpeech() {
  class Utterance { lang = ''; rate = 1; constructor(public text: string) {} }
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: { cancel() {}, speak(u: Utterance) { spoken.push(`${u.lang}:${u.text}`) }, getVoices: () => [], addEventListener() {}, removeEventListener() {} },
  })
}

describe('낱말 박물관', () => {
  it('실제 기억 낱말을 기증 의식으로 하나씩 영어로 들려주고 따라 말하기를 안내한다', async () => {
    stubSpeech()
    await act(async () => root.render(<PlayMuseum growth={growth(2)} childId="c1" knownWords={['dog', 'cat']} />))
    const ritual = host.querySelector('.play-museum-ritual')!
    expect(ritual.textContent).toContain('cat')
    expect(ritual.textContent).toContain('따라 말해 봐요')
    expect(spoken).toEqual(['en-US:cat'])
    const next = [...ritual.querySelectorAll('button')].find(b => b.textContent?.includes('다음 낱말'))!
    await act(async () => next.click())
    expect(spoken).toEqual(['en-US:cat', 'en-US:dog'])
    const done = [...host.querySelectorAll('.play-museum-ritual button')].find(b => b.textContent?.includes('전시실 둘러보기'))!
    await act(async () => (done as HTMLButtonElement).click())
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
    // 동물관 칸은 실제 기억한 두 낱말만 켜진다
    expect([...host.querySelectorAll('.play-museum-case[data-filled] .play-museum-label span')].map(s => s.textContent)).toEqual(['cat', 'dog'])
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-seen:c1')!)).toEqual(['animal:2', 'animal:4'])
  })
  it('음성 합성이 없으면 소리와 따라 말하기 안내를 생략한다', async () => {
    await act(async () => root.render(<PlayMuseum growth={growth(1)} childId="c2" knownWords={['cat']} />))
    const ritual = host.querySelector('.play-museum-ritual')!
    expect(ritual.textContent).toContain('cat')
    expect(ritual.textContent).not.toContain('따라 말해 봐요')
    expect(spoken).toEqual([])
  })
  it('전시실 칩은 한 줄 띠, 진열은 칸 수에 맞춘 열 수', async () => {
    window.localStorage.setItem('everyen-play-museum-seen:c3', JSON.stringify(['animal:2']))
    await act(async () => root.render(<PlayMuseum growth={growth(1)} childId="c3" knownWords={['cat']} />))
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
    const cases = host.querySelector<HTMLElement>('.play-museum-cases')!
    expect([cases.style.getPropertyValue('--cols'), cases.style.getPropertyValue('--cols-wide')]).toEqual(['4', '4'])
    expect(host.querySelectorAll('.play-museum-tabs [role=tab]')).toHaveLength(1)
    expect(host.querySelector('.play-museum-tab-locked')?.textContent).toContain('음식관')
    expect(host.querySelector('.play-museum-counter')?.textContent).toMatch(/기증 1\/\d{3}/)
  })
})
