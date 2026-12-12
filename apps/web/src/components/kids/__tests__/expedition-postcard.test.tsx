// apps/web/src/components/kids/__tests__/expedition-postcard.test.tsx
// @vitest-environment happy-dom
import React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayExpedition } from '../PlayExpedition'
import { COMPANIONS, type CompanionState } from '@/lib/play-content/companions'
import { PLACES } from '@/lib/play-content/expedition'
import { SOUVENIR_ART_IDS } from '../PlayExpeditionArt'
import type { PlayGrowth } from '@/lib/play-content/growth'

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
    const forest = [...spots].find(spot => spot.textContent?.includes('낱말 숲'))!
    expect(forest.querySelector('.play-isle-send')?.textContent).toBe('보내기')
    expect(forest.querySelector('.play-isle-tip')?.getAttribute('aria-hidden')).toBe('true')
    expect(forest.getAttribute('aria-label')).toContain(PLACES[0].intro)
  })

  it('reads an old album card (no stage) as a photo postcard with scene, companion and souvenir shelf', () => {
    const old = { trip: null, album: [{ place: 'sound-beach', companionId: 'momo', souvenir: '소리 조개껍데기', en: 'I like the sea.', ko: '나는 바다가 좋아.', n: 1 }] }
    localStorage.setItem(KEY, JSON.stringify(old))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    const photo = host.querySelector<HTMLElement>('.play-trip-album .play-postcard-photo')!
    expect(photo.querySelector<HTMLElement>('.play-postcard-scene')!.style.backgroundImage).toContain('/kids/scene/letter-beach.svg')
    expect(photo.querySelector('.play-postcard-scenery')).not.toBeNull()
    expect(photo.getAttribute('data-time')).toBe('morning')
    expect(photo.querySelector('.play-postcard-prop')).not.toBeNull()
    expect(photo.querySelector('img.play-postcard-buddy')?.getAttribute('src')).toBe('/kids/momo-2.webp')
    const shell = [...host.querySelectorAll('.play-trip-souvenirs li')].find(li => !li.hasAttribute('data-empty'))!
    expect(host.querySelector('.play-trip-souvenirs .play-trip-shelf-title')?.textContent).toContain('1/30종')
    expect(shell.textContent).toContain('a sound shell')
    act(() => { shell.querySelector('button')!.click() })
    expect(spoken.at(-1)).toMatchObject({ text: 'a sound shell', lang: 'en-US' })
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual(old)
  })

  it('collects a returned trip into a fresh photo postcard you can listen to and read along', () => {
    localStorage.setItem(KEY, JSON.stringify({ trip: { place: 'song-village', companionId: 'momo', stage: 3, startDays: 0, startPlays: 0 }, album: [] }))
    render(<PlayExpedition growth={growth(5)} childId="kid-1" companion={buddy} today={TODAY} />)
    const take = [...host.querySelectorAll('button')].find(button => button.textContent?.includes('엽서 받기'))!
    act(() => { take.click() })
    const fresh = host.querySelector('.play-trip-fresh .play-postcard')!
    expect(fresh.querySelector('img.play-postcard-buddy')?.getAttribute('src')).toBe('/kids/momo-3.webp')
    const english = fresh.querySelector('.play-postcard-en')!.textContent!
    expect(PLACES.find(place => place.id === 'song-village')!.hard.map(card => card.en)).toContain(english)
    const [listen, slow] = [...fresh.querySelectorAll<HTMLButtonElement>('.play-postcard-say')]
    act(() => { listen.click() })
    expect(spoken.at(-1)).toMatchObject({ text: english, lang: 'en-US', rate: 0.85 })
    act(() => { slow.click() })
    expect(spoken.at(-1)?.rate).toBe(0.6)
    expect(fresh.querySelector('.play-postcard-echo')?.textContent).toContain('따라 읽어')
    expect(JSON.parse(localStorage.getItem(KEY)!).album[0].stage).toBe(3)
  })

  it('hides listening buttons when there is no English voice', () => {
    Object.assign(window, { speechSynthesis: { getVoices: () => [{ lang: 'ko-KR' }], cancel: () => {}, speak: () => {}, addEventListener: () => {}, removeEventListener: () => {} } })
    localStorage.setItem(KEY, JSON.stringify({ trip: null, album: [{ place: 'star-sky', companionId: 'nova', souvenir: '별 조각', en: 'I see a star.', ko: '별이 보여.', n: 1, stage: 2 }] }))
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    expect(host.querySelector('.play-postcard-say')).toBeNull()
    expect(host.querySelector('.play-postcard-echo')?.textContent).toContain('소리 내어 읽어')
  })

  it('waits a night: 5 plays on the departure day show "tomorrow", the next day opens the postcard', () => {
    localStorage.setItem(KEY, JSON.stringify({ trip: { place: 'word-forest', companionId: 'momo', stage: 3, startDays: 0, startPlays: 0, startDay: TODAY, startSkills: { listen: 0, speak: 0, read: 0, write: 0 } }, album: [] }))
    render(<PlayExpedition growth={growth(5)} childId="kid-1" companion={buddy} today={TODAY} />)
    expect(host.querySelector('.play-trip-eta')?.textContent).toContain('내일 돌아와요')
    expect([...host.querySelectorAll('button')].some(button => button.textContent?.includes('엽서 받기'))).toBe(false)
    expect(host.querySelector('.play-trip-hint-card')?.textContent).toContain('듣기')
    act(() => { root.unmount() }); host.remove()
    render(<PlayExpedition growth={growth(5)} childId="kid-1" companion={buddy} today={TODAY + 1} />)
    const take = [...host.querySelectorAll('button')].find(button => button.textContent?.includes('엽서 받기'))!
    act(() => { take.click() })
    const saved = JSON.parse(localStorage.getItem(KEY)!)
    expect(saved.album[0]).toMatchObject({ souvenirId: 'bird-nest', souvenir: '새 둥지', skill: 'listen' })
    expect(host.querySelector('.play-trip-fresh .play-postcard-place')?.textContent).toContain('a bird nest')
  })

  it('starts a new trip with the injected day and shows when it comes back', () => {
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    const forest = [...host.querySelectorAll<HTMLButtonElement>('.play-isle-spot')].find(spot => spot.textContent?.includes('낱말 숲'))!
    expect(forest.querySelector('.play-isle-got')?.textContent).toBe('기념품 0/5')
    act(() => { forest.click() })
    expect(JSON.parse(localStorage.getItem(KEY)!).trip).toMatchObject({ place: 'word-forest', startDay: TODAY, startSkills: { listen: 0, speak: 0, read: 0, write: 0 } })
    expect(host.querySelector('.play-trip-eta')?.textContent).toContain('놀이 5번 더 하고, 내일 돌아와요')
  })

  it('shows every souvenir kind per place with a hint for empty slots, and has art for all 30', () => {
    render(<PlayExpedition growth={growth(0)} childId="kid-1" companion={buddy} today={TODAY} />)
    const rows = host.querySelectorAll('.play-trip-shelf-row')
    expect(rows).toHaveLength(PLACES.length)
    expect(rows[0].querySelectorAll('li')).toHaveLength(5)
    expect(rows[0].querySelector('li[data-empty] [role="img"]')?.getAttribute('aria-label')).toContain('듣기를 가장 많이 한 여행')
    for (const place of PLACES) for (const item of place.souvenirs) expect(SOUVENIR_ART_IDS).toContain(item.id)
  })
})
