// apps/web/src/components/kids/__tests__/day-path-no-korean.test.tsx
// @vitest-environment happy-dom
// 방법 정렬 3차 §5: 하루의 길(홈 · 코스 활동 · 책 · 하루 마침 · 영어 나무)에서 아이 눈에 보이는 한국어 0, 남은 수·재촉 문구 0.
// 보이는 글 = 글 마디(.kids-sr·.sr-only·[hidden]·script·style 안 제외) + placeholder·title 속성. aria-* 는 화면 읽기라 허용한다.
// 남은 수 문구는 화면 읽기 글(.kids-sr)까지 본다. 발행 꾸러미(섬 1·2)의 코스를 그대로 그린다 — 꾸러미 글(한국어 제목·뜻)은 화면 읽기로만 나가야 한다.
import React, { act } from 'react'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { KidsActivity, KidsCourse, KidsWord } from '../contracts'
import type { PlayGrowth } from '@/lib/play-content/growth'
import type { TodayBookPick } from '@/lib/play-content/book-reads'
import type { GuideBook } from '../guide/guide-types'
import { COURSE_2_TO_5, openedSky, skyIlls, skyShelf } from '@/lib/play-content/__fixtures__/sky-things-open'
import { pickTodayBook, withoutAnswers } from '@/lib/play-content/book-reads'
import type { PictureWalkBook } from '@/lib/play-content/picture-walk'

const mocks = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), retry: vi.fn(), track: vi.fn(), refresh: vi.fn(), push: vi.fn() }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ ...mocks, failed: false, playing: false, activeSrc: null, position: () => 0 }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh, push: mocks.push }), usePathname: () => '/kids' }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))
vi.mock('../PlayHubSync', () => ({ PlayHubSync: () => null }))
// 성장 탭의 놀이 공간(동료·집·정원·장터·탐험·박물관·이벤트)은 이번 범위 밖 — 아트 디렉션 세션에 넘긴다.
vi.mock('../PlayHome', () => ({ PlayHome: () => null }))
vi.mock('../PlayGarden', () => ({ PlayGarden: () => null }))
vi.mock('../PlayMarket', () => ({ PlayMarket: () => null }))
vi.mock('../PlayExpedition', () => ({ PlayExpedition: () => null }))
vi.mock('../PlayMuseum', () => ({ PlayMuseum: () => null }))
vi.mock('../PlaySeasonTrack', async importOriginal => ({ ...await importOriginal<typeof import('../PlaySeasonTrack')>(), SeasonQuest: () => null }))
vi.mock('../PlayCompanions', async importOriginal => ({ ...await importOriginal<typeof import('../PlayCompanions')>(), PetCare: () => null, CoinShop: () => null, CompanionBook: () => null, WeeklyBox: () => null, DayStampBook: () => null }))

import { KidsComplete, KidsCoursePlayer, KidsHome } from '../KidsApp'
import { KidsUnitQuiz } from '../KidsUnitQuiz'
import { PlayGrowthTree, TodayGrowthStrip } from '../PlayGrowthTree'
import { PlayTodayBook } from '../PlayTodayBook'
import { PlayMoreBooks } from '../PlayMoreBooks'
import { GuideHomeShelf, type GuideHomeActions } from '../guide/GuideHomeShelf'
import type { PlayExpansionBindings } from '../PlayExpansionHub'

const HANGUL = /[가-힣ㄱ-ㆎ]/
/** 남은 수·재촉: 「N개 남」「N번 더」「다음 …까지」「more to go」「N more」「N left」 */
const REMAINING = [/\d+\s*(개|번|권|일|칸|쪽)?\s*(남았|남은|더\b|더 )/, /다음[^.!?]{0,20}까지/, /more to go/i, /\b\d+\s+more\b/i, /\b\d+\s+(left|to go)\b/i, /\bonly \d+/i]
const HIDDEN = '.kids-sr, .sr-only, [hidden], script, style, template'

function textNodes(root: Node): Text[] {
  // happy-dom 의 TreeWalker 는 글 마디를 돌려주지 않는다 — 직접 내려간다.
  const out: Text[] = []
  const visit = (node: Node) => { if (node.nodeType === 3) out.push(node as Text); node.childNodes.forEach(visit) }
  visit(root)
  return out
}
/** 아이 눈에 보이는 한국어 조각(경로 표시 포함) */
function visibleKorean(root: Element): string[] {
  const found: string[] = []
  for (const node of textNodes(root)) {
    const parent = node.parentElement
    if (!parent || parent.closest(HIDDEN) || !HANGUL.test(node.data)) continue
    found.push(`${parent.tagName.toLowerCase()}.${parent.className || '-'}: ${node.data.trim()}`)
  }
  for (const el of root.querySelectorAll('[placeholder], [title]')) for (const name of ['placeholder', 'title']) {
    const value = el.getAttribute(name)
    if (value && HANGUL.test(value) && !el.closest(HIDDEN)) found.push(`${el.tagName.toLowerCase()}[${name}]: ${value}`)
  }
  return found
}
/** 남은 수 문구(보이는 글 + 화면 읽기 글) */
function remainingWords(root: Element): string[] {
  const text = textNodes(root).filter(node => !node.parentElement?.closest('script, style, template')).map(node => node.data)
  const attrs = [...root.querySelectorAll('[placeholder], [title]')].flatMap(el => [el.getAttribute('placeholder'), el.getAttribute('title')]).filter((v): v is string => !!v)
  return [...text, ...attrs].filter(line => REMAINING.some(rule => rule.test(line)))
}
function expectChildText(label: string) {
  expect({ screen: label, korean: visibleKorean(host) }).toEqual({ screen: label, korean: [] })
  expect({ screen: label, remaining: remainingWords(host) }).toEqual({ screen: label, remaining: [] })
}

// ── 발행 꾸러미(섬 1 · 섬 2 글자 섬) ──
type Bundle = { islands: PlayExpansionBindings['islands']; units: NonNullable<PlayExpansionBindings['units']>; courses: KidsCourse[]; quizzes: { id: string; unitId: string; revision: string; questions: { id: string; promptAudio: string; choices: KidsWord[] }[] }[] }
const repo = path.resolve(__dirname, '../../../../../..')
const readBundle = (file: string) => JSON.parse(readFileSync(path.join(repo, file), 'utf8')) as Bundle
const islandOne = readBundle('scripts/kids/expansion/island-one.bundle.json')
const letterIsland = readBundle('scripts/kids/letter-island/letter-island-release.bundle.json')
/** 활동 종류마다 처음 나오는 코스·위치 하나 */
const kindSamples = (() => {
  const seen = new Map<string, { course: KidsCourse; index: number }>()
  for (const course of [...islandOne.courses, ...letterIsland.courses]) course.activities.forEach((activity: KidsActivity, index) => { if (!seen.has(activity.kind)) seen.set(activity.kind, { course, index }) })
  return [...seen.entries()]
})()
const firstCourse = islandOne.courses[0]
const words = firstCourse.activities.flatMap(activity => 'target' in activity && activity.target && typeof activity.target === 'object' && 'word' in activity.target ? [activity.target as KidsWord] : []).slice(0, 3)

const growth = (over: Partial<PlayGrowth> = {}): PlayGrowth => ({
  skills: { listen: { total: 20, today: 3, week: 8 }, speak: { total: 5, today: 1, week: 2 }, read: { total: 12, today: 1, week: 4 }, write: { total: 2, today: 0, week: 1 } },
  words: { known: 18, learned: 20, fading: 2, met: 40, next: 30, previous: 10 }, listening: { week: 70, lastWeek: 55 }, reading: { week: 60, lastWeek: 50 }, daysThisWeek: 3, playDays: 9,
  weeks: [{ start: 0, skills: { listen: 3, speak: 1, read: 2, write: 0 }, listening: 50 }, { start: 1, skills: { listen: 5, speak: 2, read: 2, write: 1 }, listening: 60 }, { start: 2, skills: { listen: 6, speak: 2, read: 4, write: 1 }, listening: 55 }, { start: 3, skills: { listen: 8, speak: 2, read: 4, write: 1 }, listening: 70 }],
  readingShelf: { books: [{ id: 'b1', title: 'Big Sun', cover: null }], milestones: [100] },
  ...over,
})
const stairs = {
  listen: { stair: 2 as const, ready: false, measured: true, independentCount: 12, nextNeed: { count: 4, rate: 80 } },
  speak: { stair: 1 as const, ready: true, measured: false, independentCount: 0, nextNeed: null },
  read: { stair: 2 as const, ready: false, measured: false, independentCount: 0, nextNeed: { count: 10, rate: null } },
  write: { stair: 3 as const, ready: false, measured: true, independentCount: 3, nextNeed: { count: 0, rate: 60 } },
}

const expansion = (): PlayExpansionBindings => {
  const state = { available: true, favorites: [], praise: [], assessments: [{ id: 'a', kind: 'placement' as const, levelId: 'sound-level-1', at: '2026-12-01T00:00:00.000Z' }], adjustments: [] } as unknown as PlayExpansionBindings['state']
  return { childId: 'kid', state, islands: islandOne.islands, units: islandOne.units, words, currentUnitId: firstCourse.unitId!, completedUnitIds: [], onFavorite: vi.fn().mockResolvedValue(state), onPraise: vi.fn().mockResolvedValue(state), onOpenPraise: vi.fn().mockResolvedValue(state), onLoadAssessment: vi.fn(), onSubmitAssessment: vi.fn().mockResolvedValue(state), onLevel: vi.fn().mockResolvedValue(state) } as unknown as PlayExpansionBindings
}

const page = (n: number) => ({ image: `/kids/media/test/p${n}.webp`, imageAlt: `그림 ${n}`, text: `The sun is big ${n}.`, audio: `/kids/media/test/p${n}.mp3` })
const todayBook = (level: number): TodayBookPick => ({
  book: { id: `book-${level}`, title: 'Big Sun', level, cover: '/kids/media/test/cover.webp', pages: [page(1), page(2)],
    questions: [{ prompt: 'Where is the sun?', promptAudio: '/kids/media/test/q.mp3', answer: '/kids/media/test/a.webp', choices: [{ image: '/kids/media/test/a.webp', imageAlt: '해' }, { image: '/kids/media/test/b.webp', imageAlt: '달' }] }] } as unknown as TodayBookPick['book'],
  coverage: 0.97, mode: level <= 2 ? 'aloud' : 'together', independentEligible: false, levelShortage: false,
})
const guideBook = (island: number) => ({ id: `guide-${island}`, title: 'Tree', pages: [{ image: '/tree.webp', text: 'Tree.' }, { image: '/tree2.webp', text: 'Big tree.' }], guide: { island }, exploration: {} }) as unknown as GuideBook

let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => {
  vi.clearAllMocks(); sessionStorage.clear(); localStorage.clear()
  host = document.createElement('div'); host.className = 'kids-root'; document.body.append(host); root = createRoot(host)
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) { this.open = true })
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) { this.open = false })
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks() })
async function render(node: React.ReactNode) { await act(async () => root.render(node)) }
async function click(el: Element | null | undefined) { if (!el) throw new Error('missing element'); await act(async () => { (el as HTMLElement).click() }) }
async function settle() { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }) }

describe('하루의 길 — 아이 화면에 보이는 한국어·남은 수 문구 없음', () => {
  it('홈: 섬 길(확장 없음)', async () => {
    await render(<KidsHome availability={{ course: firstCourse, reason: 'ready' }} selectedProfileId="kid" profiles={[{ id: 'kid', name: 'Kid', avatar: 'seed' }]} />)
    expectChildText('home-journey')
  })
  it('홈: 학습 보드(확장 허브 · 다시 만나기 · 성장 · 오늘의 책 자리 · 내 책장)', async () => {
    await render(<KidsHome availability={{ course: firstCourse, reason: 'ready' }} curriculum={{ status: 'course', unitId: firstCourse.unitId!, dayInUnit: 1, courseId: firstCourse.id, activityIndex: 0, completedCourseIds: [], quizAttemptNo: 0, promotionLevelId: null } as never}
      selectedProfileId="kid" profiles={[{ id: 'kid', name: 'Kid', avatar: 'seed' }]} expansion={expansion()} growth={growth({ stairs })} recallCorrect={3}
      review={{ due: words.slice(0, 1), pool: words }} onReview={async () => ({ correct: true })} />)
    expectChildText('home-board')
    // 메뉴를 더 펼쳐도 같다
    for (const more of host.querySelectorAll<HTMLButtonElement>('.world-more, .guide-more, .course-switch')) await click(more)
    expectChildText('home-board-more')
  })
  it.each([1, 4])('홈: 내 책장(섬 %i · 우편 · 다음 책)', async island => {
    const book = guideBook(island)
    const actions: GuideHomeActions = {
      books: async () => [book, { ...book, id: 'next-book', title: 'Moon' } as GuideBook], readBooks: async () => [book.id],
      mail: async () => [{ bookId: book.id, readAt: '2026-12-20T00:00:00.000Z', title: 'Tree', en: 'Look at a tree.', pipKo: '나무를 찾아봐요', done: false, reply: null }],
      rereads: async () => [{ id: book.id, title: 'Tree', level: island, cover: '/tree.webp', pages: [page(1)] }],
      check: vi.fn(), save: vi.fn(), explore: vi.fn(), linkDone: vi.fn().mockResolvedValue(undefined),
    } as unknown as GuideHomeActions
    await render(<GuideHomeShelf childId="kid" actions={actions} readVersion={0} today={{ book: todayBook(island).book, start: () => undefined }} />)
    await settle()
    expectChildText(`shelf-${island}`)
    for (const more of host.querySelectorAll<HTMLButtonElement>('.guide-more, .folio-launch')) await click(more)
    await settle()
    expectChildText(`shelf-open-${island}`)
  })

  it.each(kindSamples.map(([kind, sample]) => [kind, sample] as const))('코스 활동: %s (초대 → 시작)', async (_, { course, index }) => {
    await render(<KidsCoursePlayer course={course} initialProgress={index} />)
    expectChildText(`invite-${course.activities[index].kind}`)
    await click(host.querySelector('[data-testid="kids-activity-invitation"] button'))
    await settle()
    expectChildText(`activity-${course.activities[index].kind}`)
  })
  it('코스 활동: 유닛 소리 찾기', async () => {
    await render(<KidsUnitQuiz quiz={islandOne.quizzes[0] as never} onSubmit={async () => undefined} refreshAfterSubmit={false} />)
    expectChildText('unit-quiz')
  })

  it.each([1, 4])('책: 오늘의 책(섬 %i) 표지 → 읽기 → 질문 → 다 읽음 → 한 권 더', async level => {
    const more = vi.fn().mockResolvedValue({ picks: [todayBook(level)], remainingSeconds: 300 })
    await render(<PlayTodayBook childId="kid" pick={todayBook(level)} onMore={more} onRecord={async () => undefined} onCheck={async () => ({ answer: '/kids/media/test/a.webp' })} />)
    expectChildText(`today-cover-${level}`)
    await click(host.querySelector('[data-destination="today-book"]'))
    await settle()
    expectChildText(`today-read-${level}`)
  })
  it('책: 한 권 더 표지 셋', async () => {
    await render(<PlayMoreBooks load={async () => ({ picks: [todayBook(1), { ...todayBook(2), book: { ...todayBook(2).book, id: 'two' } }], remainingSeconds: null })} bookmarkId="two" onPick={() => undefined} />)
    await settle()
    expectChildText('more-books')
  })

  it('하루 마침: 오늘 만난 낱말 · 별 · 오늘 자란 것 · 오늘의 책 입구', async () => {
    await render(<KidsComplete course={firstCourse} metBefore={['sun']} todayBook={<PlayTodayBook childId="kid" pick={todayBook(1)} />} />)
    expectChildText('complete')
    await render(<TodayGrowthStrip kinds={firstCourse.activities.map(activity => activity.kind)} />)
    expectChildText('today-growth')
  })

  it.each([
    ['첫 주(재지 않음)', growth({ stairs: { ...stairs, listen: { ...stairs.listen, measured: false }, write: { ...stairs.write, measured: false } }, playDays: 1 })],
    ['계단 있음', growth({ stairs })],
    ['옛 단계', growth()],
  ])('영어 나무: %s', async (_, value) => {
    await render(<PlayGrowthTree growth={value} childId="kid" levelOrder={1} recallCorrect={4} onNextPlay={() => undefined} />)
    for (const details of host.querySelectorAll('details')) details.open = true
    expectChildText('growth-tree')
  })
})

// ── 13차: 유닛 맞춤 이야기 sky-things 의 책 자리(완료 · 홈 · 책 안) — 시험 안 열린 판(실제 꾸러미 + 낭독 자리) ──
/** 비교·재촉(아이 화면 · 화면 읽기 글까지): 다른 아이·평균·또래·서두르기 */
const COMPARE = [/다른 (아이|친구)|친구들(보다|은)|평균|또래|빨리|서둘러|늦었|\bfaster\b|\bhurry\b|\baverage\b|\bother (kids|children)\b|\bbetter than\b|\bbehind\b/i]
function compareWords(root: Element): string[] {
  const text = textNodes(root).filter(node => !node.parentElement?.closest('script, style, template')).map(node => node.data)
  const labels = [...root.querySelectorAll('[aria-label]')].map(el => el.getAttribute('aria-label') ?? '')
  return [...text, ...labels].filter(line => COMPARE.some(rule => rule.test(line)))
}
function expectBookSlot(label: string) {
  expectChildText(label)
  expect({ screen: label, compare: compareWords(host) }).toEqual({ screen: label, compare: [] })
}
const skyPick = () => withoutAnswers(pickTodayBook(skyShelf(), { learnedWords: COURSE_2_TO_5, readBookIds: [], now: new Date('2026-12-23T03:00:00Z'), island: 1 })!)
const skyMeetPick = () => withoutAnswers(pickTodayBook(skyShelf(openedSky({ premeetBlue: true })), { learnedWords: COURSE_2_TO_5.filter(word => word !== 'blue'), readBookIds: [], now: new Date('2026-12-23T03:00:00Z'), island: 1 })!)
const walkBook: PictureWalkBook = { id: 'walk-1', revision: 1, title: 'Sky', cover: '/kids/media/test/cover.webp', pages: [{ image: '/kids/media/test/p1.webp', imageAlt: 'A sun.', point: 'sun', sound: null }] } as unknown as PictureWalkBook

describe('13차 책 자리 — sky-things(완료 · 홈 · 책 안) 아이 화면 한국어 0 · 재촉·비교 0', () => {
  it('완료 화면: 오늘의 책 입구(sky-things) · 그림 산책 입구', async () => {
    await render(<KidsComplete course={firstCourse} metBefore={['sun']} todayBook={<PlayTodayBook childId="kid" pick={skyPick()} />} />)
    expect(host.querySelector('[data-destination="today-book"]')).not.toBeNull()
    expectBookSlot('complete-sky')
    const { PlayPictureWalk } = await import('../PlayPictureWalk')
    await render(<KidsComplete course={firstCourse} metBefore={['sun']} todayBook={<PlayPictureWalk childId="kid" walks={[walkBook]} />} />)
    expectBookSlot('complete-walk')
  })
  it('홈: 내 책장의 오늘의 책 자리(sky-things)', async () => {
    const actions = { books: async () => [], readBooks: async () => [], mail: async () => [], rereads: async () => [], check: vi.fn(), save: vi.fn(), explore: vi.fn(), linkDone: vi.fn().mockResolvedValue(undefined) } as unknown as GuideHomeActions
    await render(<GuideHomeShelf childId="kid" actions={actions} readVersion={0} today={{ book: skyPick().book, start: () => undefined }} />)
    await settle()
    expectBookSlot('home-sky')
  })
  it('책 안: 미리 만나기(point_only) → 8쪽 → 질문 하나 → 다 읽음', async () => {
    const pick = skyMeetPick()
    await render(<PlayTodayBook childId="kid" pick={pick} onRecord={async () => undefined} onCheck={async () => ({ answer: skyIlls[4].url })} />)
    expectBookSlot('sky-cover')
    await click(host.querySelector('[data-destination="today-book"]'))
    await settle()
    expect(host.querySelector('section[aria-label="책 낱말 미리 만나기"]')).not.toBeNull()
    expectBookSlot('sky-meet')
    await click([...host.querySelectorAll('section[aria-label="책 낱말 미리 만나기"] button')].find(button => button.textContent?.includes('책 읽으러 가기')))
    await settle()
    for (let n = 1; n <= 8; n++) {
      expectBookSlot(`sky-page-${n}`)
      await click(host.querySelector(`button[aria-label="${n < 8 ? '다음 쪽' : '질문으로'}"]`))
      await settle()
    }
    expect(host.querySelector('[aria-label="그림 고르기"]')).not.toBeNull()
    expectBookSlot('sky-ask')
    await click(host.querySelectorAll('[aria-label="그림 고르기"] button')[1])
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 950)) })
    expect(host.querySelector('.kids-today-book')?.getAttribute('data-step')).toBe('done')
    expectBookSlot('sky-done')
  })
})
