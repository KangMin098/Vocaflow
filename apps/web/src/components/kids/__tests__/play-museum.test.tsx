// apps/web/src/components/kids/__tests__/play-museum.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayMuseum } from '../PlayMuseum'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { buildMuseum, MUSEUM_HALLS, museumTour } from '@/lib/play-content/museum'
import { PLAY_WORDS } from '@/lib/play-content/words'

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

describe('낱말 박물관 · 표본 · 관장 · 투어 · 띠', () => {
  const allAnimals = () => buildMuseum(growth(0), [...MUSEUM_HALLS[0].words])
  const seenAll = (ids: string[]) => window.localStorage.setItem('everyen-play-museum-seen:c9', JSON.stringify(ids))
  it('그림 없는 새 낱말은 주제 표본·색 견본·낱말 카드로 진열하고 첫 글자만 보이지 않는다', async () => {
    seenAll(['new:purple', 'new:quokka', 'new:zebra'])
    await act(async () => root.render(<PlayMuseum growth={growth(3)} childId="c9" knownWords={['zebra', 'purple', 'quokka']} />))
    const tab = [...host.querySelectorAll<HTMLButtonElement>('.play-museum-tabs [role=tab]')].find(b => b.dataset.hall === 'wing-1')!
    await act(async () => tab.click())
    const filled = [...host.querySelectorAll('.play-museum-case[data-filled]')]
    expect(filled.map(c => c.querySelector('[data-specimen]')?.getAttribute('data-specimen'))).toEqual(['color', 'card', 'topic-animal'])
    expect(filled.map(c => c.querySelector('.play-museum-ko')?.textContent)).toEqual(['색깔 표본', '낱말 카드', '동물 표본'])
    expect(filled[2].querySelector('svg text')?.textContent).toBe('zebra')
    expect(host.querySelector('.play-museum-letter')).toBeNull()
    expect(host.querySelector('.play-museum-hall')?.getAttribute('data-wing')).toBe('0')
  })
  it('완성한 전시실: 관장 부엉이가 영어 한 문장으로 해설하고 관람 투어 3문제를 연다(기록은 남기지 않는다)', async () => {
    stubSpeech()
    vi.stubGlobal('Audio', class { src: string; playbackRate = 1; onended = null; onerror = null; constructor(src: string) { this.src = src } play() { spoken.push(`audio:${this.src}`); return Promise.resolve() } pause() {} })
    const museum = allAnimals()
    seenAll([...museum.halls[0].slots.map(s => s.id), 'hall:animal'])
    await act(async () => root.render(<PlayMuseum growth={growth(0)} childId="c9" knownWords={[...MUSEUM_HALLS[0].words]} />))
    expect(host.querySelector('.play-museum-ceremony')).toBeNull()
    const desk = host.querySelector('.play-museum-curator[data-state=ready]')!
    expect(desk.textContent).toContain('These are animals you know!')
    const listen = [...desk.querySelectorAll('button')].find(b => b.textContent?.includes('해설 듣기'))!
    await act(async () => listen.click())
    expect(spoken).toContain('en-US:These are animals you know!')
    const start = [...desk.querySelectorAll('button')].find(b => b.textContent?.includes('관람 투어'))!
    await act(async () => start.click())
    const questions = museumTour(museum.halls[0])
    for (const [index, q] of questions.entries()) {
      const tour = host.querySelector('.play-museum-tour')!
      expect(tour.textContent).toContain(`${index + 1}/3`)
      const choices = [...tour.querySelectorAll<HTMLButtonElement>('.play-museum-tour-choices button')]
      expect(choices.map(b => b.dataset.choice)).toEqual(q.choices)
      if (index === 0) {
        const wrong = choices.find(b => b.dataset.choice !== q.word)!
        await act(async () => wrong.click())
        expect(wrong.dataset.state).toBe('wrong')
      }
      await act(async () => choices.find(b => b.dataset.choice === q.word)!.click())
      expect(host.querySelector('.play-museum-tour .play-museum-feedback')?.textContent).toContain(q.word)
      const next = [...host.querySelectorAll<HTMLButtonElement>('.play-museum-tour-actions button')].find(b => /다음 진열품|투어 마치기/.test(b.textContent ?? ''))!
      await act(async () => next.click())
    }
    // 문제마다 녹음 파일로 한 번씩(다시 그려도 되풀이하지 않는다)
    expect(spoken.filter(s => s.startsWith('audio:'))).toHaveLength(questions.length)
    expect(questions.every(q => !!PLAY_WORDS[q.word].audio)).toBe(true)
    expect(host.querySelector('.play-museum-tour[data-done]')?.textContent).toContain('2/3')
    expect(window.localStorage.length).toBe(1)
  })
  it('처음 완성하면 완성 의식에서 관장 부엉이 해설을 영어 음성으로 들려준다', async () => {
    stubSpeech()
    seenAll(allAnimals().halls[0].slots.map(s => s.id))
    await act(async () => root.render(<PlayMuseum growth={growth(0)} childId="c9" knownWords={[...MUSEUM_HALLS[0].words]} />))
    expect(host.querySelector('.play-museum-ceremony')?.textContent).toContain('These are animals you know!')
    expect(spoken).toContain('en-US:These are animals you know!')
  })
  it('미완성 전시실은 투어 대신 남은 받침대를 알려 주고, 앞·뒤 전시실 문으로 이동한다', async () => {
    seenAll(['animal:2', 'food:5'])
    await act(async () => root.render(<PlayMuseum growth={growth(2)} childId="c9" knownWords={['cat', 'egg']} />))
    expect(host.querySelector('.play-museum-curator[data-state=waiting]')?.textContent).toContain('받침대 7개')
    expect(host.querySelector('.play-museum-curator button')).toBeNull()
    const next = host.querySelector<HTMLButtonElement>('.play-museum-route button[data-dir=next]')!
    expect(next.textContent).toContain('음식관')
    await act(async () => next.click())
    expect(host.querySelector('[role=tabpanel]')?.getAttribute('aria-label')).toBe('음식관')
    expect(host.querySelector('.play-museum-route button[data-dir=prev]')?.textContent).toContain('동물관')
  })
  it('칩 띠가 넘치면 끝에 페이드와 44px 「더 보기」 버튼, 넘치지 않으면 없다', async () => {
    seenAll(['animal:2'])
    await act(async () => root.render(<PlayMuseum growth={growth(1)} childId="c9" knownWords={['cat']} />))
    expect(host.querySelector('.play-museum-more')).toBeNull()
    await act(async () => root.unmount())
    root = createRoot(host)
    const saved = ['scrollWidth', 'clientWidth'].map(key => [key, Object.getOwnPropertyDescriptor(HTMLElement.prototype, key)] as const)
    Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get() { return this.classList.contains('play-museum-tabs') ? 1400 : 0 } })
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return this.classList.contains('play-museum-tabs') ? 800 : 0 } })
    try {
      await act(async () => root.render(<PlayMuseum growth={growth(1)} childId="c9" knownWords={['cat']} />))
      const strip = host.querySelector('.play-museum-strip')!
      expect(strip.hasAttribute('data-more-end')).toBe(true)
      expect(strip.hasAttribute('data-more-start')).toBe(false)
      const more = strip.querySelector<HTMLButtonElement>('.play-museum-more[data-dir=end]')!
      expect(more.getAttribute('aria-label')).toBe('전시실 칩 더 보기')
    } finally {
      for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(HTMLElement.prototype, key, descriptor); else Reflect.deleteProperty(HTMLElement.prototype, key) }
    }
  })
})
