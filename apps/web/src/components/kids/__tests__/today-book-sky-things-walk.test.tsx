// apps/web/src/components/kids/__tests__/today-book-sky-things-walk.test.tsx
// @vitest-environment happy-dom
// 13차 읽어 주기 걷기(시험 안): 유닛 맞춤 이야기 sky-things(The Sun, the Moon, and My Egg)의 실제 꾸러미(dev DB 읽기 → __fixtures__/sky-things.bundle.json).
// 이 꾸러미는 아직 개발에 열리지 않았다(낭독 narration_v2 · 쪽 글 page_words · 개발 관문 없음) — 그대로 두면 책이 열리지 않음을 먼저 본다.
// 열린 판은 시험 안에서만 꾸민다: 쪽 글 = 삽화 글(alt), 문장 낭독 자리 = 시험 주소(https://play-audio.test/…). 실제 소리·DB 에는 쓰지 않는다.
// 아이: 섬 1 코스 2~5(sky-things 낱말 10개를 배운 아이 — 어드민 unit-fit-steps 의 n 2~5 와 같은 낱말). 코스 1(낱말 2개)·낱말 5개 아이는 80% 바닥 밑이라 내지 않는다.
// 미리 만나기(point_only)는 실제 꾸러미에 가르치는 낱말이 없어(premeet.words 빈 칸) 건너뛴다. point_only 길은 blue 하나를 모르는 아이 + 시험용 미리 만나기 칸으로 따로 걷는다.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fixture from '@/lib/play-content/__fixtures__/sky-things.bundle.json'
import { COURSE_2_TO_5, openedSky as opened, skyBook as book, skyClip as clipUrl, skyDbRow, skyIlls as ills, skyShelf as shelfOf, SKY_ID as id } from '@/lib/play-content/__fixtures__/sky-things-open'
import { todayBookShelf } from '@/lib/play-content/today-book-shelf'
import { pickTodayBook, withoutAnswers, type TodayBook, type TodayBookPick } from '@/lib/play-content/book-reads'
import { readAloudChoice } from '@/lib/play-content/read-aloud-fit'

const sounds = vi.hoisted(() => ({ book: [] as string[], prompt: [] as string[], fail: new Set<string>() }))
// 책 소리: 재생한 주소를 적고 곧 끝난 것으로 알린다. fail 에 든 주소는 재생 실패(onEnd(false))로 알린다.
vi.mock('../guide/useBookAudio', () => ({
  useBookAudio: () => ({
    play: (src: string, options?: { onEnd?: (ok: boolean) => void }) => { sounds.book.push(src); setTimeout(() => options?.onEnd?.(!sounds.fail.has(src)), 0) },
    stop: () => {}, readerControls: undefined, playing: false, activeSrc: null, position: () => 0,
  }),
}))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play: (src: string) => { sounds.prompt.push(src); return Promise.resolve() }, stop: () => {}, retry: () => {}, failed: false, playing: false, activeSrc: null, position: () => 0 }) }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
vi.mock('../KidsFigure', () => ({ KidsFigure: () => null }))
import { PlayTodayBook } from '../PlayTodayBook'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const CHILD = '5146a57f-f1a9-4806-8ddc-8296e66c376c'
const now = new Date('2026-12-23T03:00:00Z')

let root: Root, host: HTMLDivElement
const wait = (ms: number) => act(async () => { await new Promise(resolve => setTimeout(resolve, ms)) })
const byLabel = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
async function press(button: HTMLButtonElement | null | undefined) {
  if (!button) throw new Error('단추 없음')
  await act(async () => button.click())
  await wait(20)
}
beforeEach(() => {
  sounds.book.length = 0; sounds.prompt.length = 0; sounds.fail.clear()
  localStorage.clear()
  document.cookie = 'everyen-play-book-shown=; path=/; max-age=0'
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

describe('sky-things 실제 꾸러미 — 지금 DB 판(13차)', () => {
  it('낭독·쪽 글이 없는 지금 판은 개발 열림으로 넘겨도 책이 열리지 않는다', () => {
    expect(fixture.bundle.status).toBe('draft')
    expect(Object.keys(fixture.bundle.elements)).not.toContain('narration_v2')
    expect(Object.keys(fixture.bundle.elements)).not.toContain('page_words')
    expect(todayBookShelf([skyDbRow], [book], { devOpen: new Set([id]) })).toEqual([])
    // 개발 열림 목록에 없으면 초안은 물론 열리지 않는다.
    expect(todayBookShelf([opened()], [book])).toEqual([])
  })
})

describe('낭독이 아직 없는 문장 — 책이 열리지 않는다(조용히 넘어가는 쪽 없음)', () => {
  it('한 문장(6쪽)의 낭독만 없어도 책 전체가 오늘의 책 후보에서 빠진다', () => {
    expect(shelfOf(opened())).toHaveLength(1)
    expect(shelfOf(opened({ skipClear: 6 }))).toEqual([])
    expect(shelfOf(opened({ skipClear: 1 }))).toEqual([])
    expect(pickTodayBook(shelfOf(opened({ skipClear: 6 })), { learnedWords: COURSE_2_TO_5, readBookIds: [], now, island: 1 })).toBeNull()
  })
  it('문장 낭독판(narration_v2)이 통째로 없으면 쪽 낭독이 있어도 질문 소리가 없어 열리지 않는다', () => {
    expect(shelfOf(opened({ noV2: true }))).toEqual([])
  })
  it('열린 뒤 재생이 끊기면(기기 재생 실패) 다음 쪽으로 저절로 넘기지 않고 끊긴 문장부터 다시 듣게 한다', async () => {
    const shelf = shelfOf(opened())
    const pick = withoutAnswers(pickTodayBook(shelf, { learnedWords: COURSE_2_TO_5, readBookIds: [], now, island: 1 })!)
    sounds.fail.add(clipUrl(1))
    await act(async () => root.render(<PlayTodayBook pick={pick} childId={CHILD} onRecord={vi.fn(async () => ({ ok: true }))} onCheck={vi.fn(async () => ({ answer: '' }))} now={() => now} />))
    await press(byLabel(`오늘의 책 ${fixture.book.title} 읽기`))
    await wait(60)
    expect(sounds.book).toEqual([clipUrl(1)])
    expect(host.querySelector('[data-folio-page]')?.getAttribute('data-folio-page')).toBe('1 / 8')
    expect(host.textContent).toContain('소리를 재생하지 못했어요')
    sounds.fail.clear()
    await press(byLabel('끊긴 소리부터 다시 듣기'))
    await wait(40)
    expect(sounds.book).toEqual([clipUrl(1), clipUrl(1)])
    expect(host.querySelector('[data-folio-page]')?.getAttribute('data-folio-page')).toBe('1 / 8')
  })
})

describe('고르기 — 섬 1 코스 2~5 아이(낱말 10개)', () => {
  it('뜻 낱말 10토큰을 다 알아 95% 이상, 미리 만나기 없이 읽어 주기로 골라진다', () => {
    const shelf = shelfOf(opened())
    const fit = readAloudChoice(shelf[0].pages, COURSE_2_TO_5, shelf[0].premeet ?? [])
    expect({ total: fit.base.total, known: fit.base.known, premeetNeeded: fit.premeetNeeded }).toEqual({ total: 10, known: 10, premeetNeeded: 0 })
    const pick = pickTodayBook(shelf, { learnedWords: COURSE_2_TO_5, readBookIds: [], now, island: 1 })!
    expect({ id: pick.book.id, mode: pick.mode, meet: pick.meet ?? [] }).toEqual({ id, mode: 'aloud', meet: [] })
    expect(pick.book.questions).toHaveLength(1)
  })
  it('코스 1(sun·moon 2개) · 낱말 5개 아이에게는 내지 않는다(80% 바닥)', () => {
    const shelf = shelfOf(opened())
    expect(pickTodayBook(shelf, { learnedWords: ['sun', 'moon'], readBookIds: [], now, island: 1 })).toBeNull()
    expect(pickTodayBook(shelf, { learnedWords: ['sun', 'moon', 'rain', 'star', 'book'], readBookIds: [], now, island: 1 })).toBeNull()
  })
})

describe('아이 화면 걷기 — 쪽마다 문장 낭독 자리 → 질문 하나 → 기록 한 번', () => {
  it('코스 2~5 아이: 미리 만나기 없이 8쪽, 질문 소리 = 근거 문장 「Here is my red cup.」, 그림 셋', async () => {
    const shelf = shelfOf(opened())
    const serverPick = pickTodayBook(shelf, { learnedWords: COURSE_2_TO_5, readBookIds: [], now, island: 1 })!
    const pick: TodayBookPick = withoutAnswers(serverPick)
    const onRecord = vi.fn(async () => ({ ok: true }))
    const onCheck = vi.fn(async (_book: string, index: number) => ({ answer: serverPick.book.questions[index].answer }))
    await act(async () => root.render(<PlayTodayBook pick={pick} childId={CHILD} onRecord={onRecord} onCheck={onCheck} now={() => now} />))
    await press(byLabel(`오늘의 책 ${fixture.book.title} 읽기`))
    expect(host.querySelector('section[aria-label="책 낱말 미리 만나기"]')).toBeNull()
    for (let page = 1; page <= 8; page++) {
      await wait(60)
      expect(sounds.book.splice(0)).toEqual([clipUrl(page)])
      await press(byLabel(page < 8 ? '다음 쪽' : '질문으로'))
    }
    expect(host.textContent).toContain('1 / 1')
    expect(sounds.prompt).toEqual([clipUrl(5)])
    const choices = host.querySelectorAll<HTMLButtonElement>('[aria-label="그림 고르기"] button')
    expect([...choices].map(choice => choice.querySelector('img')?.getAttribute('src'))).toEqual([ills[3].url, ills[4].url, ills[5].url])
    expect(serverPick.book.questions[0].answer).toBe(ills[4].url)
    expect(onRecord).not.toHaveBeenCalled()
    await press(choices[1])
    expect(onCheck).toHaveBeenCalledWith(id, 0, ills[4].url)
    await wait(950)
    expect(onRecord).toHaveBeenCalledTimes(1)
    const [bookId, mode, responses, reading] = onRecord.mock.calls[0] as unknown as [string, string, { index: number; choice: string }[], { source: string; pageSeconds: number[] }]
    expect({ bookId, mode, responses }).toEqual({ bookId: id, mode: 'aloud', responses: [{ index: 0, choice: ills[4].url }] })
    expect(reading.source).toBe('today')
    expect(reading.pageSeconds).toHaveLength(8)
  })

  it('blue 하나를 모르는 아이 + 시험용 미리 만나기 칸(point_only): 소리 없이 4쪽 그림을 가리킨 뒤 읽는다', async () => {
    const learned = COURSE_2_TO_5.filter(word => word !== 'blue')
    const shelf = shelfOf(opened({ premeetBlue: true }))
    const fit = readAloudChoice(shelf[0].pages, learned, shelf[0].premeet ?? [])
    expect({ base: fit.base.ratio, premeetNeeded: fit.premeetNeeded }).toEqual({ base: 0.9, premeetNeeded: 1 })
    const serverPick = pickTodayBook(shelf, { learnedWords: learned, readBookIds: [], now, island: 1 })!
    expect(serverPick.meet?.map(word => ({ word: word.word, sound: word.sound, picture: word.picture }))).toEqual([{ word: 'blue', sound: null, picture: ills[3].url }])
    const onRecord = vi.fn(async () => ({ ok: true }))
    await act(async () => root.render(<PlayTodayBook pick={withoutAnswers(serverPick)} childId={CHILD} onRecord={onRecord} onCheck={vi.fn(async () => ({ answer: serverPick.book.questions[0].answer }))} now={() => now} />))
    await press(byLabel(`오늘의 책 ${fixture.book.title} 읽기`))
    const meet = host.querySelector('section[aria-label="책 낱말 미리 만나기"]')!
    expect(meet.querySelector('.guide-meet-word')?.textContent).toBe('blue')
    expect(byLabel('낱말 듣기')?.disabled).toBe(true)
    expect(meet.querySelector('img')?.getAttribute('src')).toBe(ills[3].url)
    expect(sounds.book).toEqual([])
    await press([...meet.querySelectorAll('button')].find(button => button.textContent?.includes('책 읽으러 가기')))
    await wait(60)
    expect(sounds.book).toEqual([clipUrl(1)])
  })
})

describe('이틀째 — 같은 꾸러미가 하나뿐이면(코스 2~5) 같은 책, 다른 유닛 책이 되면 다른 책', () => {
  it('첫날 내보인 뒤 이튿날: 되는 책이 sky-things 하나면 그대로, 되는 책이 둘이면 다른 책', () => {
    const shelf = shelfOf(opened())
    const other: TodayBook = { ...shelf[0], id: 'zz-other-unit', title: 'Other' }
    const day2 = new Date(now.getTime() + 86400000)
    const meetings = [{ bookId: id, at: '2026-12-23T12:00:00+09:00', shown: true }]
    expect(pickTodayBook(shelf, { learnedWords: COURSE_2_TO_5, readBookIds: [], now: day2, island: 1, meetings })?.book.id).toBe(id)
    expect(pickTodayBook([...shelf, other], { learnedWords: COURSE_2_TO_5, readBookIds: [], now: day2, island: 1, meetings })?.book.id).toBe('zz-other-unit')
  })
})
