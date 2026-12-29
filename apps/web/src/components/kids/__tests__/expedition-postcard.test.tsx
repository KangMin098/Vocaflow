// apps/web/src/components/kids/__tests__/expedition-postcard.test.tsx
// @vitest-environment happy-dom
import React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayExpedition } from '../PlayExpedition'
import { COMPANIONS, type CompanionState } from '@/lib/play-content/companions'
import { arrivalQuiz, GRAND_BADGE, packList, packThing, PLACE_BADGES, PLACE_SHOTS, PLACES, postcardWordCheck, tripVisitor, metCompanionIds, WORLD_BADGE, type AlbumCard, type PackItem } from '@/lib/play-content/expedition'
import { PlayRecallProvider } from '../PlayRecall'
import { SOUVENIR_ART_IDS } from '../PlayExpeditionArt'
import type { PlayGrowth } from '@/lib/play-content/growth'
vi.mock('@/lib/play-content/speak', () => import('./speak-test-double'))

vi.mock('@/lib/play-content/sfx', () => ({ sfx: () => {} }))

const s = (n: number) => ({ total: n, today: 0, week: n })
const growth = (plays: number): PlayGrowth => ({ skills: { listen: s(plays), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays: 0 })
const momo = COMPANIONS.find(item => item.id === 'momo')!
const buddy = { companion: momo, stage: 3, trained: 30, next: null, today: 0, progress: 0 } as CompanionState
const KEY = 'everyen-play-trip:kid-1'
/** 주입하는 오늘(일 번호) — 테스트는 시계를 읽지 않는다 */
const TODAY = 20_000

let root: Root
let host: HTMLDivElement
const spoken: { text: string; lang: string; rate: number }[] = []

function render(node: React.ReactElement) {
  host = document.createElement('div'); document.body.appendChild(host)
  root = createRoot(host)
  act(() => { root.render(node) })
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  spoken.length = 0
  class Utterance { lang = ''; rate = 1; constructor(public text: string) {} }
  Object.assign(window, {
    SpeechSynthesisUtterance: Utterance,
    speechSynthesis: { getVoices: () => [{ lang: 'en-US' }], cancel: () => {}, speak: (u: Utterance) => spoken.push({ text: u.text, lang: u.lang, rate: u.rate }), addEventListener: () => {}, removeEventListener: () => {} },
  })
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
})

afterEach(() => {
  act(() => { root.unmount() })
  host.remove()
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('PlayExpedition photo postcards', () => {
  it('keeps place cards small: picture, name and send only, intro moved to a tooltip', () => {
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    const spots = host.querySelectorAll('.play-isle-spot')
    expect(spots).toHaveLength(PLACES.length)
    const forest = [...spots].find(spot => spot.textContent?.includes('Word Forest'))!
    expect(forest.querySelector('.play-isle-send')?.textContent).toBe('Send')
    expect(forest.querySelector('.play-isle-tip')?.getAttribute('aria-hidden')).toBe('true')
    expect(forest.querySelector('.play-isle-tip')?.textContent).toBe(PLACES[0].souvenirEn)
    expect(forest.getAttribute('aria-label')).toContain('Word Forest')
  })

  it('reads an old album card (no stage) as a photo postcard with scene, companion and souvenir shelf', () => {
    const old = { trip: null, album: [{ place: 'sound-beach', companionId: 'momo', souvenir: '소리 조개껍데기', en: 'I like the sea.', ko: '나는 바다가 좋아.', n: 1 }] }
    localStorage.setItem(KEY, JSON.stringify(old))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    const photo = host.querySelector<HTMLElement>('.play-trip-album .play-postcard-photo')!
    expect(photo.querySelector<HTMLElement>('.play-postcard-scene')!.style.backgroundImage).toContain('/kids/scene/place-sound-beach.webp')
    // 전용 장면 원화가 이미 그 곳이라 SVG 풍경·랜드마크를 겹치지 않는다
    expect(photo.querySelector('.play-postcard-scenery')).toBeNull()
    expect(photo.querySelector('.play-postcard-landmark')).toBeNull()
    expect(photo.getAttribute('data-time')).toBe('morning')
    expect(photo.querySelector('.play-postcard-prop')).not.toBeNull()
    expect(photo.querySelector('img.play-postcard-buddy')?.getAttribute('src')).toBe('/kids/momo-2.webp')
    const shell = [...host.querySelectorAll('.play-trip-souvenirs li')].find(li => !li.hasAttribute('data-empty'))!
    expect(host.querySelector('.play-trip-souvenirs .play-trip-shelf-title')?.textContent).toContain('Souvenirs 1')
    expect(shell.textContent).toContain('a sound shell')
    act(() => { shell.querySelector('button')!.click() })
    expect(spoken.at(-1)).toMatchObject({ text: 'a sound shell', lang: 'en-US' })
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual(old)
  })

  it('collects a returned trip into a fresh photo postcard you can listen to and read along', () => {
    localStorage.setItem(KEY, JSON.stringify({ trip: { place: 'song-village', companionId: 'momo', stage: 3, startDays: 0, startPlays: 0 }, album: [] }))
    render(<PlayExpedition growth={growth(5)} childId="kid-1" companion={buddy} today={TODAY} />)
    const take = [...host.querySelectorAll('button')].find(button => button.textContent?.includes('Open postcard'))!
    act(() => { take.click() })
    // 엽서보다 먼저 듣기 문제 하나 — 누른 순간 문제 문장을 들려주고, 그림 셋 중 고른다
    const card = JSON.parse(localStorage.getItem(KEY)!).album[0] as AlbumCard
    const quiz = arrivalQuiz(card)
    expect(spoken.at(-1)).toMatchObject({ text: quiz.say, lang: 'en-US' })
    expect(host.querySelector('.play-trip-quiz-en')?.textContent).toBe(quiz.question)
    expect(host.querySelector('.play-trip-fresh')).toBeNull()
    const options = () => [...host.querySelectorAll<HTMLButtonElement>('.play-trip-quiz-option')]
    expect(options()).toHaveLength(3)
    const answerAt = quiz.options.findIndex(option => option.id === quiz.answer)
    const wrongAt = (answerAt + 1) % 3
    act(() => { options()[wrongAt].click() })
    // 틀리면 그 그림만 표시하고 다시 고른다(벌 없음, 엽서는 이미 앨범에 있다)
    expect(options()[wrongAt].hasAttribute('data-missed')).toBe(true)
    expect(host.querySelector('.play-trip-quiz-feedback')?.textContent).toContain('try another')
    expect(JSON.parse(localStorage.getItem(KEY)!).album).toHaveLength(1)
    act(() => { options()[answerAt].click() })
    expect(host.querySelector('.play-trip-quiz')).toBeNull()
    expect(host.querySelector('.play-trip-quiz-right')?.textContent).toContain(quiz.clue)
    const fresh = host.querySelector('.play-trip-fresh .play-postcard')!
    expect(fresh.querySelector('img.play-postcard-buddy')?.getAttribute('src')).toBe('/kids/momo-3.webp')
    const english = fresh.querySelector('.play-postcard-en')!.textContent!
    expect(PLACES.find(place => place.id === 'song-village')!.hard.map(card => card.en)).toContain(english)
    const [listen, slow] = [...fresh.querySelectorAll<HTMLButtonElement>('.play-postcard-say')]
    act(() => { listen.click() })
    expect(spoken.at(-1)).toMatchObject({ text: english, lang: 'en-US', rate: 0.85 })
    act(() => { slow.click() })
    expect(spoken.at(-1)?.rate).toBe(0.6)
    expect(fresh.querySelector('.play-postcard-echo')?.textContent).toContain('read it out loud')
    expect(JSON.parse(localStorage.getItem(KEY)!).album[0].stage).toBe(3)
  })

  it('hides listening buttons when there is no English voice', () => {
    Object.assign(window, { speechSynthesis: { getVoices: () => [{ lang: 'ko-KR' }], cancel: () => {}, speak: () => {}, addEventListener: () => {}, removeEventListener: () => {} } })
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: [{ place: 'star-sky', companionId: 'nova', souvenir: '별 조각', en: 'I see a star.', ko: '별이 보여.', n: 1, stage: 2 }] }))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    expect(host.querySelector('.play-postcard-say')).toBeNull()
    expect(host.querySelector('.play-postcard-echo')?.textContent).toContain('Read it out loud')
  })

  it('waits a night: 5 plays on the departure day show "tomorrow", the next day opens the postcard', () => {
    localStorage.setItem(KEY, JSON.stringify({ trip: { place: 'word-forest', companionId: 'momo', stage: 3, startDays: 0, startPlays: 0, startDay: TODAY, startSkills: { listen: 0, speak: 0, read: 0, write: 0 } }, album: [] }))
    render(<PlayExpedition growth={growth(5)} childId="kid-1" companion={buddy} today={TODAY} />)
    expect(host.querySelector('.play-trip-eta')?.textContent).toContain('Sleeping over. Back soon!')
    expect([...host.querySelectorAll('button')].some(button => button.textContent?.includes('Open postcard'))).toBe(false)
    expect(host.querySelector('.play-trip-hint-card')?.textContent).toContain('Listen')
    act(() => { root.unmount() }); host.remove()
    render(<PlayExpedition growth={growth(5)} childId="kid-1" companion={buddy} today={TODAY + 1} />)
    const take = [...host.querySelectorAll('button')].find(button => button.textContent?.includes('Open postcard'))!
    act(() => { take.click() })
    const skip = [...host.querySelectorAll('button')].find(button => button.textContent === 'Just open it')!
    act(() => { skip.click() })
    expect(host.querySelector('.play-trip-quiz-right')).toBeNull()
    const saved = JSON.parse(localStorage.getItem(KEY)!)
    expect(saved.album[0]).toMatchObject({ souvenirId: 'bird-nest', souvenir: '새 둥지', skill: 'listen' })
    expect(host.querySelector('.play-trip-fresh .play-postcard-place')?.textContent).toContain('a bird nest')
  })

  it('starts a new trip with the injected day and shows when it comes back', () => {
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    const forest = [...host.querySelectorAll<HTMLButtonElement>('.play-isle-spot')].find(spot => spot.textContent?.includes('Word Forest'))!
    expect(forest.querySelector('.play-isle-got')?.textContent).toBe('★ 0')
    act(() => { forest.click() })
    // 곳을 누르면 먼저 짐 꾸리기 — 아직 떠나지 않는다
    expect(localStorage.getItem(KEY)).toBeNull()
    act(() => { [...host.querySelectorAll('button')].find(button => button.textContent?.includes('Go!'))!.click() })
    expect(JSON.parse(localStorage.getItem(KEY)!).trip).toMatchObject({ place: 'word-forest', startDay: TODAY, startSkills: { listen: 0, speak: 0, read: 0, write: 0 } })
    expect(host.querySelector('.play-trip-eta')?.textContent).toContain('On the way!')
  })

  it('shows one return note whose count matches the map bubble (no second, conflicting line)', () => {
    localStorage.setItem(KEY, JSON.stringify({ trip: { place: 'word-forest', companionId: 'momo', stage: 3, startDays: 0, startPlays: 0, startDay: TODAY - 1, startSkills: { listen: 0, speak: 0, read: 0, write: 0 } }, album: [] }))
    render(<PlayExpedition growth={growth(2)} childId="kid-1" companion={buddy} today={TODAY} />)
    expect(host.querySelector('.play-trip-eta')?.textContent).toContain('On the way!')
    // 지도 말풍선은 걸은 걸음만 — 남은 걸음 · 놀이 수는 세지 않는다(리뷰 07)
    const bubble = [...host.querySelectorAll('.play-trip-map text')].map(t => t.textContent).join(' ')
    expect(bubble).toContain('Step 2')
    expect(bubble).not.toMatch(/남은|left|more/)
    const text = host.textContent ?? ''
    expect(text.match(/On the way!/g)).toHaveLength(1)
    expect(text).not.toContain('놀이 5번을 하면')
    expect(host.querySelector('.play-trip-hint')).toBeNull()
  })

  it('shows every souvenir kind per place with a hint for empty slots, and has art for all 50', () => {
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    const rows = host.querySelectorAll('.play-trip-shelf-row')
    expect(rows).toHaveLength(PLACES.length)
    expect(rows[0].querySelectorAll('li')).toHaveLength(5)
    expect(rows[0].querySelector('li[data-empty] [role="img"]')?.getAttribute('aria-label')).toContain('a listening trip')
    for (const place of PLACES) for (const item of place.souvenirs) expect(SOUVENIR_ART_IDS).toContain(item.id)
  })

  it('reads the arrival question as text when there is no English voice, and the options are keyboard buttons', () => {
    Object.assign(window, { speechSynthesis: { getVoices: () => [{ lang: 'ko-KR' }], cancel: () => {}, speak: () => {}, addEventListener: () => {}, removeEventListener: () => {} } })
    localStorage.setItem(KEY, JSON.stringify({ trip: { place: 'star-sky', companionId: 'momo', stage: 2, startDays: 0, startPlays: 0 }, album: [] }))
    render(<PlayExpedition growth={growth(5)} childId="kid-1" companion={buddy} today={TODAY} />)
    const take = [...host.querySelectorAll('button')].find(button => button.textContent?.includes('Open postcard'))!
    act(() => { take.click() })
    const quiz = arrivalQuiz(JSON.parse(localStorage.getItem(KEY)!).album[0])
    expect(host.querySelector('.play-trip-quiz-clue')?.textContent).toBe(quiz.clue)
    expect(host.querySelector('.play-trip-quiz .play-postcard-say')).toBeNull()
    const options = [...host.querySelectorAll<HTMLButtonElement>('.play-trip-quiz-option')]
    expect(options.every(option => option.type === 'button' && option.getAttribute('aria-label'))).toBe(true)
    expect(document.activeElement).toBe(options[0])
    act(() => { options[quiz.options.findIndex(option => option.id === quiz.answer)].click() })
    expect(host.querySelector('.play-trip-fresh .play-postcard')).not.toBeNull()
  })

  it('shows a place badge on the map card and the showcase for a full set, and the World Explorer badge for all six', () => {
    const forest = PLACES[0]
    const album = forest.souvenirs.map((item, i) => ({ place: forest.id, companionId: 'momo', souvenir: item.name, souvenirId: item.id, en: 'I see a big tree.', ko: '큰 나무가 보여.', n: i + 1 }))
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album }))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    const spot = [...host.querySelectorAll('.play-isle-spot')].find(item => item.textContent?.includes('Word Forest'))!
    expect(spot.querySelector('.play-isle-medal svg.play-badge-art')).not.toBeNull()
    expect(spot.getAttribute('aria-label')).toContain(`badge ${PLACE_BADGES[forest.id].en}`)
    const other = [...host.querySelectorAll('.play-isle-spot')].find(item => item !== spot)!
    expect(other.querySelector('.play-isle-medal')).toBeNull()
    const board = host.querySelector('.play-trip-badges')!
    expect(board.getAttribute('aria-label')).toContain('Trip badges 1')
    expect(board.querySelectorAll('li[data-earned]')).toHaveLength(1)
    expect(host.querySelector('.play-trip-shelf-row[data-full] .play-trip-shelf-medal')).not.toBeNull()
    expect(board.querySelector('.play-trip-badge-world[data-earned]')).toBeNull()
    act(() => { root.unmount() }); host.remove()

    const all = PLACES.flatMap((place, p) => place.souvenirs.map((item, i) => ({ place: place.id, companionId: 'momo', souvenir: item.name, souvenirId: item.id, en: 'Hi.', ko: '안녕.', n: p * 5 + i + 1 })))
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: all }))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    expect(host.querySelector('.play-trip-badge-world[data-earned]')?.textContent).toContain(WORLD_BADGE.en)
    expect(host.querySelector('.play-isle-world')?.textContent).toContain(GRAND_BADGE.en)
    expect(host.querySelectorAll('.play-isle-medal')).toHaveLength(PLACES.length)
  })

  it('celebrates a badge earned by the postcard just received', () => {
    const forest = PLACES[0]
    const four = forest.souvenirs.slice(1).map((item, i) => ({ place: forest.id, companionId: 'momo', souvenir: item.name, souvenirId: item.id, en: 'Hi.', ko: '안녕.', n: i + 1 }))
    // 듣기만 한 여행 — 낱말 숲의 듣기 기념품(새 둥지)으로 다섯 종이 채워진다
    localStorage.setItem(KEY, JSON.stringify({ trip: { place: forest.id, companionId: 'momo', stage: 2, startDays: 0, startPlays: 0, startSkills: { listen: 0, speak: 0, read: 0, write: 0 } }, album: four }))
    render(<PlayExpedition growth={growth(5)} childId="kid-1" companion={buddy} today={TODAY} />)
    act(() => { [...host.querySelectorAll('button')].find(button => button.textContent?.includes('Open postcard'))!.click() })
    act(() => { [...host.querySelectorAll('button')].find(button => button.textContent === 'Just open it')!.click() })
    expect(host.querySelector('.play-trip-newbadge')?.textContent).toContain(PLACE_BADGES[forest.id].en)
  })

  it('writes the child’s fading words on the postcard and checks one once, sending only the first answer to recall', async () => {
    const submit = vi.fn(async (_child: string, word: string, choice: string) => ({ correct: word === choice }))
    localStorage.setItem(KEY, JSON.stringify({ trip: { place: 'word-forest', companionId: 'momo', stage: 3, startDays: 0, startPlays: 0 }, album: [] }))
    const learned: PlayGrowth = { ...growth(5), learnedWords: ['apple', 'tree', 'star'], knownWords: ['apple'] }
    render(<PlayRecallProvider childId="kid-1" submit={submit}><PlayExpedition growth={learned} childId="kid-1" companion={buddy} today={TODAY} /></PlayRecallProvider>)
    act(() => { [...host.querySelectorAll('button')].find(button => button.textContent?.includes('Open postcard'))!.click() })
    const card = JSON.parse(localStorage.getItem(KEY)!).album[0] as AlbumCard
    expect(card).toMatchObject({ words: ['tree', 'star', 'apple'], mine: 3, faded: 2, day: TODAY })
    // 도착 문제 → 낱말 확인(누른 순간 낱말을 들려준다)
    act(() => { [...host.querySelectorAll('button')].find(button => button.textContent === 'Just open it')!.click() })
    expect(spoken.at(-1)?.text).toBe('tree')
    const check = postcardWordCheck(card)!
    const options = () => [...host.querySelectorAll<HTMLButtonElement>('.play-trip-word-option')]
    expect(options().map(option => option.textContent)).toEqual(check.options)
    expect(host.querySelector('.play-trip-fresh')).toBeNull()
    const wrongAt = check.options.findIndex(word => word !== 'tree')
    await act(async () => { options()[wrongAt].click() })
    expect(options()[wrongAt].hasAttribute('data-missed')).toBe(true)
    await act(async () => { options()[check.options.indexOf('tree')].click() })
    // 첫 답만(다시 고른 답은 보내지 않는다), 보기 수 = 3
    expect(submit).toHaveBeenCalledTimes(1)
    expect(submit).toHaveBeenCalledWith('kid-1', 'tree', check.options[wrongAt], check.options)
    const fresh = host.querySelector('.play-trip-fresh')!
    expect(fresh.querySelector('.play-trip-word-recorded')?.textContent).toContain('Saved')
    const chips = [...fresh.querySelectorAll('.play-postcard-words li')]
    expect(chips.map(chip => chip.querySelector('[lang="en"]')?.textContent)).toEqual(['tree', 'star', 'apple'])
    expect(chips[0].hasAttribute('data-faded')).toBe(true)
    expect(chips[0].textContent).toContain('Again')
    expect(chips[2].hasAttribute('data-faded')).toBe(false)
    act(() => { chips[1].querySelector('button')!.click() })
    expect(spoken.at(-1)?.text).toBe('star')
  })

  it('opens the postcard with place words and no check when there is no learned-word record (nothing sent)', () => {
    const submit = vi.fn(async () => ({ correct: true }))
    localStorage.setItem(KEY, JSON.stringify({ trip: { place: 'sound-beach', companionId: 'momo', stage: 3, startDays: 0, startPlays: 0 }, album: [] }))
    render(<PlayRecallProvider childId="kid-1" submit={submit}><PlayExpedition growth={growth(5)} childId="kid-1" companion={buddy} today={TODAY} /></PlayRecallProvider>)
    act(() => { [...host.querySelectorAll('button')].find(button => button.textContent?.includes('Open postcard'))!.click() })
    act(() => { [...host.querySelectorAll('button')].find(button => button.textContent === 'Just open it')!.click() })
    expect(host.querySelector('.play-trip-wordcheck')).toBeNull()
    const words = host.querySelectorAll('.play-trip-fresh .play-postcard-words li')
    expect(words).toHaveLength(3)
    for (const li of words) expect(li.hasAttribute('data-mine')).toBe(false)
    expect(submit).not.toHaveBeenCalled()
  })

  it('shows folded old trips as one-line summaries and still counts them in the album and the souvenir shelf', () => {
    const full = { place: 'star-sky', companionId: 'momo', souvenir: '별 조각', souvenirId: 'star-piece', en: 'I see a star.', ko: '별이 보여.', n: 3, stage: 2 }
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: [full], folded: ['1|0.2|20001|tree,leaf', '2|1.0||'] }))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    expect(host.querySelector('#play-trip-title')?.textContent).toContain('3 postcards')
    expect(host.querySelectorAll('.play-trip-album .play-postcard')).toHaveLength(1)
    const rows = [...host.querySelectorAll('.play-trip-folded li')]
    expect(rows).toHaveLength(2)
    expect(host.querySelector('.play-trip-folded summary')?.textContent).toContain('Old trips')
    expect(rows[1].getAttribute('aria-label')).toContain('Word Forest')
    expect(rows[1].getAttribute('aria-label')).toContain('a word leaf')
    expect(rows[1].querySelector('time')?.textContent).toMatch(/^\d+\/\d+$/)
    act(() => { rows[1].querySelector('button')!.click() })
    expect(spoken.at(-1)?.text).toBe('tree')
    expect(host.querySelector('.play-trip-souvenirs .play-trip-shelf-title')?.textContent).toContain('Souvenirs 3')
  })

  it('places the travelling companion along the path in proportion to the trip progress', () => {
    const at = (plays: number) => {
      localStorage.setItem(KEY, JSON.stringify({ trip: { place: 'word-forest', companionId: 'momo', stage: 3, startDays: 0, startPlays: 0, startDay: TODAY, startSkills: { listen: 0, speak: 0, read: 0, write: 0 } }, album: [] }))
      render(<PlayExpedition growth={growth(plays)} childId="kid-1" companion={buddy} today={TODAY} />)
      const traveller = host.querySelector<SVGGElement>('.play-trip-traveller')!.style.transform
      const walked = host.querySelector('.play-trip-walked')!.getAttribute('stroke-dasharray')
      act(() => { root.unmount() }); host.remove()
      const [x] = traveller.match(/-?[\d.]+/g)!.map(Number)
      return { x, walked }
    }
    const steps = [0, 1, 2, 3, 4, 5].map(at)
    expect(steps.map(step => step.walked)).toEqual(['0 100', '20 100', '40 100', '60 100', '80 100', '100 100'])
    expect(steps[0].x).toBeCloseTo(30)
    expect(steps[5].x).toBeCloseTo(380)
    for (let i = 1; i < steps.length; i++) expect(steps[i].x).toBeGreaterThan(steps[i - 1].x)
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
  })
})

describe('PlayExpedition packing (T9) and the guest at home (T10)', () => {
  const button = (text: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent?.includes(text))!
  const packOption = (id: PackItem) => host.querySelectorAll<HTMLButtonElement>('.play-trip-pack-option')[packList('word-forest', 0).options.indexOf(id)]
  const tripOf = (packed?: PackItem[]) => ({ place: 'word-forest', companionId: 'momo', stage: 3, startDays: 0, startPlays: 0, startDay: TODAY, startSkills: { listen: 0, speak: 0, read: 0, write: 0 }, ...(packed ? { packed } : {}) })

  it('asks for two things in English, lets the child pack two of six pictures, and departs with the bag', () => {
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    const list = packList('word-forest', 0)
    act(() => { [...host.querySelectorAll<HTMLButtonElement>('.play-isle-spot')].find(spot => spot.textContent?.includes('Word Forest'))!.click() })
    // 누른 순간 동료가 영어로 준비물을 말한다
    expect(spoken.at(-1)).toMatchObject({ text: list.en, lang: 'en-US' })
    expect(host.querySelector('.play-trip-pack')).not.toBeNull()
    expect(host.querySelector('.play-isle')).toBeNull()
    expect(host.querySelectorAll('.play-trip-pack-option')).toHaveLength(6)
    act(() => { button('Slow').click() })
    expect(spoken.at(-1)).toMatchObject({ text: list.en, rate: 0.6 })
    act(() => { packOption(list.need[0]).click() })
    act(() => { packOption(list.need[1]).click() })
    expect(packOption(list.need[0]).getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelector('.play-trip-bag')?.getAttribute('aria-label')).toBe(`My bag: ${packThing(list.need[0]).en}, ${packThing(list.need[1]).en}`)
    // 가방이 차면 다른 그림은 담기지 않는다 · 다시 누르면 꺼낸다
    const other = list.options.find(id => !list.need.includes(id))!
    expect(packOption(other).getAttribute('aria-disabled')).toBe('true')
    act(() => { packOption(other).click() })
    expect(host.querySelectorAll('.play-trip-bag li[data-filled]')).toHaveLength(2)
    act(() => { packOption(list.need[0]).click() })
    expect(host.querySelector('.play-trip-bag')?.getAttribute('aria-label')).toBe(`My bag: ${packThing(list.need[1]).en}`)
    act(() => { packOption(list.need[0]).click() })
    expect(localStorage.getItem(KEY)).toBeNull()
    act(() => { button('Go!').click() })
    const trip = JSON.parse(localStorage.getItem(KEY)!).trip
    expect(trip).toMatchObject({ place: 'word-forest', packed: [list.need[1], list.need[0]] })
    expect(host.querySelector('.play-trip-pack')).toBeNull()
    const note = host.querySelector('.play-trip-bagnote')!
    expect(note.querySelector('[lang="en"]')?.textContent).toBe(list.en)
    expect(note.querySelectorAll('li[data-got]')).toHaveLength(2)
  })

  it('departs with a wrong bag too (no penalty), and the postcard keeps its default prop', () => {
    const list = packList('word-forest', 0)
    const wrong = list.options.filter(id => !list.need.includes(id)).slice(0, 2)
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    act(() => { [...host.querySelectorAll<HTMLButtonElement>('.play-isle-spot')].find(spot => spot.textContent?.includes('Word Forest'))!.click() })
    act(() => { packOption(wrong[0]).click() })
    act(() => { packOption(wrong[1]).click() })
    act(() => { button('Go!').click() })
    expect(JSON.parse(localStorage.getItem(KEY)!).trip.packed).toEqual(wrong)
    expect(host.querySelectorAll('.play-trip-bagnote li[data-got]')).toHaveLength(0)
    expect(host.querySelector('.play-trip-bagnote')?.textContent).toContain('That is OK')
    act(() => { root.unmount() }); host.remove()
    render(<PlayExpedition growth={growth(5)} childId="kid-1" companion={buddy} today={TODAY + 1} />)
    act(() => { button('Open postcard').click() })
    act(() => { button('Just open it').click() })
    const prop = host.querySelector('.play-trip-fresh .play-postcard-prop')!
    expect(prop.getAttribute('data-prop')).toBe(PLACE_SHOTS['word-forest'][0].prop)
    expect(prop.hasAttribute('data-packed')).toBe(false)
    expect(host.querySelector('.play-trip-fresh .play-postcard-pack')).toBeNull()
  })

  it('shows the text when there is no English voice, focuses the first picture, and can go back to the map without leaving', () => {
    Object.assign(window, { speechSynthesis: { getVoices: () => [{ lang: 'ko-KR' }], cancel: () => {}, speak: () => {}, addEventListener: () => {}, removeEventListener: () => {} } })
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    act(() => { [...host.querySelectorAll<HTMLButtonElement>('.play-isle-spot')].find(spot => spot.textContent?.includes('Word Forest'))!.click() })
    expect(host.querySelector('.play-trip-pack-say')?.textContent).toBe(packList('word-forest', 0).en)
    expect(document.activeElement).toBe(host.querySelector('.play-trip-pack-option'))
    act(() => { button('Pick another place').click() })
    expect(host.querySelector('.play-trip-pack')).toBeNull()
    expect(host.querySelector('.play-isle')).not.toBeNull()
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('tells the packed things in the trip story, and a guest drops by home from step 2 with an English note and a sticker', () => {
    const list = packList('word-forest', 0)
    localStorage.setItem(KEY, JSON.stringify({ trip: tripOf(list.need), album: [] }))
    render(<PlayExpedition growth={growth(1)} childId="kid-1" companion={buddy} today={TODAY} />)
    expect(host.querySelector('.play-trip-guest-card')).toBeNull()
    expect(host.querySelector('.play-trip-map .play-trip-guest')).toBeNull()
    act(() => { root.unmount() }); host.remove()
    render(<PlayExpedition growth={growth(2)} childId="kid-1" companion={buddy} today={TODAY} />)
    expect(host.querySelector('.play-trip-story')?.textContent).toContain(`took the ${packThing(list.need[0]).en} out of the bag`)
    const guest = tripVisitor({ companionId: 'momo' }, [], metCompanionIds(growth(2)))!
    expect(guest.id).not.toBe('momo')
    const card = host.querySelector('.play-trip-guest-card')!
    expect(card.textContent).toContain('came to visit')
    expect(card.textContent).not.toMatch(/[\uAC00-\uD7A3]/)
    expect(card.querySelector('.play-trip-guest-note')?.textContent).toBe(guest.note.en)
    expect(card.querySelector('.play-trip-guest-gift')?.getAttribute('aria-label')).toContain(guest.sticker.en)
    expect(host.querySelector('.play-trip-map .play-trip-guest')).not.toBeNull()
    expect(host.querySelector('.play-trip-map')?.getAttribute('aria-label')).toContain('came to visit')
    act(() => { card.querySelector('button')!.click() })
    expect(spoken.at(-1)).toMatchObject({ text: guest.note.en, lang: 'en-US' })
    // 금화는 주지 않는다(저장값에 금화 칸 없음)
    expect(localStorage.getItem(KEY)).not.toMatch(/coin|gold/i)
  })

  it('puts the packed thing on the postcard photo and story, and sticks the guest sticker into the album', () => {
    const list = packList('word-forest', 0)
    localStorage.setItem(KEY, JSON.stringify({ trip: tripOf([list.need[1]]), album: [] }))
    render(<PlayExpedition growth={growth(5)} childId="kid-1" companion={buddy} today={TODAY + 1} />)
    expect(host.querySelector('.play-trip-guestbook')?.getAttribute('aria-label')).toBe('Friend stickers 0')
    act(() => { button('Open postcard').click() })
    act(() => { button('Just open it').click() })
    const fresh = host.querySelector('.play-trip-fresh')!
    const prop = fresh.querySelector('.play-postcard-prop')!
    expect(prop.getAttribute('data-prop')).toBe(list.need[1])
    expect(prop.hasAttribute('data-packed')).toBe(true)
    expect(fresh.querySelector('.play-postcard-pack')?.textContent).toBe(`I used my ${packThing(list.need[1]).en}.`)
    const guest = tripVisitor({ companionId: 'momo' }, [], metCompanionIds(growth(5)))!
    expect(fresh.querySelector('.play-postcard-guest')?.textContent).toContain(guest.note.en)
    const saved = JSON.parse(localStorage.getItem(KEY)!).album[0] as AlbumCard
    expect(saved).toMatchObject({ packed: [list.need[1]], guest: guest.id })
    const book = host.querySelector('.play-trip-guestbook')!
    expect(book.getAttribute('aria-label')).toBe('Friend stickers 1')
    expect(book.querySelector(`li[aria-label="${guest.sticker.en} 1"]`)).not.toBeNull()
    // 들은 엽서 문장에 준비물 한 줄도 들어 있다
    act(() => { fresh.querySelector<HTMLButtonElement>('.play-postcard-listen .play-postcard-say')!.click() })
    expect(spoken.at(-1)?.text).toContain(`I used my ${packThing(list.need[1]).en}.`)
  })
})
