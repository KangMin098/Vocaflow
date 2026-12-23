// apps/web/src/components/kids/__tests__/today-book-read-aloud-walk.test.tsx
// @vitest-environment happy-dom
// 10차 읽어 주기 걷기(시험 안): 실제 Opposite Play 꾸러미(개발 발행, 계약 판 11~13 읽어 주기 층)를 진열 → 고르기 → 아이 화면까지 걷는다.
// 배운 낱말은 이 시험 안에서만 채운다(섬 1 코스를 feelings-day-5 까지 끝낸 셈) — DB 에 쓰지 않는다.
// 확인: 적합도 80% 이상으로 골라짐 · 미리 만나기(go — point_only 라 소리 없이 그림만) · 쪽마다 문장별 또렷한 낭독 · 질문 하나 · 기록 한 번.
import React, { act } from 'react'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fixture from '@/lib/play-content/__fixtures__/opposite-play.bundle.json'
import { todayBookShelf, type ShelfBook, type ShelfBundleRow } from '@/lib/play-content/today-book-shelf'
import { pickTodayBook, withoutAnswers, type TodayBookPick } from '@/lib/play-content/book-reads'
import { readAloudChoice } from '@/lib/play-content/read-aloud-fit'
import { activityWords, type KidsCourse } from '../contracts'
import { BOOK_SHOWN_COOKIE, bookShownMeetings } from '@/lib/play-device/book-shown'

const sounds = vi.hoisted(() => ({ book: [] as string[], prompt: [] as string[] }))
// 책 소리: 재생한 주소를 적고 곧 끝난 것으로 알린다(실제 기기 재생·해시 대조는 useBookAudio 시험이 맡는다).
vi.mock('../guide/useBookAudio', () => ({
  useBookAudio: () => ({
    play: (src: string, options?: { onEnd?: (ok: boolean) => void }) => { sounds.book.push(src); setTimeout(() => options?.onEnd?.(true), 0) },
    stop: () => {}, readerControls: undefined, playing: false, activeSrc: null, position: () => 0,
  }),
}))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play: (src: string) => { sounds.prompt.push(src); return Promise.resolve() }, stop: () => {}, retry: () => {}, failed: false, playing: false, activeSrc: null, position: () => 0 }) }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
vi.mock('../KidsFigure', () => ({ KidsFigure: () => null }))
import { PlayTodayBook } from '../PlayTodayBook'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const repo = path.resolve(__dirname, '../../../../../..')
const courses = (JSON.parse(readFileSync(path.join(repo, 'scripts/kids/expansion/island-one.bundle.json'), 'utf8')) as { courses: KidsCourse[] }).courses
const upto = courses.slice(0, courses.findIndex(course => course.id === 'feelings-day-5') + 1)
const learned = [...new Set(upto.flatMap(course => course.activities.flatMap(activityWords)).map(word => word.word.toLowerCase()))]
const id = fixture.bundle.book_id
const book = fixture.book as unknown as ShelfBook
const shelf = todayBookShelf([fixture.bundle as unknown as ShelfBundleRow], [{ ...book, illustrations: Array.isArray(book.illustrations) ? book.illustrations : [] }], { devOpen: new Set([id]) })
const now = new Date('2026-12-23T03:00:00Z')
const sentences = (fixture.bundle.elements as unknown as { narration_v2: { sentences: { page: number; text: string; clear: { url: string } }[] } }).narration_v2.sentences

let root: Root, host: HTMLDivElement
const wait = (ms: number) => act(async () => { await new Promise(resolve => setTimeout(resolve, ms)) })
const byLabel = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
async function press(button: HTMLButtonElement | null | undefined) {
  if (!button) throw new Error('단추 없음')
  await act(async () => button.click())
  await wait(20)
}
beforeEach(() => {
  sounds.book.length = 0; sounds.prompt.length = 0
  localStorage.clear()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

describe('읽어 주기 걷기 — Opposite Play(10차, 배운 낱말은 시험 안에서만)', () => {
  it('진열·고르기: 80% 이상으로 골라지고 미리 만나기 낱말 하나(go)를 붙인다', () => {
    expect(shelf.map(item => item.title)).toEqual(['Opposite Play'])
    const fit = readAloudChoice(shelf[0].pages, learned, shelf[0].premeet ?? [])
    expect(fit.base.ratio).toBeGreaterThanOrEqual(0.8)
    expect(fit.premeetNeeded).toBe(1)
    const pick = pickTodayBook(shelf, { learnedWords: learned, readBookIds: [], now, island: 1 })!
    expect(pick.book.id).toBe(id)
    expect(pick.mode).toBe('aloud')
    expect(pick.aloudFit).toBe(1)
    expect(pick.meet?.map(word => ({ word: word.word, sound: word.sound, picture: word.picture }))).toEqual([{ word: 'go', sound: null, picture: shelf[0].pages[0].image }])
    expect(pick.book.questions).toHaveLength(1)
    // 배운 낱말이 섬 1 초반(가의 지금)뿐이면 고르지 않는다 — 80% 바닥.
    expect(pickTodayBook(shelf, { learnedWords: ['sun', 'moon', 'rain', 'star', 'book', 'cup', 'hat', 'egg', 'red', 'blue'], readBookIds: [], now, island: 1 })).toBeNull()
  })

  it('아이 화면: 미리 만나기 → 쪽마다 문장별 또렷한 낭독 → 질문 하나 → 기록 한 번', async () => {
    const serverPick = pickTodayBook(shelf, { learnedWords: learned, readBookIds: [], now, island: 1 })!
    const pick: TodayBookPick = withoutAnswers(serverPick)
    const onRecord = vi.fn(async () => ({ ok: true }))
    const onCheck = vi.fn(async (_book: string, index: number) => ({ answer: serverPick.book.questions[index].answer }))
    await act(async () => root.render(<PlayTodayBook pick={pick} childId="5146a57f-f1a9-4806-8ddc-8296e66c376c" onRecord={onRecord} onCheck={onCheck} now={() => now} />))
    // 12차: 책 자리에 내보인 날을 기기에 적는다(읽기 전에도) — 다음 날 차례에서 이 책은 「만난 책」.
    expect(bookShownMeetings(document.cookie.split('; ').find(item => item.startsWith(`${BOOK_SHOWN_COOKIE}=`))?.slice(BOOK_SHOWN_COOKIE.length + 1), '5146a57f-f1a9-4806-8ddc-8296e66c376c', [id])).toEqual([{ bookId: id, at: '2026-12-23T12:00:00+09:00', shown: true }])
    await press(byLabel('오늘의 책 Opposite Play 읽기'))

    // 미리 만나기: go 하나, 소리 없이(point_only) 첫 쪽 그림을 가리킨다.
    const meet = host.querySelector('section[aria-label="책 낱말 미리 만나기"]')!
    expect(meet).not.toBeNull()
    expect(meet.querySelector('.guide-meet-word')?.textContent).toBe('go')
    expect(byLabel('낱말 듣기')?.disabled).toBe(true)
    expect(meet.querySelector('img')?.getAttribute('src')).toBe(shelf[0].pages[0].image)
    expect(sounds.book).toEqual([])
    await press([...meet.querySelectorAll('button')].find(button => button.textContent?.includes('책 읽으러 가기')))

    // 쪽마다 저절로 나오는 낭독 = 그 쪽 문장들의 또렷한 클립, 문장 차례대로.
    for (let page = 1; page <= 7; page++) {
      await wait(60)
      const expected = sentences.filter(sentence => sentence.page === page).map(sentence => sentence.clear.url)
      expect(sounds.book.splice(0)).toEqual(expected)
      await press(byLabel(page < 7 ? '다음 쪽' : '질문으로'))
    }

    // 질문 하나: 물음 소리 = 근거 문장 「This cup is hot.」의 또렷한 클립, 그림 둘.
    expect(host.textContent).toContain('1 / 1')
    expect(sounds.prompt).toEqual([pick.book.questions[0].promptAudio])
    expect(sentences.find(sentence => sentence.text === 'This cup is hot.')?.clear.url).toBe(pick.book.questions[0].promptAudio)
    const choices = host.querySelectorAll<HTMLButtonElement>('[aria-label="그림 고르기"] button')
    expect(choices).toHaveLength(2)
    expect(onRecord).not.toHaveBeenCalled()
    await press(choices[0])
    expect(onCheck).toHaveBeenCalledWith(id, 0, pick.book.questions[0].choices[0].image)
    await wait(950)

    // 기록: 한 번, 읽어 주기 · 첫 응답 하나 · 오늘의 책 · 쪽 시간 일곱(미리 만나기는 세지 않음).
    expect(onRecord).toHaveBeenCalledTimes(1)
    const [bookId, mode, responses, reading] = onRecord.mock.calls[0] as unknown as [string, string, { index: number; choice: string }[], { source: string; pageSeconds: number[] }]
    expect({ bookId, mode, responses }).toEqual({ bookId: id, mode: 'aloud', responses: [{ index: 0, choice: pick.book.questions[0].choices[0].image }] })
    expect(reading.source).toBe('today')
    expect(reading.pageSeconds).toHaveLength(7)
    expect(byLabel('닫기')).not.toBeNull()
  })
})
