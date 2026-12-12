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
  it('새로 기억한 낱말: 관장 부엉이가 낱말과 영어 한마디를 들려주고 따라 말하기를 안내한다(기기마다 낱말당 한 번)', async () => {
    stubSpeech()
    vi.stubGlobal('Audio', class { src: string; playbackRate = 1; onended = null; onerror = null; constructor(src: string) { this.src = src } play() { spoken.push(`audio:${this.src}`); return Promise.resolve() } pause() {} })
    await act(async () => root.render(<PlayMuseum growth={growth(2)} childId="c1" knownWords={['dog', 'cat']} />))
    const ritual = host.querySelector('.play-museum-ritual')!
    expect(ritual.querySelector('.play-museum-owl')).not.toBeNull()
    expect([...ritual.querySelectorAll('.play-museum-ritual-gift strong')].map(s => s.textContent)).toEqual(['cat', 'dog'])
    expect(ritual.textContent).toContain('따라 말해 봐요')
    expect(ritual.querySelector('.play-museum-ritual-more')).toBeNull()
    expect(spoken).toEqual(['en-US:cat, dog! 2 new words for our museum! I see a cat.'])
    // 받침대를 누르면 그 낱말을 다시 듣는다
    const gift = ritual.querySelector<HTMLButtonElement>('.play-museum-ritual-gift button[aria-label^="dog"]')!
    await act(async () => gift.click())
    expect(spoken).toHaveLength(2)
    expect(spoken[1]).toMatch(/dog/)
    const done = [...host.querySelectorAll('.play-museum-ritual button')].find(b => b.textContent?.includes('전시실 둘러보기'))!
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
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c1')!)).toEqual(['cat', 'dog', 'cow'])
  })
  it('한꺼번에 많이 들어오면 앞 3개만 받침대에 올리고 「외 n개」로 알린다', async () => {
    stubSpeech()
    await act(async () => root.render(<PlayMuseum growth={growth(5)} childId="c4" knownWords={['dog', 'cat', 'cow', 'bird', 'bear']} />))
    const ritual = host.querySelector('.play-museum-ritual')!
    expect(ritual.getAttribute('data-count')).toBe('3')
    expect([...ritual.querySelectorAll('.play-museum-ritual-gift strong')].map(s => s.textContent)).toEqual(['bear', 'bird', 'cat'])
    expect(ritual.querySelector('.play-museum-ritual-more')?.textContent).toContain('외 2개')
    expect(spoken).toEqual(['en-US:bear, bird, cat, and more! 5 new words for our museum! I see a bear.'])
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c4')!)).toHaveLength(5)
  })
  it('기증 기록이 없는 예전 기기: 이미 본 칸의 낱말은 다시 의식에 올리지 않는다', async () => {
    stubSpeech()
    window.localStorage.setItem('everyen-play-museum-seen:c5', JSON.stringify(['animal:2']))
    await act(async () => root.render(<PlayMuseum growth={growth(2)} childId="c5" knownWords={['cat', 'dog']} />))
    expect([...host.querySelectorAll('.play-museum-ritual-gift strong')].map(s => s.textContent)).toEqual(['dog'])
    expect(spoken).toEqual(['en-US:dog! A new animal for our museum! I see a dog.'])
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c5')!)).toEqual(['cat', 'dog'])
  })
  it('음성 합성이 없으면 소리와 따라 말하기 안내를 생략한다', async () => {
    await act(async () => root.render(<PlayMuseum growth={growth(1)} childId="c2" knownWords={['cat']} />))
    const ritual = host.querySelector('.play-museum-ritual')!
    expect(ritual.textContent).toContain('cat')
    expect(ritual.textContent).toContain('A new animal for our museum!')
    expect(ritual.textContent).not.toContain('따라 말해 봐요')
    expect(ritual.textContent).not.toContain('다시 듣기')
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
    expect(dim.every(c => c.querySelector('.play-museum-label')?.textContent === '빛이 바랜 전시물')).toBe(true)
    expect(host.querySelector('.play-museum-hint-dim')?.textContent).toContain('빛이 바랜 전시물 3개')
    expect(host.querySelector('.play-museum-legend')?.textContent).toContain('아직 못 만난 낱말')
    expect(host.textContent).not.toContain('배울 낱말')
    // 첫 빛 바랜 전시물(bear)을 누르면 낱말을 듣고 셋 중 찾는다
    const bear = dim[0].querySelector<HTMLButtonElement>('button')!
    expect(bear.getAttribute('aria-label')).toBe('빛이 바랜 전시물 1번 — 듣고 다시 찾기')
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
    expect(host.querySelector('.play-museum-revive .play-museum-feedback')?.textContent).toContain('다시 반짝여요')
    expect(JSON.parse(window.localStorage.getItem('everyen-local-museum-revived:c7')!)).toEqual({ day: 500, words: ['bear'] })
    expect(host.querySelectorAll('.play-museum-case[data-dim]')).toHaveLength(2)
    expect(host.querySelector('.play-museum-case[data-revived] .play-museum-label span')?.textContent).toBe('bear')
    // 성장·기증 기록은 바뀌지 않는다
    expect(JSON.parse(window.localStorage.getItem('everyen-play-museum-donated:c7')!)).toEqual(['bear', 'bird', 'cat', 'dog'])
    // 「진열품 살펴보기」로 가면 예문을 음성으로 들을 수 있다
    const open = [...host.querySelectorAll<HTMLButtonElement>('.play-museum-revive button')].find(b => b.textContent?.includes('진열품 살펴보기'))!
    await act(async () => open.click())
    const sentence = host.querySelector('.play-museum-sentence')!
    expect(sentence.textContent).toContain('I see a bear.')
    const listen = [...sentence.querySelectorAll('button')].find(b => b.textContent?.includes('예문 듣기'))!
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
    expect(host.textContent).toContain('불이 켜진 받침대 수는 내가 기억한 낱말 수예요')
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
    expect(tabs[2].textContent).toContain('동물 표본실')
    expect(tabs[3].textContent).toContain('여러 낱말관')
    await act(async () => tabs[3].click())
    let filled = [...host.querySelectorAll('.play-museum-case[data-filled]')]
    expect(filled.map(c => c.querySelector('[data-specimen]')?.getAttribute('data-specimen'))).toEqual(['color', 'card'])
    expect(filled.map(c => c.querySelector('.play-museum-ko')?.textContent)).toEqual(['색깔 표본', '낱말 카드'])
    expect(host.querySelector('.play-museum-hall')?.getAttribute('data-wing')).toBe(String(TOPIC_WINGS.length % 4))
    // 문으로 앞 전시실(동물 표본실)
    const prev = host.querySelector<HTMLButtonElement>('.play-museum-route button[data-dir=prev]')!
    expect(prev.textContent).toContain('동물 표본실')
    await act(async () => prev.click())
    expect(host.querySelector('[role=tabpanel]')?.getAttribute('aria-label')).toBe('동물 표본실')
    expect(host.querySelector('.play-museum-hall')?.getAttribute('data-wing')).toBe('0')
    filled = [...host.querySelectorAll('.play-museum-case[data-filled]')]
    expect(filled.map(c => c.querySelector('[data-specimen]')?.getAttribute('data-specimen'))).toEqual(['topic-animal'])
    expect(filled[0].querySelector('.play-museum-ko')?.textContent).toBe('동물 표본')
    expect(filled[0].querySelector('svg text')?.textContent).toBe('zebra')
    expect(host.querySelector('.play-museum-letter')).toBeNull()
    // 큰 표본실(50칸)은 채운 칸 + 다음 줄까지만, 남은 받침대 수를 알린다
    expect(host.querySelectorAll('.play-museum-case')).toHaveLength(12)
    expect(host.querySelector('.play-museum-curator[data-state=waiting]')?.textContent).toContain(`받침대 ${TOPIC_WINGS[0].words.length - 1}개`)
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
    expect(host.querySelector('.play-museum-record .play-museum-recorded')?.textContent).toBe('기억 기록')
    const relit = host.querySelector('.play-museum-case[data-relit]')!
    expect(relit.querySelector('.play-museum-label span')?.textContent).toBe('bear')
    expect(relit.querySelector('.play-museum-recorded')?.textContent).toBe('기억 기록')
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
    expect(host.querySelector('.play-museum-revive .play-museum-feedback')?.textContent).toContain('괜찮아요')
    expect(host.querySelector('.play-museum-record')?.textContent).toContain('잃는 건 없어요')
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
    expect(host.querySelector('.play-museum-revive .play-museum-tour-note')?.textContent).toContain('연습이라')
  })

  it('입구가 없으면(비로그인) 보내지 않고 기록 문구를 보이지 않는다', async () => {
    fadedSetup('c14')
    await act(async () => root.render(<PlayMuseum growth={withLists(['bear', 'bird', 'cat', 'dog'], ['cat'])} childId="c14" today={10} />))
    const choices = await openBear()
    expect(host.querySelector('.play-museum-revive .play-museum-tour-note')?.textContent).toContain('연습이라')
    await act(async () => choices.find(b => b.dataset.choice === 'bear')!.click())
    expect(host.querySelector('.play-museum-record')).toBeNull()
    expect(host.querySelector('.play-museum-case[data-relit]')).toBeNull()
  })

  it('기증 의식: 예문 한 줄을 이어 들려주고, 그림이 가리키는 낱말을 문장 속에서 한 번 찾는다(기록 없음)', async () => {
    stubSpeech()
    await act(async () => root.render(<PlayMuseum growth={growth(1)} childId="c15" knownWords={['cat']} />))
    expect(spoken).toEqual(['en-US:cat! A new animal for our museum! I see a cat.'])
    const find = host.querySelector('.play-museum-ritual .play-museum-find')!
    expect(find.querySelector('.play-museum-find-cue')?.getAttribute('aria-label')).toBe(PLAY_WORDS.cat.ko)
    const tokens = [...find.querySelectorAll<HTMLButtonElement>('.play-museum-find-tokens button')]
    expect(tokens.map(b => b.textContent)).toEqual(['I', 'see', 'a', 'cat.'])
    await act(async () => tokens[1].click())
    expect(tokens[1].dataset.state).toBe('wrong')
    expect(find.querySelector('.play-museum-feedback')?.textContent).toContain('다시')
    await act(async () => tokens[3].click())
    expect(tokens[3].dataset.state).toBe('right')
    expect(find.querySelector('.play-museum-feedback')?.textContent).toBe('찾았어요! cat')
    expect(tokens[0].disabled).toBe(true)
    const listen = [...find.querySelectorAll('button')].find(b => b.textContent?.includes('문장 듣기'))!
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
    expect(host.querySelector('.play-museum-curator')?.textContent).toContain('켜진 받침대 8/8')
    expect(host.textContent).not.toContain('완성')
    expect(host.querySelector('.play-museum-tour')).toBeNull()
    expect(spoken).toEqual([])
    const seen = JSON.parse(window.localStorage.getItem('everyen-play-museum-seen:c16')!) as string[]
    expect(seen.some(id => id.startsWith('hall:'))).toBe(false)
    // 나중에 낱말 기록이 오면 그때 실제 낱말로 완성 의식을 연다
    await act(async () => root.unmount())
    root = createRoot(host)
    await act(async () => root.render(<PlayMuseum growth={growth(8)} childId="c16" knownWords={[...MUSEUM_HALLS[0].words]} today={1} />))
    const ritualDone = [...host.querySelectorAll<HTMLButtonElement>('.play-museum-ritual button')].find(b => b.textContent?.includes('전시실 둘러보기'))
    if (ritualDone) await act(async () => ritualDone.click())
    expect(host.querySelector('.play-museum-ceremony')?.textContent).toContain('동물관 완성')
  })
})
