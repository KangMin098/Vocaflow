// apps/web/src/components/kids/__tests__/season-track.test.tsx
// @vitest-environment happy-dom
import React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { SeasonQuest } from '../PlaySeasonTrack'
import { calendarDay, mondayOf, trackKey } from '@/lib/play-content/seasons'
import type { PlayGrowth } from '@/lib/play-content/growth'

const NOW = new Date('2027-01-13T10:00:00') // 겨울 7주째
const THIS = mondayOf(calendarDay(NOW))
const s = (week: number) => ({ total: week, today: 0, week })
const growth: PlayGrowth = {
  skills: { listen: s(2), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 1,
  weeks: [{ start: THIS - 7, skills: { listen: 5, speak: 0, read: 0, write: 0 }, listening: null }, { start: THIS, skills: { listen: 2, speak: 0, read: 0, write: 0 }, listening: null }],
}

let root: Root
let host: HTMLElement
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); localStorage.clear() })

/** 지난 주(6주)를 이 기기가 봤다 — 논 날 4일 · 놀이 5번 */
const seedLastWeek = () => localStorage.setItem('everyen-play-event-weeks:kid-1', JSON.stringify({ [THIS - 7]: { plays: 5, speak: 0, read: 0, days: 4 } }))
const buttons = () => [...host.querySelectorAll('button')]
const byLabel = (label: string) => buttons().find(button => button.getAttribute('aria-label') === label)

it('단 카드에 보상 이름과 금화가 보이고, 이번 주 단을 받으면 시즌 해 · 주 키로 남는다', () => {
  seedLastWeek()
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  const text = host.textContent ?? ''
  expect(text).toContain('겨울 눈꽃 모험')
  expect(text).toContain('7주째')
  expect(text).toContain('금화 2')
  expect(text).toContain('눈꽃 도장')
  expect(text).toContain('보너스 단 · 금화 5')
  // 지난 주(6주)에 닿고 안 받은 단 안내
  expect(text).toContain('지난 주에 받을 보상이 5개 기다려요')
  const take = byLabel('이번 주 1단 금화 2 받기')
  expect(take).toBeTruthy()
  act(() => { take!.click() })
  expect(JSON.parse(localStorage.getItem('everyen-play-events:kid-1') ?? '[]')).toContain('track:winter:2026:w7:1')
  expect(byLabel('이번 주 1단 금화 2 받기')).toBeUndefined()
  // 주 기록이 기기에 남는다
  expect(Object.keys(JSON.parse(localStorage.getItem('everyen-play-event-weeks:kid-1') ?? '{}'))).toContain(String(THIS - 7))
})

it('지난 주를 고르면 그 주 단을 받을 수 있다(소멸 없음)', () => {
  seedLastWeek()
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  const chip = byLabel('6주, 받을 보상 5개')
  expect(chip).toBeTruthy()
  act(() => { chip!.click() })
  expect(chip!.getAttribute('aria-pressed')).toBe('true')
  const take = byLabel('6주 5단 눈꽃 큰 도장 받기')
  expect(take).toBeTruthy()
  act(() => { take!.click() })
  expect(JSON.parse(localStorage.getItem('everyen-play-events:kid-1') ?? '[]')).toContain('track:winter:2026:w6:5')
})

it('시즌 영어 미션: 듣고 그림을 고르면 다음 낱말로 넘어간다', () => {
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  const start = buttons().find(button => button.textContent?.includes('듣고 시작하기'))
  act(() => { start!.click() })
  expect(host.textContent).toContain('1 / 3')
  const wrong = byLabel('차가운')
  act(() => { wrong!.click() })
  expect(host.textContent).toContain('다시 들어 볼까요')
  act(() => { byLabel('별')!.click() })
  expect(host.textContent).toContain('2 / 3')
})

it('지난 주 논 날 기록이 없으면 놀았던 하루만 인정한다 — 날 단은 꾸며 열지 않는다', () => {
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  expect(byLabel('6주, 받을 보상 2개')).toBeTruthy()
})

it('주 칩에 같은 말이 두 번 나오지 않고, 다 닿으면 「0번 더」 대신 끝 단 도착을 알린다', () => {
  const full: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: s(6) }, daysThisWeek: 4 }
  act(() => { root.render(<SeasonQuest growth={full} childId="kid-1" now={NOW} />) })
  for (const chip of host.querySelectorAll('.play-st-weeks button')) {
    expect(chip.querySelector('b')?.textContent).not.toBe(chip.querySelector('small')?.textContent)
  }
  expect(host.textContent).toContain('끝 단까지 다 닿았어요')
  expect(host.textContent).not.toContain('0번 더')
  expect(host.textContent).toContain('4일 놀기')
})

it('도장 교환소: 두 번 눌러 바꾸고, 꾸미기는 이벤트 보관함으로 열린다 · 큰 선물은 모은 수로', () => {
  // 1~6주에 2·4·5단을 받았다 — 도장 2 + 5×5 = 27개
  const claims = Array.from({ length: 6 }, (_, index) => [2, 4, 5].map(tier => trackKey('winter', 2026, index + 1, tier))).flat()
  localStorage.setItem('everyen-play-events:kid-1', JSON.stringify(claims))
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  expect(host.textContent).toContain('눈꽃 도장 교환소')
  expect(host.textContent).toContain('쓸 수 있는 도장 27개')
  act(() => { byLabel('칭호 「눈꽃 모험가」 도장 8개로 바꾸기')!.click() })
  // 첫 누름은 확인만 — 아직 쓰지 않는다
  expect(localStorage.getItem('everyen-play-stamp-shop:kid-1')).toBeNull()
  act(() => { byLabel('도장 8개를 써서 칭호 「눈꽃 모험가」 바꾸기')!.click() })
  expect(JSON.parse(localStorage.getItem('everyen-play-stamp-shop:kid-1') ?? '[]')).toEqual(['shop:winter:2026:title'])
  expect(host.querySelector('.play-st-title-ribbon')?.textContent).toContain('눈꽃 모험가')
  expect(host.textContent).toContain('쓸 수 있는 도장 19개')
  // 꾸미기(24개)는 잔액이 모자라 아직 못 바꾼다 · 큰 선물(30개 모으기)은 3개 더
  expect(byLabel('달 종 도장 24개로 바꾸기')).toBeUndefined()
  expect(host.textContent).toContain('5개 더 모으면')
  expect(host.textContent).toContain('3개 더')
})

it('도장 교환소: 꾸미기를 바꾸면 기존 꾸미기 보관함에 들어가 보상 길 기록은 그대로 남는다', () => {
  const claims = Array.from({ length: 6 }, (_, index) => [2, 4, 5].map(tier => trackKey('winter', 2026, index + 1, tier))).flat()
  localStorage.setItem('everyen-play-events:kid-1', JSON.stringify(claims))
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  act(() => { byLabel('달 종 도장 24개로 바꾸기')!.click() })
  act(() => { byLabel('도장 24개를 써서 달 종 바꾸기')!.click() })
  const events = JSON.parse(localStorage.getItem('everyen-play-events:kid-1') ?? '[]') as string[]
  expect(events).toContain('moon-bell')
  expect(events).toEqual(expect.arrayContaining(claims))
  expect(JSON.parse(localStorage.getItem('everyen-play-stamp-shop:kid-1') ?? '[]')).toEqual(['shop:winter:2026:decor:moon-bell'])
  expect(host.textContent).toContain('달 종을 받았어요')
})
