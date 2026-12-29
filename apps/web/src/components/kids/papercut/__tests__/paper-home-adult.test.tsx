// apps/web/src/components/kids/papercut/__tests__/paper-home-adult.test.tsx
// @vitest-environment happy-dom
// 17차 #1·#8 — 종이 홈의 「보호자 문」이 눌리고(게임 그림 바탕이 누름을 가로채지 않는다), 보호자 확인을 지나 리포트까지 열린다.
// 17차 #2 — 종이 홈 위 책장 띠의 실패 단추가 실패한 출처를 밝히고, 홈 위 덮개가 열리면 띠가 감춰진다.
import React, { act } from 'react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ROOM_ITEMS, type KidsRewardsState } from '@/app/kids/_data/rewards'
import { KidsHome, type KidsRewardBindings } from '../../KidsApp'
import { PaperHome } from '../PaperHome'
import { GameArtSwitchContext } from '../game-art/context'
import { sceneReady } from '../game-art/scenes'
import type { PaperHomeProps } from '../contracts'
import type { KidsCourse, KidsWord } from '../../contracts'
import { PLAY_ART_KEY } from '@/lib/play-device/art-mode'
import { GuideHomeShelf, type GuideHomeActions } from '../../guide/GuideHomeShelf'

const mocks = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), track: vi.fn() }))
vi.mock('../../useKidsAudio', () => ({ useKidsAudio: () => ({ ...mocks, retry: vi.fn(), failed: false, playing: false, activeSrc: null, position: null }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
// R64 보호자 재확인: 기록은 서버 권한이 있을 때만 열린다 — 이 시험은 문 → 관문 → 리포트 흐름만 보므로 살아 있는 권한으로 둔다
vi.mock('@/lib/play-port/guardian-grant', () => ({ guardianGrantActive: async () => true, openGuardianGrant: async () => ({ ok: true, expiresAt: 0 }), dropGuardianGrant: async () => undefined }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))

const audio = '/kids/media/test/audio.mp3'
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }
const moon: KidsWord = { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio }
const base = { instruction: '소리를 들어요', instructionAudio: audio }
const course: KidsCourse = {
  id: 'test-only', revision: '1', title: 'Test only', welcomeAudio: audio, completeAudio: audio,
  activities: [
    { ...base, id: 'listen', kind: 'listen', target: sun, choices: [sun, moon] },
    { ...base, id: 'repeat', kind: 'repeat', target: sun },
    { ...base, id: 'book', kind: 'book', pages: [{ image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [{ wordIndex: 0, x: 50, y: 50 }] }] },
  ],
}
const NUMBER_WORDS = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']

function rewardState(): KidsRewardsState {
  return {
    available: true, earnedStars: 8, spentStars: 0, balance: 8, purchasedItemIds: [], equipped: {}, items: ROOM_ITEMS,
    timeBudget: { limitMinutes: 30, usedSeconds: 65, remainingSeconds: 1735, limitReached: false, mayStartCourse: true, mayContinueCourse: true, mayStartFreeActivity: true },
    report: {
      today: { from: '2026-12-07', to: '2026-12-07', activeSeconds: 65, completedCourses: 1, finishedBooks: 2, unitPasses: 0, exposedWords: ['sun', 'moon'], independentCorrectWords: ['sun'] },
      lastWeek: { from: '2026-11-30', to: '2026-12-06', activeSeconds: 902, completedCourses: 4, finishedBooks: 3, unitPasses: 1, exposedWords: ['red'], independentCorrectWords: ['red'] },
      currentWords: ['sun'], nextWords: ['star'], exposureOnly: true,
    },
  }
}

let host: HTMLDivElement
let root: Root | null = null
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
async function render(node: React.ReactNode) {
  if (!root) { host = document.createElement('div'); document.body.append(host); root = createRoot(host) }
  await act(async () => root!.render(node))
}
function control(label: string) {
  const item = [...host.querySelectorAll<HTMLElement>('button,a')].find(element => element.getAttribute('aria-label') === label)
  if (!item) throw new Error(`Missing control: ${label}`)
  return item
}
async function click(label: string) { await act(async () => control(label).click()) }

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
  localStorage.setItem(PLAY_ART_KEY, 'papercut')
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) { this.setAttribute('open', '') })
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) { this.removeAttribute('open') })
})
afterEach(async () => {
  if (root) await act(async () => root!.unmount())
  root = null
  host?.remove()
  localStorage.removeItem(PLAY_ART_KEY)
  delete document.documentElement.dataset.playArt
  vi.restoreAllMocks()
})

const css = (name: string) => readFileSync(join(__dirname, '..', name), 'utf8')

describe('paper home — parent door is pressable over the game-art backdrop (17차 #1)', () => {
  it('keeps both backdrop pictures from taking the press and leaves the ground reaction on the painted ground only', () => {
    const sheet = css('paper-home.css')
    expect(sheet).toMatch(/\.ph-game-far\s*\{\s*pointer-events:\s*none/)
    // 가운데 그림: 투명한 하늘 부분(위 30%)은 누름 영역에서 잘라 낸다 — 보호자 문(위쪽 18% 안)이 그 위에 있다
    expect(sheet).toMatch(/\.ph-game-mid\s*\{\s*clip-path:\s*inset\(30% 0 0 0\)/)
    expect(sheet).toMatch(/\.ph-door-cloud\s*\{\s*pointer-events:\s*none/)
  })

  it('draws the game-art home with the door after the far picture and no dead sea reaction on the backdrop', async () => {
    expect(sceneReady('home')).toBe(true)
    const onAdult = vi.fn()
    const props: PaperHomeProps = {
      course, cursor: 0, complete: false, stars: 0, startHref: '/kids/course', onBlocked: vi.fn(),
      todayBookCover: null, onTodayBook: vi.fn(), onBooks: vi.fn(), onPlay: null, onMe: vi.fn(), onMap: null,
      onAdult, shopOpen: false, onShop: null, play: vi.fn(), playingAudio: null,
    }
    await render(<GameArtSwitchContext.Provider value={true}><PaperHome {...props} /></GameArtSwitchContext.Provider>)
    const far = host.querySelector('img[data-game-layer="home1-far"]')!
    const mid = host.querySelector('img[data-game-layer="home1-mid"]')!
    expect(far).not.toBeNull()
    expect(mid).not.toBeNull()
    expect(far.hasAttribute('data-react')).toBe(false)
    const door = control('Grown-ups')
    // 같은 장 안에서 문이 바탕 그림보다 뒤에 그려진다(위에 놓인다)
    expect(far.compareDocumentPosition(door) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await act(async () => door.click())
    expect(onAdult).toHaveBeenCalledOnce()
  })
})

describe('paper home — parent door → gate → report (17차 #8)', () => {
  it('opens the parent gate from the paper door and shows the reading report after the gate', async () => {
    const state = rewardState()
    const rewards: KidsRewardBindings = {
      state, onReload: vi.fn().mockResolvedValue(state), onPurchase: vi.fn(), onEquip: vi.fn(), onSetLimit: vi.fn().mockResolvedValue(state),
    }
    await render(<KidsHome availability={{ course, reason: 'ready' }} profiles={[{ id: 'leaf-child', name: '나무', avatar: 'leaf' }]} selectedProfileId="leaf-child" initialProgress={0} rewards={rewards} />)
    expect(host.querySelector('.pc-root[data-papercut-screen="home"]')).not.toBeNull()
    await click('Grown-ups')
    const instruction = host.querySelector('[data-testid="kids-gate-instruction"]')?.textContent ?? ''
    expect(instruction).not.toBe('')
    for (const word of instruction.replace(' 순서로 눌러 주세요.', '').split(', ')) await click(`숫자 ${NUMBER_WORDS.indexOf(word)}`)
    expect(host.querySelector('.kids-parent-gate')).toBeNull()
    const dialog = host.querySelector('.kids-adult-dialog')
    expect(dialog).not.toBeNull()
    // 리포트: 혼자 맞힌 낱말과 들은 낱말이 나뉘어 보인다
    expect(dialog!.querySelector('.kids-guardian-evidence .kids-guardian-words')?.textContent).toBe('sun')
    expect(rewards.onReload).toHaveBeenCalled()
  })
})

describe('paper home — shelf strip retry (17차 #2)', () => {
  function actions(over: Partial<GuideHomeActions> = {}): GuideHomeActions {
    return {
      rereads: () => Promise.resolve([]), books: () => Promise.resolve([]), mail: () => Promise.resolve([]), readBooks: () => Promise.resolve([]),
      linkDone: vi.fn(), check: vi.fn(), save: vi.fn(), resume: vi.fn(), ...over,
    } as GuideHomeActions
  }

  it('names the failed shelf source on the visible retry and reloads only that source', async () => {
    let fail = true
    const rereads = vi.fn(() => fail ? Promise.reject(new Error('x')) : Promise.resolve([]))
    const books = vi.fn(() => Promise.resolve([]))
    await render(<GuideHomeShelf childId="leaf-child" actions={actions({ rereads, books })} />)
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    const retry = control('불러오지 못한 책장 다시 시도')
    expect(retry.getAttribute('data-failed')).toBe('rereads')
    const booksCalls = books.mock.calls.length
    fail = false
    await act(async () => retry.click())
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    expect(rereads.mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(books.mock.calls.length).toBe(booksCalls)
    expect(host.querySelector('.shelf-retry')).toBeNull()
  })

  it('styles the retry as paper on the paper home and hides the strip while the map or a sheet covers the home', () => {
    const sheet = css('paper-today-flow.css')
    expect(sheet).toMatch(/\.play-guide-home:has\(\+ \.pc-root\) \.shelf-retry \{[^}]*min-height: 64px/)
    expect(sheet).toMatch(/\.play-guide-home:has\(\+ \.pc-root\) \.shelf-retry:focus-visible \{[^}]*outline: 4px solid/)
    expect(sheet).toMatch(/\.play-guide-home:has\(\+ \.pc-root ~ :is\(\.pc-overlay, \.pc-sheet\)\) \{ visibility: hidden; \}/)
  })
})
