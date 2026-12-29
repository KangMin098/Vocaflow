// apps/web/src/components/kids/__tests__/season-track.test.tsx
// @vitest-environment happy-dom
import React from 'react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SeasonQuest } from '../PlaySeasonTrack'
import { PlayRecallProvider } from '../PlayRecall'
import { HubWalletProvider } from '../HubWalletContext'
import { calendarDay, mondayOf, trackKey } from '@/lib/play-content/seasons'
import type { PlayGrowth } from '@/lib/play-content/growth'

// 78c435fb14 부터 speak.ts 는 브라우저 음성을 부르지 않는다 — 화면이 넘긴 글은 시험 대역으로 본다
vi.mock('@/lib/play-content/speak', () => import('./speak-test-double'))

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
/** 그림 고르기 단추(아이 화면은 영어만 — 단추 이름에 뜻을 넣지 않는다) */
const pic = (word: string, scope: ParentNode = host) => scope.querySelector<HTMLButtonElement>(`button[data-word="${word}"]`)!

/** 영어 음성 대역 — 들려준 말을 모은다 */
const spoken: string[] = []
beforeEach(() => {
  spoken.length = 0
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(say: { text: string }) { spoken.push(say.text) }, getVoices: () => [] } })
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class { text: string; lang = ''; rate = 1; constructor(text: string) { this.text = text } } })
})

it('단 카드에 보상 이름이 보이고, 2주부터 1단 스티커를 받으면 스티커 기록에만 남고 영어 이름을 들려준다', () => {
  seedLastWeek()
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  const text = host.textContent ?? ''
  expect(text).toContain('Winter Snow Trip')
  expect(text).toContain('Week 7')
  expect(text).toContain('Snowflake stamp')
  expect(text).toContain('Bonus · 5 coins')
  expect(text).toContain('Stickers 0')
  // 지난 주(6주)에 닿고 안 받은 단 안내
  expect(text).toContain('Gifts are waiting! See week 6')
  // 6주 1·3단이 눈송이·눈구름을 먼저 잡고, 이번 주 1단은 그다음 소나무
  const take = byLabel('Take step 1: pine tree sticker')
  expect(take).toBeTruthy()
  act(() => { take!.click() })
  expect(JSON.parse(localStorage.getItem('everyen-play-season-stickers:kid-1') ?? '[]')).toEqual(['sticker:winter:2026:w7:1:2'])
  // 금화 기록(track 키)은 만들지 않는다 — 그 단 금화는 없다
  expect(JSON.parse(localStorage.getItem('everyen-play-events:kid-1') ?? '[]')).not.toContain('track:winter:2026:w7:1')
  expect(byLabel('Take step 1: pine tree sticker')).toBeUndefined()
  expect(spoken).toEqual(['pine tree'])
  // 받은 스티커가 앨범 칸으로 날아가는 동안은 받기 전 숫자 — 닿으면(애니메이션 끝) 오른다
  const fly = host.querySelector('.play-st-fly')!
  expect(fly.getAttribute('data-to')).toBe('album')
  expect(host.textContent).toContain('Stickers 0')
  act(() => { fly.dispatchEvent(new Event('animationend', { bubbles: true })) })
  expect(host.querySelector('.play-st-fly')).toBeNull()
  expect(host.textContent).toContain('Stickers 1')
  // 앨범에서 누르면 다시 들려준다
  act(() => { byLabel('Play pine tree sticker')!.click() })
  expect(spoken).toEqual(['pine tree', 'pine tree'])
  // 주 기록이 기기에 남는다
  expect(Object.keys(JSON.parse(localStorage.getItem('everyen-play-event-weeks:kid-1') ?? '{}'))).toContain(String(THIS - 7))
})

it('칭호 띠와 액자는 계절 무늬로 그린다 — 교환소 미리 보기도 같은 모양', () => {
  localStorage.setItem('everyen-play-stamp-shop:kid-1', JSON.stringify(['shop:winter:2026:title', 'shop:winter:2026:frame']))
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  const ribbon = host.querySelector('.play-st-title-ribbon')!
  expect(ribbon.textContent).toContain('Snow Explorer')
  expect(ribbon.querySelector('svg')).toBeTruthy()
  expect(ribbon.querySelectorAll('.play-st-dot').length).toBeGreaterThan(0)
  expect(host.querySelectorAll('.play-st-frame-corners svg')).toHaveLength(4)
  expect(host.querySelector('.play-st-shop-items [data-slot="title"] .play-st-ribbon-swatch svg')).toBeTruthy()
  expect(host.querySelectorAll('.play-st-shop-items [data-slot="frame"] .play-st-frame-swatch .play-st-dot')).toHaveLength(4)
})

it('지난 주를 고르면 그 주 단을 받을 수 있다(소멸 없음)', () => {
  seedLastWeek()
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  const chip = byLabel('Week 6, 5 waiting')
  expect(chip).toBeTruthy()
  act(() => { chip!.click() })
  expect(chip!.getAttribute('aria-pressed')).toBe('true')
  const take = byLabel('Take step 5: Snowflake big stamp')
  expect(take).toBeTruthy()
  act(() => { take!.click() })
  expect(JSON.parse(localStorage.getItem('everyen-play-events:kid-1') ?? '[]')).toContain('track:winter:2026:w6:5')
})

it('시즌 영어 미션: 7주째 낱말(주마다 바뀜)을 듣고 그림을 고르면 다음 낱말로 넘어간다 · 기록이 없으면 기억 상태를 꾸미지 않는다', () => {
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  expect(host.textContent).toContain('Week 7 words')
  expect(host.textContent).not.toContain('I know')
  const start = buttons().find(button => button.textContent?.includes('Listen and start'))
  act(() => { start!.click() })
  expect(host.textContent).toContain('Word 1')
  act(() => { pic('shoe').click() })
  expect(host.textContent).toContain('Listen again')
  act(() => { pic('moon').click() })
  expect(host.textContent).toContain('Word 2')
})

it('시즌 영어 미션: 실제 낱말 기록(knownWords)이 있으면 그 기록으로만 「기억해요」를 보인다', () => {
  act(() => { root.render(<SeasonQuest growth={{ ...growth, knownWords: ['moon', 'cat'] }} childId="kid-1" now={NOW} />) })
  expect(host.textContent).toContain('I know 1')
  const items = [...host.querySelectorAll('.play-st-words-record li')]
  expect(items.map(item => item.hasAttribute('data-known'))).toEqual([true, false, false])
})

it('지난 주 논 날 기록이 없으면 놀았던 하루만 인정한다 — 날 단은 꾸며 열지 않는다', () => {
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  expect(byLabel('Week 6, 2 waiting')).toBeTruthy()
})

it('주 칩에 같은 말이 두 번 나오지 않고, 다 닿으면 「0번 더」 대신 끝 단 도착을 알린다', () => {
  const full: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: s(6) }, daysThisWeek: 4 }
  act(() => { root.render(<SeasonQuest growth={full} childId="kid-1" now={NOW} />) })
  for (const chip of host.querySelectorAll('.play-st-weeks button')) {
    expect(chip.querySelector('b')?.textContent).not.toBe(chip.querySelector('small')?.textContent)
  }
  expect(host.textContent).toContain('You reached the top')
  expect(host.textContent).not.toContain('0번 더')
  expect(host.textContent).toContain('Play on 4 days')
})

it('도장 교환소: 두 번 눌러 바꾸고, 꾸미기는 이벤트 보관함으로 열린다 · 큰 선물은 모은 수로', () => {
  // 1~6주에 2·4·5단을 받았다 — 도장 2 + 5×5 = 27개
  const claims = Array.from({ length: 6 }, (_, index) => [2, 4, 5].map(tier => trackKey('winter', 2026, index + 1, tier))).flat()
  localStorage.setItem('everyen-play-events:kid-1', JSON.stringify(claims))
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  expect(host.textContent).toContain('Snowflake stamp shop')
  expect(host.textContent).toContain('Stamps to spend 27')
  act(() => { byLabel('Trade 8 stamps for Snow Explorer')!.click() })
  // 첫 누름은 확인만 — 아직 쓰지 않는다
  expect(localStorage.getItem('everyen-play-stamp-shop:kid-1')).toBeNull()
  act(() => { byLabel('Use 8 stamps for Snow Explorer')!.click() })
  expect(JSON.parse(localStorage.getItem('everyen-play-stamp-shop:kid-1') ?? '[]')).toEqual(['shop:winter:2026:title'])
  expect(host.querySelector('.play-st-title-ribbon')?.textContent).toContain('Snow Explorer')
  expect(host.textContent).toContain('Stamps to spend 19')
  // 꾸미기(24개)는 잔액이 모자라 아직 못 바꾼다 · 큰 선물(30개 모으기)은 3개 더
  expect(byLabel('Trade 24 stamps for Moon bell')).toBeUndefined()
  expect(host.textContent).not.toMatch(/\d+ more/) // 모자란 도장 수는 보이지 않는다(검수 07)
  expect(host.querySelector('.play-st-shop')?.textContent).not.toMatch(/\d+\s*\/\s*\d+/)
})

it('도장 교환소: 꾸미기를 바꾸면 기존 꾸미기 보관함에 들어가 보상 길 기록은 그대로 남는다', () => {
  const claims = Array.from({ length: 6 }, (_, index) => [2, 4, 5].map(tier => trackKey('winter', 2026, index + 1, tier))).flat()
  localStorage.setItem('everyen-play-events:kid-1', JSON.stringify(claims))
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  act(() => { byLabel('Trade 24 stamps for Moon bell')!.click() })
  act(() => { byLabel('Use 24 stamps for Moon bell')!.click() })
  const events = JSON.parse(localStorage.getItem('everyen-play-events:kid-1') ?? '[]') as string[]
  expect(events).toContain('moon-bell')
  expect(events).toEqual(expect.arrayContaining(claims))
  expect(JSON.parse(localStorage.getItem('everyen-play-stamp-shop:kid-1') ?? '[]')).toEqual(['shop:winter:2026:decor:moon-bell'])
  expect(host.textContent).toContain('You got Moon bell!')
})

it('시즌 낱말 결산: learnedWords ∩ 시즌 낱말 수를 보이고, 기억한 낱말마다 스티커를 받는다(learnedWords 우선)', () => {
  seedLastWeek()
  act(() => { root.render(<SeasonQuest growth={{ ...growth, learnedWords: ['star', 'moon', 'apple'], knownWords: ['cold'] }} childId="kid-1" now={NOW} />) })
  const harvest = host.querySelector('.play-st-harvest')!
  expect(harvest.textContent).toContain('Season words I know')
  expect(harvest.querySelector('.play-st-harvest-head strong')?.textContent).toBe('2')
  expect(harvest.textContent).not.toMatch(/\d+\s*\/\s*\d+/) // 남은 수(12개 중)는 보이지 않는다(검수 07)
  // 닿은 단(6주 1·3단 · 이번 주 1단) 다음 차례: star → 눈 덮인 산(3번)
  const take = byLabel('I know star! Take the snowy mountain sticker')
  expect(take).toBeTruthy()
  act(() => { take!.click() })
  expect(JSON.parse(localStorage.getItem('everyen-play-season-stickers:kid-1') ?? '[]')).toEqual(['sticker:winter:2026:word-star:3'])
  expect(spoken).toEqual(['snowy mountain'])
  expect(harvest.querySelector('.play-st-got')?.textContent).toContain('snowy mountain')
  // 이번 주 시즌 낱말 기록도 learnedWords 를 먼저 본다(moon 기억 · cold 는 knownWords 에만 있어 보지 않는다)
  expect(host.textContent).toContain('I know 1')
})

it('지난 시즌 기록은 화면을 열 때 요약 누계로 접힌다 — 꾸미기 id·이번 시즌 기록은 그대로', () => {
  const autumn = [1, 2, 3, 4, 5].map(tier => trackKey('autumn', 2026, 3, tier))
  localStorage.setItem('everyen-play-events:kid-1', JSON.stringify(['maple-scarf', ...autumn, trackKey('winter', 2026, 6, 2)]))
  localStorage.setItem('everyen-play-season-stickers:kid-1', JSON.stringify(['sticker:autumn:2026:w2:1:0', 'sticker:winter:2026:w6:1:0']))
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  expect(JSON.parse(localStorage.getItem('everyen-play-events:kid-1') ?? '[]')).toEqual(['maple-scarf', trackKey('winter', 2026, 6, 2), 'track-sum:autumn:2026:00001f'])
  expect(JSON.parse(localStorage.getItem('everyen-play-season-stickers:kid-1') ?? '[]')).toEqual(['sticker:winter:2026:w6:1:0', 'sticker-sum:autumn:2026:001'])
  expect(host.textContent).toContain('All my season stickers: 2')
})

it('축제 주간: 마지막 주 4단은 도장 + 시즌 챈트, 받으면 시즌 낱말 챈트가 열려 박자 맞춰 듣기를 한다', () => {
  const last = new Date('2026-12-29T10:00:00') // 별빛 축제 3주째(마지막 주) · 겨울 5주째
  const week = mondayOf(calendarDay(last))
  const busy: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: s(6) }, daysThisWeek: 4, weeks: [{ start: week, skills: { listen: 6, speak: 0, read: 0, write: 0 }, listening: null }] }
  act(() => { root.render(<SeasonQuest growth={busy} childId="kid-1" now={last} />) })
  const card = [...host.querySelectorAll('.play-st-event')].find(item => item.getAttribute('data-event') === 'holiday')!
  expect(card.textContent).toContain('Festival week · Step 4 opens the chant')
  expect(card.querySelector('.play-st-chant[data-locked]')?.textContent).toContain('Take step 4 to open it')
  const take = byLabel('Take step 4: Starlight stamp + chant')
  expect(take).toBeTruthy()
  act(() => { take!.click() })
  expect(JSON.parse(localStorage.getItem('everyen-play-events:kid-1') ?? '[]')).toContain(trackKey('holiday', 2026, 3, 4))
  expect(host.textContent).toContain('The season chant is open')
  const chant = card.querySelector('.play-st-chant:not([data-locked])')!
  expect(chant.textContent).toContain('Star, star, star!')
  const sing = byLabel('Chant to the beat: star, tree, box')
  act(() => { sing!.click() })
  expect(chant.querySelector('.play-st-chant-words [data-lit] b')?.textContent).toBe('star')
  expect(chant.textContent).toContain('Say:')
  // 다른 시즌(겨울)은 아직 마지막 주가 아니다
  const winterCard = [...host.querySelectorAll('.play-st-event')].find(item => item.getAttribute('data-event') === 'winter')!
  expect(winterCard.querySelector('.play-st-chant[data-locked]')?.textContent).toContain('Opens in festival week')
})

it('계절 입자는 카드·머리 띠·하늘 층 밖으로 그려지지 않는다(잘라 내기)', () => {
  const css = readFileSync(join(__dirname, '../play-season-track.css'), 'utf8')
  const rule = (selector: string) => css.split('\n').filter(line => line.startsWith(`${selector} {`)).join(' ')
  expect(rule('.play-st-sky')).toMatch(/overflow: clip/)
  expect(rule('.play-st-sky')).toMatch(/contain: strict/)
  expect(rule('.play-st-event')).toMatch(/clip-path: inset\(0 round 22px\)/)
  expect(rule('.play-st-head')).toMatch(/contain: paint/)
})

// ── 공연 등급 · 다시 떠올리기 · 시즌 회고 ──────────────────────────

const LAST = new Date('2026-12-29T10:00:00') // 별빛 축제 3주째(마지막 주) · 겨울 5주째
const eventCard = (id: string) => [...host.querySelectorAll('.play-st-event')].find(item => item.getAttribute('data-event') === id)!
const learned = (count: number) => ['star', 'moon', 'cold', 'hat', 'tree', 'milk', 'bed', 'shoe', 'cake', 'box'].slice(0, count)

it('공연 무대: 시즌 시작 스냅샷 대비 새로 기억한 낱말로만 등급이 열리고, 받으면 공연 기록·시즌 도장에 남는다', () => {
  localStorage.setItem('everyen-play-event-weeks:kid-1', JSON.stringify({ 'start:winter:2026': { learned: 2, plays: 3, week: 1, avg: 0 } }))
  act(() => { root.render(<SeasonQuest growth={{ ...growth, learnedWords: learned(6) }} childId="kid-1" now={NOW} />) })
  const stage = host.querySelector('.play-st-stage')!
  expect(stage.textContent).toContain('New words 4')
  expect(stage.textContent).toContain('New words you remember take you up')
  expect(stage.textContent).not.toMatch(/\d+ more/) // 다음 등급까지 남은 수는 보이지 않는다(검수 07)
  expect(host.textContent).toContain('Stamps to spend 0')
  act(() => { byLabel('Take First Stage: Snowflake stamp')!.click() })
  expect(JSON.parse(localStorage.getItem('everyen-play-season-stage:kid-1') ?? '[]')).toEqual(['stage:winter:2026:1'])
  expect(host.textContent).toContain('First Stage! You got a Snowflake stamp')
  // 공연 도장도 그 등급 칸에서 도장 보관함으로 날아간다
  expect(host.querySelector('.play-st-fly')?.getAttribute('data-to')).toBe('stamp')
  expect(host.querySelector('.play-st-badge[data-tone="stage"]')?.textContent).toContain('First Stage')
  expect(host.textContent).toContain('Stamps to spend 1')
  // 금화 기록(track 키)은 만들지 않고, 스냅샷은 그대로 남는다
  expect(JSON.parse(localStorage.getItem('everyen-play-events:kid-1') ?? '[]')).toEqual([])
  expect(JSON.parse(localStorage.getItem('everyen-play-event-weeks:kid-1') ?? '{}')['start:winter:2026']).toEqual({ learned: 2, plays: 3, week: 1, avg: 0 })
})

it('공연 무대: 두 기기 스냅샷이 합쳐진 목록(합집합)이면 지금 낱말 중 목록에 없는 낱말만 센다', () => {
  // 합쳐진 목록에는 이 기기가 스냅샷을 만든 뒤 다른 패드가 먼저 본 낱말(cold)도 있다 → 새 낱말은 hat·tree·milk 셋
  localStorage.setItem('everyen-play-event-weeks:kid-1', JSON.stringify({ 'start:winter:2026': { learned: 3, plays: 3, week: 1, avg: 0, words: ['star', 'moon', 'cold'] } }))
  act(() => { root.render(<SeasonQuest growth={{ ...growth, learnedWords: learned(6) }} childId="kid-1" now={NOW} />) })
  expect(host.querySelector('.play-st-stage')?.textContent).toContain('New words 3')
  expect(byLabel('Take First Stage: Snowflake stamp')).toBeTruthy()
})

it('공연 무대: 처음 보면 지금 기록으로 스냅샷을 남겨 0부터 센다 · 낱말 기록이 없으면 스냅샷 없이 잠근다', () => {
  act(() => { root.render(<SeasonQuest growth={{ ...growth, learnedWords: learned(5) }} childId="kid-1" now={NOW} />) })
  // 스냅샷은 그때 이미 기억하던 낱말 목록(정렬)까지 남긴다 — 두 패드의 스냅샷이 동기화로 합쳐져도 같은 수를 본다
  expect(JSON.parse(localStorage.getItem('everyen-play-event-weeks:kid-1') ?? '{}')['start:winter:2026']).toMatchObject({ learned: 5, plays: 2, week: 7, words: ['cold', 'hat', 'moon', 'star', 'tree'] })
  expect(host.querySelector('.play-st-stage')?.textContent).toContain('New words 0')
  expect(buttons().some(button => /^Take .+ Stage:/.test(button.getAttribute('aria-label') ?? ''))).toBe(false)
  act(() => root.unmount())
  localStorage.clear()
  root = createRoot(host)
  act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
  expect(host.querySelector('.play-st-stage')?.textContent).toContain('Learn new words to open the stage')
  expect(Object.keys(JSON.parse(localStorage.getItem('everyen-play-event-weeks:kid-1') ?? '{}')).some(key => key.startsWith('start:'))).toBe(false)
})

it('시즌 낱말 미션: 낱말마다 처음 고른 답만 다시 떠올리기로 보내고(shown = 보기 수), 기록되면 「기록됨」을 보인다', async () => {
  const submit = vi.fn(async () => ({ correct: true }))
  act(() => { root.render(<PlayRecallProvider childId="c" submit={submit}><SeasonQuest growth={growth} childId="kid-1" now={NOW} /></PlayRecallProvider>) })
  expect(host.textContent).toContain('Your first pick is saved')
  act(() => { buttons().find(button => button.textContent?.includes('Listen and start'))!.click() })
  await act(async () => { pic('shoe').click() })
  await act(async () => { pic('moon').click() })
  expect(submit.mock.calls).toEqual([['c', 'moon', 'shoe', expect.arrayContaining(['moon', 'shoe'])]])
  await act(async () => { pic('shoe').click() })
  await act(async () => { pic('sleep').click() })
  expect(submit.mock.calls).toEqual([['c', 'moon', 'shoe', expect.arrayContaining(['moon', 'shoe'])], ['c', 'shoe', 'shoe', expect.arrayContaining(['shoe', 'shoe'])], ['c', 'sleep', 'sleep', expect.arrayContaining(['sleep', 'sleep'])]])
  expect(host.querySelectorAll('.play-st-words-done .play-st-recorded')).toHaveLength(3)
  // 「한 번 더」의 답은 다시 보내지 않는다
  act(() => { buttons().find(button => button.textContent?.includes('Once more'))!.click() })
  await act(async () => { pic('moon').click() })
  expect(submit).toHaveBeenCalledTimes(3)
})

it('시즌 낱말 미션: 기록이 거절되면 「기록」 문구를 보이지 않는다', async () => {
  const submit = vi.fn(async (): Promise<{ correct: boolean }> => { throw new Error('rejected') })
  act(() => { root.render(<PlayRecallProvider childId="c" submit={submit}><SeasonQuest growth={growth} childId="kid-1" now={NOW} /></PlayRecallProvider>) })
  act(() => { buttons().find(button => button.textContent?.includes('Listen and start'))!.click() })
  await act(async () => { pic('moon').click() })
  await act(async () => { pic('shoe').click() })
  await act(async () => { pic('sleep').click() })
  expect(submit).toHaveBeenCalledTimes(3)
  expect(host.querySelector('.play-st-recorded')).toBeNull()
})

it('축제 챈트 뒤 「방금 노래한 낱말 고르기」 1회: 첫 답만 다시 떠올리기로 보내고 맞히면 낱말을 밝힌다', async () => {
  localStorage.setItem('everyen-play-events:kid-1', JSON.stringify([trackKey('holiday', 2026, 3, 4)]))
  const submit = vi.fn(async () => ({ correct: false }))
  act(() => { root.render(<PlayRecallProvider childId="c" submit={submit}><SeasonQuest growth={growth} childId="kid-1" now={LAST} /></PlayRecallProvider>) })
  const chant = eventCard('holiday').querySelector('.play-st-chant:not([data-locked])')!
  const ask = () => [...chant.querySelectorAll('button')].find(button => button.textContent?.includes('Pick the word'))
  const stop = () => [...chant.querySelectorAll('button')].find(button => button.textContent === 'Stop')!
  expect(ask()).toBeUndefined()
  act(() => { byLabel('Chant to the beat: star, tree, box')!.click() })
  act(() => { stop().click() })
  act(() => { ask()!.click() })
  const quiz = chant.querySelector('.play-st-chant-quiz')!
  expect(quiz.textContent).toContain('Listen and pick the picture')
  const choice = (word: string) => pic(word, quiz)
  await act(async () => { choice('box').click() })
  expect(quiz.textContent).toContain('Listen again')
  await act(async () => { choice('tree').click() })
  expect(quiz.textContent).toContain('Right! tree')
  expect(submit.mock.calls).toEqual([['c', 'tree', 'box', expect.arrayContaining(['tree', 'box'])]])
  expect(quiz.textContent).toContain('Saved to my words')
  // 한 묶음에 한 번 — 다시 노래해도 고르기 버튼은 다시 나오지 않는다
  act(() => { byLabel('Chant to the beat: star, tree, box')!.click() })
  act(() => { stop().click() })
  expect(ask()).toBeUndefined()
})

it('축제 챈트: 박자 맞춰 듣기가 끝나면 고르기가 바로 열린다(입구가 없으면 기록 문구 없음)', () => {
  vi.useFakeTimers()
  try {
    localStorage.setItem('everyen-play-events:kid-1', JSON.stringify([trackKey('holiday', 2026, 3, 4)]))
    act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={LAST} />) })
    act(() => { byLabel('Chant to the beat: star, tree, box')!.click() })
    act(() => { vi.advanceTimersByTime(950 * 12 + 50) })
    const quiz = eventCard('holiday').querySelector('.play-st-chant-quiz')
    expect(quiz?.textContent).toContain('Listen and pick the picture')
    expect(quiz?.querySelector('.play-st-recorded')).toBeNull()
  } finally { vi.useRealTimers() }
})

it('시즌 회고(축제 주간): 이번 시즌 새로 기억한 낱말 수를 실제 수로 · 0이면 수 대신 부드러운 말', () => {
  localStorage.setItem('everyen-play-event-weeks:kid-1', JSON.stringify({ 'start:holiday:2026': { learned: 2, plays: 3, week: 1, avg: 0 } }))
  localStorage.setItem('everyen-play-season-stickers:kid-1', JSON.stringify(['sticker:holiday:2026:w2:1:0']))
  act(() => { root.render(<SeasonQuest growth={{ ...growth, learnedWords: learned(5) }} childId="kid-1" now={LAST} />) })
  const recap = eventCard('holiday').querySelector('.play-st-recap')!
  expect(recap.textContent).toContain('Winter Star Festival: look back')
  expect(recap.querySelector('.play-st-recap-words')?.textContent).toContain('New words this season 3')
  expect(recap.textContent).toContain('Stickers 1')
  act(() => { byLabel('Play star')!.click() })
  expect(spoken).toContain('star')
  // 겨울(5주째)은 아직 마지막 주가 아니다
  expect(eventCard('winter').querySelector('.play-st-recap')).toBeNull()
  // 새로 기억한 낱말이 없으면 0이라고 말하지 않는다
  act(() => root.unmount())
  localStorage.clear()
  root = createRoot(host)
  act(() => { root.render(<SeasonQuest growth={{ ...growth, learnedWords: learned(5) }} childId="kid-1" now={LAST} />) })
  const soft = eventCard('holiday').querySelector('.play-st-recap-words')!
  expect(soft.textContent).toContain('More new words next season!')
  expect(soft.textContent).not.toMatch(/\d/)
  expect(eventCard('holiday').querySelector('.play-st-recap')?.textContent).toContain('More stickers next season!')
})

// ── 받는 순간 손맛(V9): 받은 보상이 보관함으로 날아가고, 닿는 순간 숫자가 오른다 ─────────────

const vault = (id: string, eventId = 'winter') => eventCard(eventId).querySelector(`.play-st-head [data-vault="${id}"]`)!
/** 보관함 칸의 숫자(「+N」 떠오름은 빼고 첫 숫자) */
const numberIn = (node: Element) => Number([...node.childNodes].filter(child => !(child instanceof HTMLElement && child.classList.contains('play-st-plus'))).map(child => child.textContent).join('').match(/\d+/)?.[0])

it('V9: 받기 → 보상 그림이 그 칸에서 튀어나와 도장 보관함으로 날아가고, 닿는 순간 숫자가 오른다(기록은 누른 순간 저장)', () => {
  vi.useFakeTimers()
  try {
    seedLastWeek()
    act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
    // 머리 띠의 보관함 네 칸: 지갑 · 옷장 · 도장 · 스티커 앨범
    expect(['wallet', 'wardrobe', 'stamp', 'album'].map(id => Boolean(vault(id)))).toEqual([true, true, true, true])
    act(() => { byLabel('Week 6, 5 waiting')!.click() })
    act(() => { byLabel('Take step 5: Snowflake big stamp')!.click() })
    expect(JSON.parse(localStorage.getItem('everyen-play-events:kid-1') ?? '[]')).toContain('track:winter:2026:w6:5')
    const fly = eventCard('winter').querySelector('.play-st-fly')!
    // 카드 바로 아래에 그려 카드 기준 자리로 난다
    expect(fly.parentElement).toBe(eventCard('winter'))
    expect(fly.getAttribute('data-to')).toBe('stamp')
    expect(fly.getAttribute('data-motion')).toBe('fly')
    expect(fly.getAttribute('aria-hidden')).toBe('true')
    // 날아가는 그림 = 받은 보상 그림(큰 도장) · 출발점은 받은 칸(data-reward-key)에서 잰다
    expect(fly.querySelector('.play-st-stamp[data-big]')).toBeTruthy()
    expect(host.querySelector('[data-reward-key="track:winter:2026:w6:5"]')).toBeTruthy()
    expect((fly as HTMLElement).style.getPropertyValue('--fly-dx')).toMatch(/px$/)
    // 날아가는 동안: 도장 칸은 받기 전 숫자 + 날아오는 중 표시
    expect(vault('stamp').hasAttribute('data-incoming')).toBe(true)
    expect(vault('stamp').textContent).toContain('Snowflake stamps 0')
    expect(vault('stamp').hasAttribute('data-bump')).toBe(false)
    // 닿는다(애니메이션 끝 신호가 없어도 시간이 지나면 닿는다)
    act(() => { vi.advanceTimersByTime(1100) })
    expect(eventCard('winter').querySelector('.play-st-fly')).toBeNull()
    expect(vault('stamp').hasAttribute('data-incoming')).toBe(false)
    expect(vault('stamp').hasAttribute('data-bump')).toBe(true)
    expect(vault('stamp').textContent).toContain('Snowflake stamps 3')
    expect(vault('stamp').querySelector('.play-st-plus')?.textContent).toBe('+3')
    // 톡 튀기·「+N」은 잠깐만
    act(() => { vi.advanceTimersByTime(1100) })
    expect(vault('stamp').hasAttribute('data-bump')).toBe(false)
    expect(vault('stamp').querySelector('.play-st-plus')).toBeNull()
    expect(vault('stamp').textContent).toContain('Snowflake stamps 3')
  } finally { vi.useRealTimers() }
})

it('V9: 금화 단은 지갑으로, 꾸미기 단은 옷장으로 날아가 닿으면 수가 오른다 · 잇달아 받으면 앞의 것은 바로 닿는다', () => {
  vi.useFakeTimers()
  try {
    const first = new Date('2026-12-02T10:00:00') // 겨울 1주째
    const start = mondayOf(calendarDay(first))
    const busy: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: s(6) }, daysThisWeek: 4, weeks: [{ start, skills: { listen: 6, speak: 0, read: 0, write: 0 }, listening: null }] }
    act(() => { root.render(<SeasonQuest growth={busy} childId="kid-1" now={first} />) })
    const coinsBefore = numberIn(vault('wallet'))
    const wardrobeBefore = numberIn(vault('wardrobe'))
    act(() => { byLabel('Take step 1: 5 coins')!.click() })
    expect(eventCard('winter').querySelector('.play-st-fly')?.getAttribute('data-to')).toBe('wallet')
    expect(eventCard('winter').querySelector('.play-st-fly .play-coin')).toBeTruthy()
    expect(numberIn(vault('wallet'))).toBe(coinsBefore)
    act(() => { vi.advanceTimersByTime(1100) })
    expect(numberIn(vault('wallet'))).toBe(coinsBefore + 5)
    expect(vault('wallet').querySelector('.play-st-plus')?.textContent).toBe('+5')
    // 꾸미기 단 → 옷장. 날아가는 중에 다른 단을 받으면 앞의 비행은 바로 닿고 새 비행이 뜬다
    const decor = buttons().find(button => /^Take step 5: .+$/.test(button.getAttribute('aria-label') ?? ''))!
    act(() => { decor.click() })
    expect(eventCard('winter').querySelector('.play-st-fly')?.getAttribute('data-to')).toBe('wardrobe')
    expect(numberIn(vault('wardrobe'))).toBe(wardrobeBefore)
    act(() => { byLabel('Take step 2: Snowflake stamp')!.click() })
    expect(numberIn(vault('wardrobe'))).toBe(wardrobeBefore + 1)
    expect(eventCard('winter').querySelectorAll('.play-st-fly')).toHaveLength(1)
    expect(eventCard('winter').querySelector('.play-st-fly')?.getAttribute('data-to')).toBe('stamp')
  } finally { vi.useRealTimers() }
})

it('V9: 움직임 줄이기에서는 날지 않고 보관함 자리에서 페이드만(CSS 도 이동·확대 없이 페이드)', () => {
  const original = window.matchMedia
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: (query: string) => ({ matches: query.includes('prefers-reduced-motion'), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }) })
  try {
    seedLastWeek()
    act(() => { root.render(<SeasonQuest growth={growth} childId="kid-1" now={NOW} />) })
    act(() => { byLabel('Take step 1: pine tree sticker')!.click() })
    const fly = eventCard('winter').querySelector('.play-st-fly')!
    expect(fly.getAttribute('data-motion')).toBe('fade')
    expect((fly as HTMLElement).style.getPropertyValue('--fly-dx')).toBe('0px')
    expect((fly as HTMLElement).style.getPropertyValue('--fly-dy')).toBe('0px')
    act(() => { fly.dispatchEvent(new Event('animationend', { bubbles: true })) })
    expect(vault('album').textContent).toContain('Stickers 1')
  } finally { Object.defineProperty(window, 'matchMedia', { configurable: true, value: original }) }
  const css = readFileSync(join(__dirname, '../play-season-track.css'), 'utf8')
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
  const flyRule = reduced.split('\n').find(line => line.includes('.play-st-fly'))!
  expect(flyRule).toMatch(/transform: none/)
  expect(flyRule).toMatch(/animation: play-st-fly-fade/)
  const fade = css.match(/@keyframes play-st-fly-fade \{.*\}/)?.[0] ?? ''
  expect(fade).toMatch(/opacity/)
  expect(fade).not.toMatch(/transform/)
  expect(reduced.split('\n').find(line => line.includes('.play-st-badge[data-bump]'))).toMatch(/play-st-fade/)
})

// ── 성장 허브 안: 머리 지갑(HubWallet) 하나만 금화를 보인다 ─────────────

it('허브 안: 카드 보관함에 지갑 칸이 없고, 금화 단은 허브 머리 지갑으로 날아가 그 옆에 「+N」이 뜬다', () => {
  vi.useFakeTimers()
  const hub = document.createElement('p')
  hub.setAttribute('data-hub-wallet', '')
  document.body.appendChild(hub)
  try {
    const first = new Date('2026-12-02T10:00:00') // 겨울 1주째
    const start = mondayOf(calendarDay(first))
    const busy: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: s(6) }, daysThisWeek: 4, weeks: [{ start, skills: { listen: 6, speak: 0, read: 0, write: 0 }, listening: null }] }
    act(() => { root.render(<HubWalletProvider shown><SeasonQuest growth={busy} childId="kid-1" now={first} /></HubWalletProvider>) })
    // 지갑 칸만 빠지고 옷장·도장 칸은 그대로
    expect(eventCard('winter').querySelector('.play-st-head [data-vault="wallet"]')).toBeNull()
    expect(eventCard('winter').querySelector('.play-st-head [data-tone="coin"]')).toBeNull()
    expect(Boolean(vault('wardrobe')) && Boolean(vault('stamp'))).toBe(true)
    act(() => { byLabel('Take step 1: 5 coins')!.click() })
    // 날아가는 그림은 카드 밖(문서 맨 위 층)에서 허브 지갑으로 — 카드 안에는 없다
    expect(eventCard('winter').querySelector('.play-st-fly')).toBeNull()
    const fly = [...document.body.children].find(node => node.classList.contains('play-st-fly'))!
    expect(fly.getAttribute('data-dest')).toBe('hub')
    expect(fly.getAttribute('data-to')).toBe('wallet')
    expect(fly.getAttribute('data-motion')).toBe('fly')
    expect(fly.querySelector('.play-coin')).toBeTruthy()
    act(() => { vi.advanceTimersByTime(1100) })
    expect(document.body.querySelector('.play-st-fly')).toBeNull()
    const plus = [...document.body.children].find(node => node.matches('.play-st-plus[data-dest="hub"]'))!
    expect(plus.textContent).toBe('+5')
    expect(plus.getAttribute('aria-hidden')).toBe('true')
    act(() => { vi.advanceTimersByTime(1100) })
    expect(document.body.querySelector('.play-st-plus')).toBeNull()
    // 금화 아닌 보상은 예전처럼 카드 안 보관함으로
    const decor = buttons().find(button => /^Take step 5: .+$/.test(button.getAttribute('aria-label') ?? ''))!
    act(() => { decor.click() })
    expect(eventCard('winter').querySelector('.play-st-fly')?.getAttribute('data-to')).toBe('wardrobe')
    expect(eventCard('winter').querySelector('.play-st-fly')?.getAttribute('data-dest')).toBe('card')
  } finally { hub.remove(); vi.useRealTimers() }
})

it('허브 안인데 허브 지갑을 찾지 못하면: 금화 그림은 카드 안 받은 칸 자리에서 페이드하고 「+N」은 그 자리에 뜬다', () => {
  vi.useFakeTimers()
  try {
    const first = new Date('2026-12-02T10:00:00')
    const start = mondayOf(calendarDay(first))
    const busy: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: s(6) }, daysThisWeek: 4, weeks: [{ start, skills: { listen: 6, speak: 0, read: 0, write: 0 }, listening: null }] }
    act(() => { root.render(<HubWalletProvider shown><SeasonQuest growth={busy} childId="kid-1" now={first} /></HubWalletProvider>) })
    act(() => { byLabel('Take step 1: 5 coins')!.click() })
    const fly = eventCard('winter').querySelector('.play-st-fly')!
    expect(fly.parentElement).toBe(eventCard('winter'))
    expect(fly.getAttribute('data-dest')).toBe('card')
    expect(fly.getAttribute('data-motion')).toBe('fade')
    expect((fly as HTMLElement).style.getPropertyValue('--fly-dx')).toBe('0px')
    act(() => { vi.advanceTimersByTime(1100) })
    expect(document.body.querySelector('.play-st-plus[data-dest="hub"]')?.textContent).toBe('+5')
  } finally { vi.useRealTimers() }
})

it('허브 밖(감싸지 않음)에서는 카드 보관함에 지갑 칸이 그대로 있다', () => {
  seedLastWeek()
  act(() => { root.render(<HubWalletProvider shown={false}><SeasonQuest growth={growth} childId="kid-1" now={NOW} /></HubWalletProvider>) })
  expect(vault('wallet')).toBeTruthy()
  expect(vault('wallet').textContent).toMatch(/Coins \d+/)
})
