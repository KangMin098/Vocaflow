// apps/web/src/components/kids/__tests__/play-museum.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayMuseum } from '../PlayMuseum'
import { PlayRecallProvider } from '../PlayRecall'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { buildMuseum, MUSEUM_HALLS, museumTour, TOPIC_WINGS } from '@/lib/play-content/museum'
import { PLAY_WORDS } from '@/lib/play-content/words'
import { COMPANIONS, type CompanionState } from '@/lib/play-content/companions'
// 섬 1·2 cedar 색인(개발 · 시험 전용 · §92)을 빼고 섬 3~6 색인만 — 이 시험은 로컬 녹음 경로를 본다.
vi.mock('@/lib/play-content/voice-openai', async (orig) => { const m = await orig<typeof import('@/lib/play-content/voice-openai')>(); return { ...m, OPENAI_VOICE: m.OPENAI_VOICE_BASE } })
vi.mock('@/lib/play-content/speak', () => import('./speak-test-double'))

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

/** 직접 기증: 기증 카드를 하나씩 집어(누르기) 첫 빈 받침대를 눌러 놓는다(키보드·탭 대체 동작과 같은 길) */
async function placeAll(order?: string[]) {
  const words = order ?? [...host.querySelectorAll('.play-museum-ritual-gift strong')].map(s => s.textContent!)
  for (const word of words) {
    const card = host.querySelector<HTMLButtonElement>(`.play-museum-ritual-gift button[aria-label^="${word} "]`)!
    await act(async () => card.click())
    const slot = host.querySelector<HTMLButtonElement>('.play-museum-ritual-stand:not([data-filled]) .play-museum-ritual-slot')!
    await act(async () => slot.click())
  }
}

function stubSpeech() {
  class Utterance { lang = ''; rate = 1; constructor(public text: string) {} }
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: { cancel() {}, speak(u: Utterance) { spoken.push(`${u.lang}:${u.text}`) }, getVoices: () => [], addEventListener() {}, removeEventListener() {} },
  })
}

describe('낱말 박물관', () => {
  it('새로 기억한 낱말: 관장 부엉이가 낱말과 영어 한마디를 들려주고 따라 말하기를 안내한다(기기마다 낱말당 한 번)', async () => {
    stubSpeech()
    vi.stubGlobal('Audio', class { src: string; playbackRate = 1; onended = null; onerror = null; constructor(src: string) { this.src = src } play() { spoken.push(`audio:${this.src}`); return Promise.resolve() } pause() {} })
    await act(async () => root.render(<PlayMuseum growth={growth(2)} childId="c1" knownWords={['dog', 'cat']} />))
    const ritual = host.querySelector('.play-museum-ritual')!
    expect(ritual.querySelector('.play-museum-owl')).not.toBeNull()
    expect([...ritual.querySelectorAll('.play-museum-ritual-gift strong')].map(s => s.textContent)).toEqual(['cat', 'dog'])
    expect(ritual.querySelector('.play-museum-ritual-more')).toBeNull()
    expect(spoken).toEqual(['en-US:cat, dog! 2 new words for our museum! I see a cat.'])
    // 기증 카드를 집으면 그 낱말을 다시 듣는다
    const gift = ritual.querySelector<HTMLButtonElement>('.play-museum-ritual-gift button[aria-label^="dog"]')!
    await act(async () => gift.click())
    expect(spoken).toHaveLength(2)
    expect(spoken[1]).toMatch(/dog/)
    expect(gift.getAttribute('aria-pressed')).toBe('true')
    // 아직 놓지 않았으면 기증 기록을 쓰지 않는다(진열 확정 전)
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c1')!)).toEqual([])
    await placeAll(['cat', 'dog'])
    expect(ritual.textContent).toContain('Say it')
    const done = [...host.querySelectorAll('.play-museum-ritual button')].find(b => b.textContent?.includes('Look around'))!
    await act(async () => (done as HTMLButtonElement).click())
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
    // 동물관 칸은 실제 기억한 두 낱말만 켜진다
    expect([...host.querySelectorAll('.play-museum-case[data-filled] .play-museum-label span')].map(s => s.textContent)).toEqual(['cat', 'dog'])
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-seen:c1')!)).toEqual(['animal:2', 'animal:4'])
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c1')!)).toEqual(['cat', 'dog'])
    // 다시 열어도 같은 낱말로는 의식이 열리지 않고, 새 낱말(cow)만 한 번
    await act(async () => root.unmount())
    root = createRoot(host); spoken.length = 0
    await act(async () => root.render(<PlayMuseum growth={growth(2)} childId="c1" knownWords={['dog', 'cat']} />))
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
    expect(spoken).toEqual([])
    await act(async () => root.unmount())
    root = createRoot(host)
    await act(async () => root.render(<PlayMuseum growth={growth(3)} childId="c1" knownWords={['dog', 'cat', 'cow']} />))
    expect([...host.querySelectorAll('.play-museum-ritual-gift strong')].map(s => s.textContent)).toEqual(['cow'])
    expect(spoken).toEqual(['en-US:cow! A new animal for our museum! I see a cow.'])
    await placeAll()
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c1')!)).toEqual(['cat', 'dog', 'cow'])
  })
  it('한꺼번에 많이 들어오면 앞 3개만 받침대에 올리고 「외 n개」로 알린다', async () => {
    stubSpeech()
    await act(async () => root.render(<PlayMuseum growth={growth(5)} childId="c4" knownWords={['dog', 'cat', 'cow', 'bird', 'bear']} />))
    const ritual = host.querySelector('.play-museum-ritual')!
    expect(ritual.getAttribute('data-count')).toBe('3')
    expect([...ritual.querySelectorAll('.play-museum-ritual-gift strong')].map(s => s.textContent)).toEqual(['bear', 'bird', 'cat'])
    expect(ritual.querySelector('.play-museum-ritual-more')?.textContent).toContain('More words')
    expect(spoken).toEqual(['en-US:bear, bird, cat, and more! 5 new words for our museum! I see a bear.'])
    // 보이는 카드 셋을 놓기 전에는 기록이 없고, 다 놓으면 「외 2개」까지 함께 진열된다
    await placeAll(['bear', 'bird'])
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c4')!)).toEqual(['bear', 'bird'])
    await placeAll(['cat'])
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c4')!)).toHaveLength(5)
    expect(ritual.querySelector('.play-museum-ritual-more')?.textContent).toContain('in the hall too')
  })
  it('기증 기록이 없는 예전 기기: 이미 본 칸의 낱말은 다시 의식에 올리지 않는다', async () => {
    stubSpeech()
    window.localStorage.setItem('everyen-play-museum-seen:c5', JSON.stringify(['animal:2']))
    await act(async () => root.render(<PlayMuseum growth={growth(2)} childId="c5" knownWords={['cat', 'dog']} />))
    expect([...host.querySelectorAll('.play-museum-ritual-gift strong')].map(s => s.textContent)).toEqual(['dog'])
    expect(spoken).toEqual(['en-US:dog! A new animal for our museum! I see a dog.'])
    // 예전 본 칸에서 얻은 출발점(cat)을 먼저 남기고, 놓은 낱말을 더한다
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c5')!)).toEqual(['cat'])
    await placeAll()
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c5')!)).toEqual(['cat', 'dog'])
  })
  it('음성 합성이 없으면 소리와 따라 말하기 안내를 생략한다', async () => {
    await act(async () => root.render(<PlayMuseum growth={growth(1)} childId="c2" knownWords={['cat']} />))
    const ritual = host.querySelector('.play-museum-ritual')!
    expect(ritual.textContent).toContain('cat')
    expect(ritual.textContent).toContain('A new animal for our museum!')
    expect(ritual.textContent).not.toContain('Say it')
    expect(ritual.textContent).not.toContain('Again')
    expect(spoken).toEqual([])
  })
  it('전시실 칩은 한 줄 띠, 진열은 칸 수에 맞춘 열 수', async () => {
    window.localStorage.setItem('everyen-play-museum-seen:c3', JSON.stringify(['animal:2']))
    await act(async () => root.render(<PlayMuseum growth={growth(1)} childId="c3" knownWords={['cat']} />))
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
    const cases = host.querySelector<HTMLElement>('.play-museum-cases')!
    expect([cases.style.getPropertyValue('--cols'), cases.style.getPropertyValue('--cols-wide')]).toEqual(['4', '4'])
    expect(host.querySelectorAll('.play-museum-tabs [role=tab]')).toHaveLength(1)
    expect(host.querySelector('.play-museum-tab-locked')?.textContent).toContain('Food Hall')
    expect(host.querySelector('.play-museum-counter')?.textContent).toMatch(/^1 words/)
    // 목표 기울기: 제목은 이름만, 먼 전체 수는 가까운 목표 뒤의 보조 줄(읽는 순서도 목표 → 전체)
    const title = host.querySelector('#play-museum-title')!
    expect(title.textContent?.trim()).toBe('Word Museum')
    expect(title.querySelector('.play-museum-counter')).toBeNull()
    const goal = host.querySelector('.play-museum-goal')!
    const counter = host.querySelector('.play-museum-counter')!
    expect(goal.compareDocumentPosition(counter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('낱말 박물관 · 영구 전시 · 다시 만나기 · 예문', () => {
  const withLists = (learnedWords: string[], knownWords: string[]): PlayGrowth => ({ ...growth(knownWords.length), words: { known: knownWords.length, learned: learnedWords.length, met: learnedWords.length, next: 10, previous: 0 }, learnedWords, knownWords })
  it('쉬어서 지금 기억 목록에서 빠진 낱말도 진열에 남고, 빛이 바랜 전시물을 듣고 찾으면 오늘 다시 반짝인다(성장 기록 없음)', async () => {
    stubSpeech()
    vi.stubGlobal('Audio', class { src: string; playbackRate = 1; onended = null; onerror = null; constructor(src: string) { this.src = src } play() { spoken.push(`audio:${this.src}`); return Promise.resolve() } pause() {} })
    window.localStorage.setItem('everyen-play-museum-seen:c7', JSON.stringify(['animal:0', 'animal:1', 'animal:2', 'animal:4']))
    window.localStorage.setItem('everyen-play-museum-donated:c7', JSON.stringify(['bear', 'bird', 'cat', 'dog']))
    await act(async () => root.render(<PlayMuseum growth={withLists(['bear', 'bird', 'cat', 'dog'], ['cat'])} childId="c7" today={500} />))
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
    const filled = [...host.querySelectorAll('.play-museum-case[data-filled]')]
    expect(filled).toHaveLength(4)
    const dim = [...host.querySelectorAll<HTMLElement>('.play-museum-case[data-dim]')]
    expect(dim).toHaveLength(3)
    // 빛이 바랜 전시물은 이름을 감추고 「빛이 바랜 전시물」로
    expect(dim.every(c => c.querySelector('.play-museum-label')?.textContent === 'Faded')).toBe(true)
    expect(host.querySelector('.play-museum-hint-dim')?.textContent).toContain('Some stands faded')
    expect(host.querySelector('.play-museum-legend')?.textContent).toContain('words to meet')
    expect(host.textContent).not.toContain('배울 낱말')
    // 첫 빛 바랜 전시물(bear)을 누르면 낱말을 듣고 셋 중 찾는다
    const bear = dim[0].querySelector<HTMLButtonElement>('button')!
    expect(bear.getAttribute('aria-label')).toBe('Faded stand 1 — listen and find')
    spoken.length = 0
    await act(async () => bear.click())
    const panel = host.querySelector('.play-museum-revive')!
    expect(spoken).toHaveLength(1)
    expect(spoken[0]).toMatch(/bear/)
    const choices = [...panel.querySelectorAll<HTMLButtonElement>('.play-museum-tour-choices button')]
    expect(choices).toHaveLength(3)
    expect(choices.map(b => b.dataset.choice)).toContain('bear')
    const wrong = choices.find(b => b.dataset.choice !== 'bear')!
    await act(async () => wrong.click())
    expect(wrong.dataset.state).toBe('wrong')
    expect(window.localStorage.getItem('everyen-local-museum-revived:c7')).toBeNull()
    await act(async () => choices.find(b => b.dataset.choice === 'bear')!.click())
    expect(host.querySelector('.play-museum-revive .play-museum-feedback')?.textContent).toContain('Shining again')
    expect(JSON.parse(window.localStorage.getItem('everyen-local-museum-revived:c7')!)).toEqual({ day: 500, words: ['bear'] })
    expect(host.querySelectorAll('.play-museum-case[data-dim]')).toHaveLength(2)
    expect(host.querySelector('.play-museum-case[data-revived] .play-museum-label span')?.textContent).toBe('bear')
    // 성장·기증 기록은 바뀌지 않는다
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c7')!)).toEqual(['bear', 'bird', 'cat', 'dog'])
    // 「진열품 살펴보기」로 가면 예문을 음성으로 들을 수 있다
    const open = [...host.querySelectorAll<HTMLButtonElement>('.play-museum-revive button')].find(b => b.textContent?.includes('Look'))!
    await act(async () => open.click())
    const sentence = host.querySelector('.play-museum-sentence')!
    expect(sentence.textContent).toContain('I see a bear.')
    const listen = [...sentence.querySelectorAll('button')].find(b => b.textContent?.includes('Listen'))!
    await act(async () => listen.click())
    expect(spoken).toContain('en-US:I see a bear.')
    // 다음 날에는 다시 흐려진다(오늘만 반짝)
    await act(async () => root.unmount())
    root = createRoot(host)
    await act(async () => root.render(<PlayMuseum growth={withLists(['bear', 'bird', 'cat', 'dog'], ['cat'])} childId="c7" today={501} />))
    expect(host.querySelectorAll('.play-museum-case[data-dim]')).toHaveLength(3)
  })
  it('예전 서버(learned 목록 없음)에서도 기증 기록이 있는 낱말은 쉬어도 진열에 남는다', async () => {
    window.localStorage.setItem('everyen-play-museum-seen:c8', JSON.stringify(['animal:2', 'animal:4']))
    window.localStorage.setItem('everyen-play-museum-donated:c8', JSON.stringify(['cat', 'dog']))
    await act(async () => root.render(<PlayMuseum growth={growth(1)} childId="c8" knownWords={['cat']} today={1} />))
    expect([...host.querySelectorAll('.play-museum-case[data-filled]')]).toHaveLength(2)
    expect(host.querySelectorAll('.play-museum-case[data-dim]')).toHaveLength(1)
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
  })
  it('수 방식: 켠 칸에 낱말 이름을 붙이지 않고, 안내도 「기억한 낱말 수」로만', async () => {
    window.localStorage.setItem('everyen-play-museum-seen:c6', JSON.stringify(['animal:0', 'animal:1', 'animal:2']))
    await act(async () => root.render(<PlayMuseum growth={growth(3)} childId="c6" today={1} />))
    const filled = [...host.querySelectorAll('.play-museum-case[data-filled]')]
    expect(filled).toHaveLength(3)
    expect(filled.every(c => !c.querySelector('[lang=en]') && !c.querySelector('button'))).toBe(true)
    expect(host.querySelector('.play-museum-cases')?.textContent).not.toMatch(/bear|bird|cat/)
    expect(host.textContent).toContain('Each light is a word you know')
    expect(host.textContent).not.toContain('배울 낱말')
  })
})

describe('낱말 박물관 · 표본 · 관장 · 투어 · 띠', () => {
  const allAnimals = () => buildMuseum(growth(0), [...MUSEUM_HALLS[0].words])
  const seenAll = (ids: string[]) => window.localStorage.setItem('everyen-play-museum-seen:c9', JSON.stringify(ids))
  it('그림 없는 새 낱말은 분류 표본실(주제 표본)·여러 낱말관(색 견본·낱말 카드)에 진열하고, 칩·문으로 오간다', async () => {
    seenAll(['new:purple', 'new:quokka', 'new:zebra'])
    await act(async () => root.render(<PlayMuseum growth={growth(3)} childId="c9" knownWords={['zebra', 'purple', 'quokka']} />))
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
    const tabs = [...host.querySelectorAll<HTMLButtonElement>('.play-museum-tabs [role=tab]')]
    expect(tabs.map(b => b.dataset.hall)).toEqual(['animal', 'food', 'wing-animal', 'wing-misc'])
    expect(tabs[2].textContent).toContain('Animal Room')
    expect(tabs[3].textContent).toContain('Word Room')
    await act(async () => tabs[3].click())
    let filled = [...host.querySelectorAll('.play-museum-case[data-filled]')]
    expect(filled.map(c => c.querySelector('[data-specimen]')?.getAttribute('data-specimen'))).toEqual(['color', 'card'])
    expect(filled.every(c => !c.querySelector('.play-museum-ko'))).toBe(true)
    expect(host.querySelector('.play-museum-hall')?.getAttribute('data-wing')).toBe(String(TOPIC_WINGS.length % 4))
    // 문으로 앞 전시실(동물 표본실)
    const prev = host.querySelector<HTMLButtonElement>('.play-museum-route button[data-dir=prev]')!
    expect(prev.textContent).toContain('Animal Room')
    await act(async () => prev.click())
    expect(host.querySelector('[role=tabpanel]')?.getAttribute('aria-label')).toBe('Animal Room')
    expect(host.querySelector('.play-museum-hall')?.getAttribute('data-wing')).toBe('0')
    filled = [...host.querySelectorAll('.play-museum-case[data-filled]')]
    expect(filled.map(c => c.querySelector('[data-specimen]')?.getAttribute('data-specimen'))).toEqual(['topic-animal'])
    expect(filled[0].querySelector('.play-museum-ko')).toBeNull()
    expect(filled[0].querySelector('svg text')?.textContent).toBe('zebra')
    expect(host.querySelector('.play-museum-letter')).toBeNull()
    // 큰 표본실(50칸)은 채운 칸 + 다음 줄까지만, 남은 받침대 수를 알린다
    expect(host.querySelectorAll('.play-museum-case')).toHaveLength(12)
    expect(host.querySelector('.play-museum-curator[data-state=waiting]')?.textContent).not.toMatch(/받침대 \d+개|\d+ more/) // 남은 받침대 수는 보이지 않는다(검수 07)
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
    const listen = [...desk.querySelectorAll('button')].find(b => b.textContent?.includes('Listen'))!
    await act(async () => listen.click())
    expect(spoken).toContain('en-US:These are animals you know!')
    const start = [...desk.querySelectorAll('button')].find(b => b.textContent?.includes('Tour'))!
    await act(async () => start.click())
    const questions = museumTour(museum.halls[0])
    for (const [index, q] of questions.entries()) {
      const tour = host.querySelector('.play-museum-tour')!
      const choices = [...tour.querySelectorAll<HTMLButtonElement>('.play-museum-tour-choices button')]
      expect(choices.map(b => b.dataset.choice)).toEqual(q.choices)
      if (index === 0) {
        const wrong = choices.find(b => b.dataset.choice !== q.word)!
        await act(async () => wrong.click())
        expect(wrong.dataset.state).toBe('wrong')
      }
      await act(async () => choices.find(b => b.dataset.choice === q.word)!.click())
      expect(host.querySelector('.play-museum-tour .play-museum-feedback')?.textContent).toContain(q.word)
      const next = [...host.querySelectorAll<HTMLButtonElement>('.play-museum-tour-actions button')].find(b => /Next|Done/.test(b.textContent ?? ''))!
      await act(async () => next.click())
    }
    // 문제마다 녹음 파일로 한 번씩(다시 그려도 되풀이하지 않는다)
    expect(spoken.filter(s => s.startsWith('audio:'))).toHaveLength(questions.length)
    expect(questions.every(q => !!PLAY_WORDS[q.word].audio)).toBe(true)
    expect(host.querySelector('.play-museum-tour[data-done]')?.textContent).toContain('Tour done!')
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
    expect(host.querySelector('.play-museum-curator[data-state=waiting]')?.textContent).toContain('Fill the stands')
    expect(host.querySelector('.play-museum-curator button')).toBeNull()
    const next = host.querySelector<HTMLButtonElement>('.play-museum-route button[data-dir=next]')!
    expect(next.textContent).toContain('Food Hall')
    await act(async () => next.click())
    expect(host.querySelector('[role=tabpanel]')?.getAttribute('aria-label')).toBe('Food Hall')
    expect(host.querySelector('.play-museum-route button[data-dir=prev]')?.textContent).toContain('Animals Hall')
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
      expect(more.getAttribute('aria-label')).toBe('More')
    } finally {
      for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(HTMLElement.prototype, key, descriptor); else Reflect.deleteProperty(HTMLElement.prototype, key) }
    }
  })
})

describe('낱말 박물관 · 다시 떠올리기 기록 · 문장 속 낱말 찾기 · 수 방식 완성', () => {
  const withLists = (learnedWords: string[], knownWords: string[]): PlayGrowth => ({ ...growth(knownWords.length), words: { known: knownWords.length, learned: learnedWords.length, met: learnedWords.length, next: 10, previous: 0 }, learnedWords, knownWords })
  const fadedSetup = (child: string) => {
    window.localStorage.setItem(`everyen-play-museum-seen:${child}`, JSON.stringify(['animal:0', 'animal:1', 'animal:2', 'animal:4']))
    window.localStorage.setItem(`everyen-play-museum-donated:${child}`, JSON.stringify(['bear', 'bird', 'cat', 'dog']))
  }
  const openBear = async () => {
    const bear = host.querySelector<HTMLButtonElement>('.play-museum-case[data-dim] button')!
    await act(async () => bear.click())
    return [...host.querySelectorAll<HTMLButtonElement>('.play-museum-revive .play-museum-tour-choices button')]
  }
  const settle = () => act(async () => { await Promise.resolve() })

  it('되살리기 첫 답만 서버로 보내고, 기억으로 기록되면 전시물이 다시 밝아지며 「기억 기록」', async () => {
    fadedSetup('c11')
    const submit = vi.fn(async () => ({ correct: true }))
    await act(async () => root.render(<PlayRecallProvider childId="c11" submit={submit}><PlayMuseum growth={withLists(['bear', 'bird', 'cat', 'dog'], ['cat'])} childId="c11" today={10} /></PlayRecallProvider>))
    const choices = await openBear()
    // 답하기 전에는 기록 문구도 연습 안내도 없다(기록될지 아직 모른다)
    expect(host.querySelector('.play-museum-record')).toBeNull()
    expect(host.querySelector('.play-museum-revive .play-museum-tour-note')).toBeNull()
    await act(async () => choices.find(b => b.dataset.choice === 'bear')!.click())
    await settle()
    expect(submit).toHaveBeenCalledTimes(1)
    expect(submit).toHaveBeenCalledWith('c11', 'bear', 'bear', expect.arrayContaining(['bear', 'bear']))
    expect(host.querySelector('.play-museum-revive')?.getAttribute('data-record')).toBe('remembered')
    expect(host.querySelector('.play-museum-record .play-museum-recorded')?.textContent).toBe('Remembered')
    const relit = host.querySelector('.play-museum-case[data-relit]')!
    expect(relit.querySelector('.play-museum-label span')?.textContent).toBe('bear')
    expect(relit.querySelector('.play-museum-recorded')?.textContent).toBe('Remembered')
    expect(relit.querySelector('.play-museum-relight')).not.toBeNull()
    expect(host.querySelectorAll('.play-museum-case[data-dim]')).toHaveLength(2)
  })

  it('첫 답이 틀리면 다정한 재도전 — 다시 고른 답은 보내지 않고, 전시물은 그대로 남는다', async () => {
    fadedSetup('c12')
    const submit = vi.fn(async () => ({ correct: false }))
    await act(async () => root.render(<PlayRecallProvider childId="c12" submit={submit}><PlayMuseum growth={withLists(['bear', 'bird', 'cat', 'dog'], ['cat'])} childId="c12" today={10} /></PlayRecallProvider>))
    const choices = await openBear()
    const wrong = choices.find(b => b.dataset.choice !== 'bear')!
    await act(async () => wrong.click())
    await settle()
    expect(submit).toHaveBeenCalledWith('c12', 'bear', wrong.dataset.choice, expect.arrayContaining(['bear', wrong.dataset.choice]))
    expect(host.querySelector('.play-museum-revive')?.getAttribute('data-record')).toBe('retry')
    expect(host.querySelector('.play-museum-revive .play-museum-feedback')?.textContent).toContain('Listen again')
    expect(host.querySelector('.play-museum-record')?.textContent).toContain('Saved')
    // 전시물은 사라지지 않는다(채운 칸 4개 그대로)
    expect(host.querySelectorAll('.play-museum-case[data-filled]')).toHaveLength(4)
    await act(async () => choices.find(b => b.dataset.choice === 'bear')!.click())
    await settle()
    expect(submit).toHaveBeenCalledTimes(1)
    expect(host.querySelector('.play-museum-case[data-relit]')).toBeNull()
    expect(host.querySelectorAll('.play-museum-case[data-dim]')).toHaveLength(2)
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c12')!)).toEqual(['bear', 'bird', 'cat', 'dog'])
  })

  it('기록이 거절되면(null) 기록 문구 없이 기기 연출과 연습 안내만', async () => {
    fadedSetup('c13')
    const submit = vi.fn(async (): Promise<{ correct: boolean }> => { throw new Error('limit') })
    await act(async () => root.render(<PlayRecallProvider childId="c13" submit={submit}><PlayMuseum growth={withLists(['bear', 'bird', 'cat', 'dog'], ['cat'])} childId="c13" today={10} /></PlayRecallProvider>))
    const choices = await openBear()
    await act(async () => choices.find(b => b.dataset.choice === 'bear')!.click())
    await settle()
    expect(submit).toHaveBeenCalledTimes(1)
    expect(host.querySelector('.play-museum-record')).toBeNull()
    expect(host.querySelector('.play-museum-case[data-relit]')).toBeNull()
    expect(host.querySelector('.play-museum-case[data-revived]')).not.toBeNull()
    expect(host.querySelector('.play-museum-revive .play-museum-tour-note')?.textContent).toContain('Just practice')
  })

  it('입구가 없으면(비로그인) 보내지 않고 기록 문구를 보이지 않는다', async () => {
    fadedSetup('c14')
    await act(async () => root.render(<PlayMuseum growth={withLists(['bear', 'bird', 'cat', 'dog'], ['cat'])} childId="c14" today={10} />))
    const choices = await openBear()
    expect(host.querySelector('.play-museum-revive .play-museum-tour-note')?.textContent).toContain('Just practice')
    await act(async () => choices.find(b => b.dataset.choice === 'bear')!.click())
    expect(host.querySelector('.play-museum-record')).toBeNull()
    expect(host.querySelector('.play-museum-case[data-relit]')).toBeNull()
  })

  it('기증 의식: 예문 한 줄을 이어 들려주고, 그림이 가리키는 낱말을 문장 속에서 한 번 찾는다(기록 없음)', async () => {
    stubSpeech()
    vi.stubGlobal('Audio', class { src: string; playbackRate = 1; onended = null; onerror = null; constructor(src: string) { this.src = src } play() { return Promise.resolve() } pause() {} })
    await act(async () => root.render(<PlayMuseum growth={growth(1)} childId="c15" knownWords={['cat']} />))
    expect(spoken).toEqual(['en-US:cat! A new animal for our museum! I see a cat.'])
    // 문장 찾기는 카드를 받침대에 놓은 뒤에 열린다
    expect(host.querySelector('.play-museum-ritual .play-museum-find')).toBeNull()
    await placeAll()
    const find = host.querySelector('.play-museum-ritual .play-museum-find')!
    expect(find.querySelector('.play-museum-find-cue')?.getAttribute('aria-label')).toBe('Picture clue')
    const tokens = [...find.querySelectorAll<HTMLButtonElement>('.play-museum-find-tokens button')]
    expect(tokens.map(b => b.textContent)).toEqual(['I', 'see', 'a', 'cat.'])
    await act(async () => tokens[1].click())
    expect(tokens[1].dataset.state).toBe('wrong')
    expect(find.querySelector('.play-museum-feedback')?.textContent).toContain('Look again')
    await act(async () => tokens[3].click())
    expect(tokens[3].dataset.state).toBe('right')
    expect(find.querySelector('.play-museum-feedback')?.textContent).toBe('Found it! cat')
    expect(tokens[0].disabled).toBe(true)
    const listen = [...find.querySelectorAll('button')].find(b => b.textContent?.includes('Listen'))!
    await act(async () => listen.click())
    expect(spoken[spoken.length - 1]).toBe('en-US:I see a cat.')
    // 연습이라 본 칸·기증 기록 말고는 남기지 않는다
    expect(Object.keys(window.localStorage).sort()).toEqual(['everyen-play-museum-donated:c15', 'everyen-play-museum-seen:c15'])
  })

  it('수 방식: 받침대가 다 켜져도 「전시실 완성」 패·명판·완성 칩을 보이지 않고 완성 기록도 남기지 않는다', async () => {
    stubSpeech()
    await act(async () => root.render(<PlayMuseum growth={growth(10)} childId="c16" today={1} />))
    expect(host.querySelector('.play-museum')?.getAttribute('data-mode')).toBe('count')
    expect(host.querySelectorAll('.play-museum-case[data-filled]')).toHaveLength(8)
    expect(host.querySelector('.play-museum-ceremony')).toBeNull()
    expect(host.querySelector('.play-museum-plaque')).toBeNull()
    expect(host.querySelector('.play-museum-tabs [data-done]')).toBeNull()
    expect(host.querySelector('.play-museum-curator')?.getAttribute('data-state')).toBe('counted')
    expect(host.querySelector('.play-museum-curator')?.textContent).toContain('8 stands lit')
    expect(host.textContent).not.toContain('complete')
    expect(host.querySelector('.play-museum-tour')).toBeNull()
    expect(spoken).toEqual([])
    const seen = JSON.parse(window.localStorage.getItem('everyen-play-museum-seen:c16')!) as string[]
    expect(seen.some(id => id.startsWith('hall:'))).toBe(false)
    // 나중에 낱말 기록이 오면 그때 실제 낱말로 완성 의식을 연다
    await act(async () => root.unmount())
    root = createRoot(host)
    await act(async () => root.render(<PlayMuseum growth={growth(8)} childId="c16" knownWords={[...MUSEUM_HALLS[0].words]} today={1} />))
    const ritualDone = [...host.querySelectorAll<HTMLButtonElement>('.play-museum-ritual button')].find(b => b.textContent?.includes('Look around'))
    if (ritualDone) await act(async () => ritualDone.click())
    expect(host.querySelector('.play-museum-ceremony')?.textContent).toContain('Animals Hall complete')
  })
})

describe('낱말 박물관 · 직접 기증(M7) · 가까운 목표(M8) · 걷는 관람(M9) · 동료와 관람(M10)', () => {
  const pointer = (el: Element, type: string, clientX: number, clientY: number) => act(async () => {
    el.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerId: 1, isPrimary: true, pointerType: 'touch', bubbles: true }))
  })
  const rectAt = (el: Element, left: number, top: number, size = 120) => Object.defineProperty(el, 'getBoundingClientRect', {
    configurable: true, value: () => ({ left, top, right: left + size, bottom: top + size, width: size, height: size, x: left, y: top, toJSON() {} }),
  })
  const quietAudio = () => vi.stubGlobal('Audio', class { src: string; playbackRate = 1; onended = null; onerror = null; constructor(src: string) { this.src = src } play() { return Promise.resolve() } pause() {} })

  it('M7 기증 카드를 끌어 빈 받침대에 놓아야 진열이 확정되고, 놓는 순간 유리 덮개·조명이 내려온다', async () => {
    quietAudio()
    await act(async () => root.render(<PlayMuseum growth={growth(1)} childId="m7a" knownWords={['cat']} />))
    const stand = host.querySelector('.play-museum-ritual-stand')!
    rectAt(stand, 300, 400)
    const card = host.querySelector<HTMLButtonElement>('.play-museum-ritual-gift button')!
    // 놓기 전: 전시실의 cat 받침대는 「기증을 기다려요」(진열 확정 전) · 기록 없음
    expect(host.querySelector('.play-museum-case[data-pending]')?.textContent).toContain('Place me!')
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:m7a')!)).toEqual([])
    // 받침대 밖에 놓으면 제자리로 돌아온다
    await pointer(card, 'pointerdown', 40, 40)
    await pointer(card, 'pointermove', 120, 90)
    expect(host.querySelector('.play-museum-ritual-gift[data-drag]')).not.toBeNull()
    await pointer(card, 'pointerup', 120, 90)
    expect(host.querySelector('.play-museum-ritual-gift[data-drag]')).toBeNull()
    expect(stand.hasAttribute('data-filled')).toBe(false)
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:m7a')!)).toEqual([])
    // 받침대 위로 끌면 받침대가 밝아지고, 놓으면 진열 확정
    await pointer(card, 'pointerdown', 40, 40)
    await pointer(card, 'pointermove', 340, 440)
    expect(stand.hasAttribute('data-over')).toBe(true)
    await pointer(card, 'pointerup', 350, 450)
    expect(stand.hasAttribute('data-filled')).toBe(true)
    expect(stand.hasAttribute('data-landed')).toBe(true)
    expect(stand.querySelector('.play-museum-glass')).not.toBeNull()
    expect(stand.querySelector('.play-museum-ritual-beam')).not.toBeNull()
    expect(stand.querySelector('.play-museum-ritual-word strong')?.textContent).toBe('cat')
    expect(host.querySelector('.play-museum-ritual-guide')?.textContent).toContain('All on show!')
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:m7a')!)).toEqual(['cat'])
    expect(host.querySelector('.play-museum-case[data-pending]')).toBeNull()
    expect(host.querySelector('.play-museum-case[data-filled] .play-museum-label span')?.textContent).toBe('cat')
  })

  it('M7 키보드·탭 대체: 카드를 누르고 받침대를 누르면 놓인다 · 「나중에 놓기」는 기록 없이 기다리게 둔다', async () => {
    quietAudio()
    await act(async () => root.render(<PlayMuseum growth={growth(2)} childId="m7b" knownWords={['cat', 'dog']} />))
    // 카드 없이 받침대를 누르면 먼저 카드를 집으라고 알린다
    await act(async () => host.querySelector<HTMLButtonElement>('.play-museum-ritual-slot')!.click())
    expect(host.querySelector('.play-museum-ritual-guide')?.textContent).toContain('Tap a card first')
    expect(host.querySelector('.play-museum-ritual-stand[data-filled]')).toBeNull()
    const later = () => [...host.querySelectorAll<HTMLButtonElement>('.play-museum-ritual-actions button')].find(b => b.textContent?.includes('Later'))!
    await act(async () => later().click())
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
    expect(host.querySelectorAll('.play-museum-case[data-pending]')).toHaveLength(2)
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:m7b')!)).toEqual([])
    // 같은 성장 값으로 다시 그려도 저절로 열리지 않고, 기다리는 받침대를 누르면 다시 열린다
    await act(async () => root.render(<PlayMuseum growth={growth(2)} childId="m7b" knownWords={['cat', 'dog']} />))
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
    await act(async () => host.querySelector<HTMLButtonElement>('.play-museum-case[data-pending] button')!.click())
    expect(host.querySelector('.play-museum-ritual')).not.toBeNull()
    const dog = host.querySelector<HTMLButtonElement>('.play-museum-ritual-gift button[aria-label^="dog "]')!
    await act(async () => dog.click())
    const slot = host.querySelectorAll<HTMLButtonElement>('.play-museum-ritual-slot')[1]
    expect(slot.getAttribute('aria-label')).toBe('Put dog on stand 2')
    await act(async () => slot.click())
    expect(host.querySelectorAll('.play-museum-ritual-stand')[1].querySelector('.play-museum-ritual-word strong')?.textContent).toBe('dog')
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:m7b')!)).toEqual(['dog'])
    expect(host.querySelectorAll('.play-museum-case[data-pending]')).toHaveLength(1)
    await act(async () => later().click())
    expect(host.querySelector('.play-museum-await')?.textContent).toContain('New cards')
    await act(async () => host.querySelector<HTMLButtonElement>('.play-museum-await')!.click())
    await placeAll()
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:m7b')!)).toEqual(['dog', 'cat'])
    expect(host.querySelector('.play-museum-case[data-pending]')).toBeNull()
  })

  it('M8 가까운 목표가 머리줄 맨 위: 「동물관 완성까지 2칸」이 먼 수보다 먼저·크게, 다른 전시실이면 가 보기', async () => {
    const six = MUSEUM_HALLS[0].words.slice(0, 6)
    window.localStorage.setItem('everyen-play-museum-seen:m8', JSON.stringify(buildMuseum(growth(0), six).halls[0].slots.filter(s => s.filled).map(s => s.id)))
    window.localStorage.setItem('everyen-play-museum-donated:m8', JSON.stringify(six))
    await act(async () => root.render(<PlayMuseum growth={growth(6)} childId="m8" knownWords={six} />))
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
    const goal = host.querySelector('.play-museum-goal')!
    expect(goal.querySelector('strong')?.textContent).toBe('Animals Hall: 2 more to finish')
    expect(goal.querySelector('button')).toBeNull()
    // 머리줄 바로 아래 — 진행 막대·전시실보다 앞
    const order = [...host.querySelector('.play-museum')!.children]
    expect(order.indexOf(goal)).toBe(1)
    expect(order.indexOf(goal)).toBeLessThan(order.indexOf(host.querySelector('.play-museum-meter')!))
    expect(order.indexOf(goal)).toBeLessThan(order.indexOf(host.querySelector('.play-museum-hall')!))
    expect(host.querySelector('.play-museum-counter')?.textContent).toMatch(/^6 words/)
    // 아래 미리보기는 같은 목표를 되풀이하지 않는다
    expect(host.querySelector('.play-museum-next[data-kind=progress]')).toBeNull()
    // 다른 전시실로 가면 목표는 그대로 동물관 + 「가 보기」
    await act(async () => host.querySelector<HTMLButtonElement>('.play-museum-tabs [data-hall=food]')!.click())
    const go = host.querySelector<HTMLButtonElement>('.play-museum-goal button')!
    expect(go.textContent).toContain('Animals Hall')
    await act(async () => go.click())
    expect(host.querySelector('[role=tabpanel]')?.getAttribute('aria-label')).toBe('Animals Hall')
  })

  it('M9 전시실을 좌우로 끌면 문을 지나 앞·뒤 전시실로 걷고, 짧은 끌기는 제자리 · 문 단추는 그대로', async () => {
    window.localStorage.setItem('everyen-play-museum-seen:m9', JSON.stringify(['animal:2', 'food:5']))
    window.localStorage.setItem('everyen-play-museum-donated:m9', JSON.stringify(['cat', 'egg']))
    await act(async () => root.render(<PlayMuseum growth={growth(2)} childId="m9" knownWords={['cat', 'egg']} />))
    const hall = () => host.querySelector<HTMLElement>('.play-museum-hall')!
    expect(hall().getAttribute('aria-label')).toBe('Animals Hall')
    expect(host.querySelector('.play-museum-route button[data-dir=next]')).not.toBeNull()
    // 짧게 끌면 그대로
    await pointer(hall(), 'pointerdown', 500, 300)
    await pointer(hall(), 'pointermove', 470, 302)
    await pointer(hall(), 'pointerup', 470, 302)
    expect(hall().getAttribute('aria-label')).toBe('Animals Hall')
    // 왼쪽으로 길게 끌면 다음 전시실(음식관) — 끄는 동안 다음 문 이름이 보인다
    await pointer(hall(), 'pointerdown', 500, 300)
    await pointer(hall(), 'pointermove', 400, 306)
    expect(hall().getAttribute('data-pull')).toBe('next')
    expect(host.querySelector('.play-museum-pull')?.textContent).toContain('Food Hall')
    await pointer(hall(), 'pointerup', 380, 306)
    expect(hall().getAttribute('aria-label')).toBe('Food Hall')
    expect(hall().getAttribute('data-walk')).toBe('next')
    expect(hall().hasAttribute('data-pull')).toBe(false)
    expect(host.querySelector('.play-museum-door[data-dir=next]')).not.toBeNull()
    // 진열품 위에서 시작해 오른쪽으로 끌어도 앞 전시실로
    const egg = host.querySelector<HTMLButtonElement>('.play-museum-case[data-filled] button')!
    await pointer(egg, 'pointerdown', 300, 300)
    await pointer(egg, 'pointermove', 420, 296)
    await pointer(egg, 'pointerup', 420, 296)
    expect(hall().getAttribute('aria-label')).toBe('Animals Hall')
    expect(hall().getAttribute('data-walk')).toBe('prev')
    // 앞 전시실이 없는 쪽으로 끌면 제자리, 따라오는 포인터 클릭은 삼킨다(키보드 클릭은 그대로)
    const cat = host.querySelector<HTMLButtonElement>('.play-museum-case[data-filled] button')!
    await pointer(cat, 'pointerdown', 300, 300)
    await pointer(cat, 'pointerup', 420, 300)
    await act(async () => { cat.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })) })
    expect(hall().getAttribute('aria-label')).toBe('Animals Hall')
    expect(host.querySelector('.play-museum-detail')).toBeNull()
    await act(async () => cat.click())
    expect(host.querySelector('.play-museum-detail')?.getAttribute('aria-label')).toBe('cat')
    // 이전/다음 문 단추도 그대로 걷는다
    await act(async () => host.querySelector<HTMLButtonElement>('.play-museum-route button[data-dir=next]')!.click())
    expect(hall().getAttribute('aria-label')).toBe('Food Hall')
    expect(hall().getAttribute('data-walk')).toBe('next')
  })

  it('M10 함께하는 동료가 전시실 바닥에 서서, 진열품을 누르면 그 낱말 몸짓을 따라 한다(빛 바랜 전시물은 정답을 알려 주지 않는다)', async () => {
    window.localStorage.setItem('everyen-play-museum-seen:m10', JSON.stringify(['animal:0', 'animal:1', 'animal:2']))
    window.localStorage.setItem('everyen-play-museum-donated:m10', JSON.stringify(['bear', 'bird', 'cat']))
    const list: PlayGrowth = { ...growth(2), learnedWords: ['bear', 'bird', 'cat'], knownWords: ['bird', 'cat'] }
    const dragon = { companion: COMPANIONS.find(c => c.id === 'dragon')!, stage: 2, trained: 0, next: null, today: false } as unknown as CompanionState
    // 동료 없이: 예전 그대로
    await act(async () => root.render(<PlayMuseum growth={list} childId="m10" today={3} />))
    expect(host.querySelector('.play-museum-buddy')).toBeNull()
    await act(async () => root.render(<PlayMuseum growth={list} childId="m10" today={3} companion={dragon} />))
    const buddy = () => host.querySelector<HTMLElement>('.play-museum-buddy')!
    expect(buddy().querySelector('img')?.getAttribute('src')).toBe('/kids/dragon-2.webp')
    expect(buddy().hasAttribute('data-act')).toBe(false)
    const open = (word: string) => act(async () => host.querySelector<HTMLButtonElement>(`.play-museum-case button[aria-label^="${word} "]`)!.click())
    await open('bird')
    expect(buddy().getAttribute('data-act')).toBe('fly')
    expect(buddy().querySelector('.play-museum-buddy-say b')?.textContent).toBe('Bird! Fly high!')
    await open('cat')
    expect(buddy().getAttribute('data-act')).toBe('spin')
    // 빛 바랜 전시물(bear)은 낱말을 감춘 채 — 동료도 따라 하지 않는다
    await act(async () => host.querySelector<HTMLButtonElement>('.play-museum-case[data-dim] button')!.click())
    expect(host.querySelector('.play-museum-revive')).not.toBeNull()
    expect(buddy().textContent).not.toMatch(/bear/i)
    // 날지 못하는 동료는 「Jump high!」
    const momo = { ...dragon, companion: COMPANIONS.find(c => c.id === 'momo')! } as CompanionState
    await act(async () => root.render(<PlayMuseum growth={list} childId="m10" today={3} companion={momo} />))
    await open('bird')
    expect(buddy().getAttribute('data-act')).toBe('jump')
    expect(buddy().querySelector('.play-museum-buddy-say b')?.textContent).toBe('Bird! Jump high!')
    // 알에서 나오지 않은 동료(0단계)는 서지 않는다
    await act(async () => root.render(<PlayMuseum growth={list} childId="m10" today={3} companion={{ ...dragon, stage: 0 }} />))
    expect(host.querySelector('.play-museum-buddy')).toBeNull()
  })
})

describe('낱말 박물관 · 기다리는 기증 카드와 전시실 완성 · 끌기·스와이프·동료 충돌', () => {
  const pointer = (el: Element, type: string, clientX: number, clientY: number) => act(async () => {
    el.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerId: 1, isPrimary: true, pointerType: 'touch', bubbles: true }))
  })
  const quietAudio = () => vi.stubGlobal('Audio', class { src: string; playbackRate = 1; onended = null; onerror = null; constructor(src: string) { this.src = src } play() { return Promise.resolve() } pause() {} })
  const animals = [...MUSEUM_HALLS[0].words]
  const six = animals.slice(0, 6)
  const sixSeen = () => buildMuseum(growth(0), six).halls[0].slots.filter(s => s.filled).map(s => s.id)
  const seenOf = (id: string) => JSON.parse(window.localStorage.getItem(`everyen-play-museum-seen:${id}`) ?? '[]') as string[]
  const donatedOf = (id: string) => JSON.parse(window.localStorage.getItem(`everyen-play-museum-donated:${id}`) ?? 'null') as string[] | null
  const button = (scope: string, text: string) => [...host.querySelectorAll<HTMLButtonElement>(`${scope} button`)].find(b => b.textContent?.includes(text))
  const later = () => button('.play-museum-ritual-actions', 'Later')!
  const tour = () => button('.play-museum-ritual-actions', 'Look around')!
  const animalTab = () => host.querySelector<HTMLButtonElement>('.play-museum-tabs [data-hall=animal]')!

  it('「나중에 놓기」로 카드가 기다리면 칸이 다 차도 완성 의식·명판·완성 칩을 열지 않고, 가까운 목표가 카드 놓기를 가리킨다 · 다 놓으면 완성 의식 한 번', async () => {
    quietAudio()
    window.localStorage.setItem('everyen-play-museum-seen:w1', JSON.stringify(sixSeen()))
    window.localStorage.setItem('everyen-play-museum-donated:w1', JSON.stringify(six))
    await act(async () => root.render(<PlayMuseum growth={growth(8)} childId="w1" knownWords={animals} />))
    // 남은 두 낱말이 기증 카드로 기다린다 — 의식이 열려 있는 동안 완성 의식은 없다
    expect([...host.querySelectorAll('.play-museum-ritual-gift strong')].map(s => s.textContent).sort()).toEqual(animals.slice(6).sort())
    expect(host.querySelector('.play-museum-ceremony')).toBeNull()
    await act(async () => later().click())
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
    // 거짓 완성 없음: 완성 의식·명판·완성 칩·완성 수·관람 투어 모두 없다, 완성 기록도 남기지 않는다
    expect(host.querySelector('.play-museum-ceremony')).toBeNull()
    expect(host.querySelector('.play-museum-plaque')).toBeNull()
    expect(animalTab().hasAttribute('data-done')).toBe(false)
    expect(animalTab().textContent).not.toContain('complete')
    expect(host.querySelector('.play-museum-counter')?.textContent).toMatch(/0 halls done/)
    expect(host.querySelector('.play-museum-curator')?.getAttribute('data-state')).toBe('awaiting')
    expect(host.querySelector('.play-museum-curator')?.textContent).toContain('Put your cards on the stands')
    expect(button('.play-museum-curator', 'Tour')).toBeUndefined()
    expect(seenOf('w1').some(id => id.startsWith('hall:'))).toBe(false)
    expect(host.querySelectorAll('.play-museum-case[data-pending]')).toHaveLength(2)
    // 가까운 목표가 그 일을 가리킨다
    const goal = host.querySelector('.play-museum-goal')!
    expect(goal.getAttribute('data-kind')).toBe('donate')
    expect(goal.querySelector('strong')?.textContent).toBe('Place 2 cards to finish Animals Hall!')
    // 목표의 「기증 카드 놓기」로 의식을 다시 열고 한 장만 놓으면 아직 완성이 아니다
    await act(async () => button('.play-museum-goal', 'Place cards')!.click())
    expect(host.querySelector('.play-museum-ritual')).not.toBeNull()
    expect(button('.play-museum-goal', 'Place cards')).toBeUndefined()
    const [first, second] = [...host.querySelectorAll('.play-museum-ritual-gift strong')].map(s => s.textContent!)
    await placeAll([first])
    await act(async () => later().click())
    expect(host.querySelector('.play-museum-ceremony')).toBeNull()
    expect(host.querySelector('.play-museum-goal strong')?.textContent).toBe('Place 1 card to finish Animals Hall!')
    expect(host.querySelector('.play-museum-curator')?.textContent).toContain('Put your cards on the stands')
    expect(seenOf('w1').some(id => id.startsWith('hall:'))).toBe(false)
    // 관장 자리의 「기증 카드 놓기」로 마지막 카드를 놓는다 → 완성 기록은 그때 한 번
    await act(async () => button('.play-museum-curator', 'Place cards')!.click())
    await placeAll([second])
    expect(seenOf('w1').filter(id => id === 'hall:animal')).toHaveLength(1)
    expect(donatedOf('w1')!.sort()).toEqual([...animals].sort())
    // 의식이 열려 있는 동안은 기다렸다가, 둘러보기로 닫으면 완성 의식
    expect(host.querySelector('.play-museum-ceremony')).toBeNull()
    await act(async () => tour().click())
    expect(host.querySelector('.play-museum-ceremony')?.textContent).toContain('Animals Hall complete')
    expect(animalTab().hasAttribute('data-done')).toBe(true)
    expect(host.querySelector('.play-museum-counter')?.textContent).toMatch(/1 halls done/)
    expect(host.querySelector('.play-museum-goal')?.getAttribute('data-kind')).not.toBe('donate')
    await act(async () => button('.play-museum-ceremony', 'Look around')!.click())
    expect(host.querySelector('.play-museum-ceremony')).toBeNull()
    expect(host.querySelector('.play-museum-curator')?.getAttribute('data-state')).toBe('ready')
    // 다시 열어도 완성 의식은 되풀이되지 않는다(중복 없음)
    await act(async () => root.unmount())
    root = createRoot(host)
    await act(async () => root.render(<PlayMuseum growth={growth(8)} childId="w1" knownWords={animals} />))
    expect(host.querySelector('.play-museum-ritual')).toBeNull()
    expect(host.querySelector('.play-museum-ceremony')).toBeNull()
    expect(seenOf('w1').filter(id => id.startsWith('hall:'))).toEqual(['hall:animal'])
  })

  it('카드를 놓지 않고 떠났다 돌아와도 완성은 미뤄지고(누락 없음), 돌아와 다 놓으면 그때 완성 의식', async () => {
    quietAudio()
    window.localStorage.setItem('everyen-play-museum-seen:w2', JSON.stringify(sixSeen()))
    window.localStorage.setItem('everyen-play-museum-donated:w2', JSON.stringify(six))
    await act(async () => root.render(<PlayMuseum growth={growth(8)} childId="w2" knownWords={animals} />))
    await act(async () => later().click())
    await act(async () => root.unmount())
    root = createRoot(host)
    await act(async () => root.render(<PlayMuseum growth={growth(8)} childId="w2" knownWords={animals} />))
    // 기다리는 카드로 의식이 다시 열리고, 완성 기록은 아직 없다
    expect(host.querySelectorAll('.play-museum-ritual-gift')).toHaveLength(2)
    expect(seenOf('w2').some(id => id.startsWith('hall:'))).toBe(false)
    await placeAll()
    await act(async () => tour().click())
    expect(host.querySelector('.play-museum-ceremony')?.textContent).toContain('Animals Hall complete')
    expect(seenOf('w2').filter(id => id === 'hall:animal')).toHaveLength(1)
  })

  it('옛 기기(기증 기록 없음): 본 칸에서 출발점을 저장하고, 기다리는 카드를 놓기 전에는 완성하지 않는다', async () => {
    quietAudio()
    window.localStorage.setItem('everyen-play-museum-seen:w3', JSON.stringify(sixSeen()))
    await act(async () => root.render(<PlayMuseum growth={growth(8)} childId="w3" knownWords={animals} />))
    expect(donatedOf('w3')!.sort()).toEqual([...six].sort())
    expect(host.querySelectorAll('.play-museum-ritual-gift')).toHaveLength(2)
    await act(async () => later().click())
    expect(host.querySelector('.play-museum-ceremony')).toBeNull()
    expect(host.querySelector('.play-museum-goal strong')?.textContent).toBe('Place 2 cards to finish Animals Hall!')
    await act(async () => host.querySelector<HTMLButtonElement>('.play-museum-await')!.click())
    await placeAll()
    await act(async () => tour().click())
    expect(host.querySelector('.play-museum-ceremony')?.textContent).toContain('Animals Hall complete')
    expect(seenOf('w3').filter(id => id === 'hall:animal')).toHaveLength(1)
  })

  it('카드 끌기는 전시실 스와이프를 잡지 않고, 끌기·스와이프 뒤에도 다음 진열품 누르기에 동료가 반응한다', async () => {
    quietAudio()
    window.localStorage.setItem('everyen-play-museum-seen:w4', JSON.stringify(['animal:2', 'food:5']))
    window.localStorage.setItem('everyen-play-museum-donated:w4', JSON.stringify(['cat', 'egg']))
    const dragon = { companion: COMPANIONS.find(c => c.id === 'dragon')!, stage: 2, trained: 0, next: null, today: false } as unknown as CompanionState
    await act(async () => root.render(<PlayMuseum growth={growth(3)} childId="w4" knownWords={['cat', 'egg', 'dog']} today={3} companion={dragon} />))
    const hall = () => host.querySelector<HTMLElement>('.play-museum-hall')!
    expect(hall().getAttribute('aria-label')).toBe('Animals Hall')
    // 기증 카드(dog)를 왼쪽으로 길게 끌어도(받침대 밖) 전시실은 그대로 — 카드 끌기와 전시실 끌기가 동시에 잡히지 않는다
    const card = host.querySelector<HTMLButtonElement>('.play-museum-ritual-gift button')!
    await pointer(card, 'pointerdown', 500, 300)
    await pointer(card, 'pointermove', 300, 302)
    expect(hall().hasAttribute('data-pull')).toBe(false)
    await pointer(card, 'pointerup', 200, 302)
    expect(hall().getAttribute('aria-label')).toBe('Animals Hall')
    expect(hall().hasAttribute('data-walk')).toBe(false)
    await act(async () => later().click())
    // 끌기 뒤 클릭 무시는 카드에만 — 전시실 진열품을 누르면 동료가 바로 따라 한다
    const buddy = () => host.querySelector<HTMLElement>('.play-museum-buddy')!
    const cat = () => host.querySelector<HTMLButtonElement>('.play-museum-case button[aria-label^="cat "]')!
    await act(async () => { cat().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })) })
    expect(buddy().hasAttribute('data-act')).toBe(true)
    expect(host.querySelector('.play-museum-detail')?.getAttribute('aria-label')).toBe('cat')
    await act(async () => button('.play-museum-detail', 'Close')!.click())
    // 손가락 스와이프(따라오는 클릭 없음)로 음식관에 갔다 돌아온 뒤, 다음 탭은 삼키지 않는다
    await pointer(hall(), 'pointerdown', 500, 300)
    await pointer(hall(), 'pointermove', 400, 304)
    await pointer(hall(), 'pointerup', 380, 304)
    expect(hall().getAttribute('aria-label')).toBe('Food Hall')
    expect(buddy().hasAttribute('data-act')).toBe(false)
    await pointer(hall(), 'pointerdown', 300, 300)
    await pointer(hall(), 'pointermove', 420, 296)
    await pointer(hall(), 'pointerup', 420, 296)
    expect(hall().getAttribute('aria-label')).toBe('Animals Hall')
    await pointer(cat(), 'pointerdown', 200, 200)
    await pointer(cat(), 'pointerup', 202, 201)
    await act(async () => { cat().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })) })
    expect(host.querySelector('.play-museum-detail')?.getAttribute('aria-label')).toBe('cat')
    expect(buddy().getAttribute('data-act')).toBe('spin')
    // 기다리는 카드 받침대를 누르면 의식만 다시 열고 동료는 아직 놓지 않은 낱말을 따라 하지 않는다
    await act(async () => button('.play-museum-detail', 'Close')!.click())
    await act(async () => host.querySelector<HTMLButtonElement>('.play-museum-case[data-pending] button')!.click())
    expect(host.querySelector('.play-museum-ritual')).not.toBeNull()
    expect(buddy().textContent).not.toMatch(/dog/i)
  })
})
