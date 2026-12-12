// apps/web/src/components/kids/__tests__/season-track.test.tsx
// @vitest-environment happy-dom
import React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { SeasonQuest } from '../PlaySeasonTrack'
import { calendarDay, mondayOf } from '@/lib/play-content/seasons'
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

const buttons = () => [...host.querySelectorAll('button')]
const byLabel = (label: string) => buttons().find(button => button.getAttribute('aria-label') === label)

it('단 카드에 보상 이름과 금화가 보이고, 이번 주 단을 받으면 시즌 해 · 주 키로 남는다', () => {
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
