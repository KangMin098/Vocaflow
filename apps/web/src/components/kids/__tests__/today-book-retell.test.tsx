// apps/web/src/components/kids/__tests__/today-book-retell.test.tsx
// @vitest-environment happy-dom
// 보완 10.3 오늘의 책 끝 다시 말하기(차례 놓기 → 다시 말하기 → 다시 쓰기) — 종이 무대·옛 화면 둘 다.
// 확인: 섬별 걸음 · 읽기 기록은 정확히 1회(끝·건너뛰기·도중에 닫기) · retell 동안 서버 요청 0 · 보상 0(별·도장 없음) ·
// 같은 책은 기기에서 한 번 · 키보드만으로 끝까지 · 보이는 글 한국어 0 · 발음 점수 0 · 기존 분석 열거만 · SayRetell 지금 동작 회귀.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TodayBook, TodayBookPick } from '@/lib/play-content/book-reads'
import { kidsPropsValid } from '@/lib/analytics/events'

const mocks = vi.hoisted(() => ({ track: vi.fn(), sfx: vi.fn(), art: 'classic' as 'classic' | 'papercut' }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('@/lib/play-device/art-mode', async importOriginal => ({ ...(await importOriginal<object>()), usePlayArt: () => mocks.art }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play: () => Promise.resolve(), stop: () => {}, retry: () => {}, failed: false, playing: false, activeSrc: null, position: () => 0 }) }))
vi.mock('../useVoiceRecorder', () => ({ useVoiceRecorder: () => ({ status: 'idle', unavailableReason: null, recording: null, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() }) }))
vi.mock('../activities/SpeakCheck', () => ({ SpeakCheck: () => null }))
vi.mock('@/lib/play-content/sfx', async importOriginal => ({ ...(await importOriginal<object>()), sfx: mocks.sfx, sfxStep: vi.fn() }))
vi.mock('@/lib/play-device/haptics', () => ({ haptic: vi.fn() }))
vi.mock('next/image', () => ({ default: ({ src, alt }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '' }) }))
vi.mock('../KidsFigure', () => ({ KidsFigure: () => null }))
// 같이·혼자 읽기 도구는 이 시험의 대상이 아니다 — 끝 단추 하나로 「다 읽음」을 보낸다.
vi.mock('../guide/TodayBookReader', () => ({ TodayBookReader: ({ onFinish }: { onFinish: () => void }) => React.createElement('button', { type: 'button', 'data-test-finish': '', 'aria-label': 'Finish reading', onClick: onFinish }) }))
import { PlayTodayBook } from '../PlayTodayBook'
import { SayRetell } from '../activities/MottoActivity'
import { GameArtSwitchContext } from '../papercut/game-art/context'
import { readRetellDone, resetRetellMemory } from '@/lib/play-device/retell-done'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const pic = (n: number) => `https://cdn.example.org/fox/p${n}.jpg`
const baseBook: TodayBook = {
  id: 'fox-book', revision: 1, title: 'Fox Hides', level: 6, cover: pic(0), questions: [],
  pages: [1, 2, 3].map(n => ({ image: pic(n), imageAlt: `Fox scene ${n}`, text: `The fox hid ${n}.`, audio: `https://cdn.example.org/fox/a${n}.mp3` })),
  retell: [
    { image: pic(1), imageAlt: 'The fox sees a hen', keywords: ['fox', 'hen'] },
    { image: pic(2), imageAlt: 'The fox hides in a box', keywords: ['box'] },
    { image: pic(3), imageAlt: 'The hen finds the fox', keywords: ['hen', 'finds'] },
  ],
  patterns: [{ frame: 'The fox is in ___.', slot: ['a box', 'the bed'] }],
  allowedSentences: ['The fox is in a box.', 'The fox is in the bed.'],
}
const pickOf = (book: TodayBook = baseBook): TodayBookPick => ({ book, coverage: 0.99, mode: 'alone', reading: 'solo', independentEligible: true, levelShortage: false })

let root: Root, host: HTMLDivElement, fetchSpy: ReturnType<typeof vi.fn<unknown[], Promise<unknown>>>
beforeEach(() => {
  mocks.track.mockClear(); mocks.sfx.mockClear(); mocks.art = 'classic'
  localStorage.clear(); resetRetellMemory()
  fetchSpy = vi.fn<unknown[], Promise<unknown>>(() => Promise.reject(new Error('no network in this test')))
  vi.stubGlobal('fetch', fetchSpy)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })

async function render(node: React.ReactNode) {
  await act(async () => root.render(mocks.art === 'papercut' ? <GameArtSwitchContext.Provider value={true}>{node}</GameArtSwitchContext.Provider> : node))
}
const scope = () => (mocks.art === 'papercut' ? document.body.querySelector('.pt-flow') : host) as HTMLElement
const buttons = () => [...scope().querySelectorAll<HTMLButtonElement>('button')]
const byLabel = (label: string) => buttons().find(item => item.getAttribute('aria-label') === label && !item.disabled)
/** 키보드만: 초점을 받을 수 있는 원래 단추(type=button · tabindex 없음 · 숨김 밖)에 초점을 주고 Enter 로 누른다(원래 단추의 Enter = click). */
async function press(button: HTMLButtonElement | undefined, what = '') {
  if (!button) throw new Error(`단추 없음: ${what}`)
  expect(button.tagName).toBe('BUTTON')
  expect(button.disabled).toBe(false)
  expect(button.getAttribute('tabindex')).toBeNull()
  expect(button.closest('[aria-hidden="true"]')).toBeNull()
  button.focus()
  expect(document.activeElement).toBe(button)
  await act(async () => {
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    button.click()
  })
}
const entry = () => host.querySelector<HTMLButtonElement>('button[data-destination="today-book"]') ?? undefined
const retellScene = () => scope().querySelector<HTMLElement>('.pt-retell')
/** 보이는 글(화면 읽기 전용 칸 뺌) + title · placeholder 의 한글 */
function visibleKorean(el: Element): string[] {
  const clone = el.cloneNode(true) as HTMLElement
  clone.querySelectorAll('.kids-sr, .pc-sr, [hidden]').forEach(node => node.remove())
  const found = /[가-힣]/.test(clone.textContent ?? '') ? [clone.textContent!.trim()] : []
  for (const node of clone.querySelectorAll('[title], [placeholder]')) for (const name of ['title', 'placeholder']) { const value = node.getAttribute(name); if (value && /[가-힣]/.test(value)) found.push(value) }
  return found
}
function noScore(el: Element) {
  expect(el.textContent ?? '').not.toMatch(/score|points?\b|%|accuracy|pronunciation/i)
  expect(el.querySelector('[data-score], [data-pronunciation], meter, progress')).toBeNull()
}

/** 책을 열고 다 읽는다(질문 없는 책) — 기록이 나간 뒤 다시 말하기 입구까지. */
async function openAndRead() {
  await press(entry(), 'entry')
  await press(scope().querySelector<HTMLButtonElement>('[data-test-finish]') ?? undefined, 'finish')
}
/** 걸음마다 보이는 글 한국어 0 · 점수 0 을 보고 끝까지 키보드로 간다. */
async function walkAllSteps() {
  const checks = () => { const scene = retellScene()!; expect(visibleKorean(scene)).toEqual([]); noScore(scene) }
  checks()
  await press(byLabel('Tell the story'), 'Tell the story')
  // ① 차례 놓기 — 보이는 순서는 섞여 있다(2·0·1). 이야기 순서대로 놓는다.
  expect(retellScene()?.getAttribute('data-retell-step')).toBe('order'); checks()
  for (const alt of baseBook.retell!.map(scene => scene.imageAlt)) await press(byLabel(`장면 놓기: ${alt}`), alt)
  await press(byLabel('Next activity'), 'order next')
  // ② 다시 말하기 — 장면마다 「소리 내어 말했어요」 → 다음
  expect(retellScene()?.getAttribute('data-retell-step')).toBe('say'); checks()
  for (let scene = 0; scene < 3; scene++) {
    await press(byLabel('I said it'), `spoke ${scene}`)
    await press(byLabel(scene < 2 ? 'Next picture' : 'Next activity'), `say next ${scene}`)
  }
  // ③ 다시 쓰기 — 낱말 타일로 한 문장
  expect(retellScene()?.getAttribute('data-retell-step')).toBe('write'); checks()
  for (const piece of ['The', 'fox', 'is', 'in', 'a', 'box.']) await press(byLabel(`Word ${piece}`), piece)
  await press(byLabel('Next activity'), 'write next')
}

describe.each(['papercut', 'classic'] as const)('오늘의 책 다시 말하기 (%s)', art => {
  beforeEach(() => { mocks.art = art })

  it('island 6: record first (once) → three steps by keyboard → quiet end with no star/stamp, device-only save', async () => {
    const onRecord = vi.fn(() => Promise.resolve({ ok: true }))
    const onCheck = vi.fn(() => Promise.resolve({ answer: '' }))
    await render(<PlayTodayBook pick={pickOf()} childId="kid-1" island={6} onRecord={onRecord} onCheck={onCheck} />)
    await openAndRead()
    // 기록은 retell 을 열기 전에 이미 한 번 나갔다
    expect(onRecord).toHaveBeenCalledTimes(1)
    expect(onRecord.mock.calls[0]).toEqual(['fox-book', 'alone', [], expect.objectContaining({ source: 'today' })])
    const before = { record: onRecord.mock.calls.length, check: onCheck.mock.calls.length, fetch: fetchSpy.mock.calls.length }
    expect(retellScene()?.getAttribute('data-retell-step')).toBe('entry')
    await walkAllSteps()
    // retell 동안 서버 요청 0 · 기록 그대로 1회
    expect({ record: onRecord.mock.calls.length, check: onCheck.mock.calls.length, fetch: fetchSpy.mock.calls.length }).toEqual(before)
    expect(onRecord).toHaveBeenCalledTimes(1)
    // 끝: 별·도장 없음(C1)
    expect(retellScene()).toBeNull()
    expect(scope().querySelector('.pt-star, .pt-reward-stamp, .pt-reward')).toBeNull()
    if (art === 'papercut') expect(scope().querySelector('.pt-done-quiet[data-reward="none"]')).not.toBeNull()
    // 보상 0: 도장 소리도 나지 않는다
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 1100)) })
    expect(mocks.sfx.mock.calls.filter(call => call[0] === 'paper-flap')).toEqual([])
    // 기기에만 남는다 — 넷 칸
    expect(readRetellDone('kid-1')).toEqual([{ bookId: 'fox-book', steps: 3, skipped: false, at: expect.any(String) }])
    // 기존 닫힌 열거만(새 이벤트 이름 없음)
    const retellEvents = mocks.track.mock.calls.map(call => call[0]).filter(event => ['scene-order', 'say-frame', 'write-frame'].includes(event.props.activity))
    expect(retellEvents.map(event => `${event.props.action}:${event.props.activity}`)).toEqual([
      'start:scene-order', 'complete:scene-order', 'start:say-frame', 'complete:say-frame', 'start:write-frame', 'complete:write-frame',
    ])
    for (const event of mocks.track.mock.calls.map(call => call[0])) {
      expect(event.name).toBe('kids_action')
      expect(kidsPropsValid(event.name, event.props)).toBe(true)
    }
    await press(byLabel(art === 'papercut' ? '닫기' : '닫기'), 'close')
  })

  it('same book twice on this device: retell opens only once, then the usual end', async () => {
    const onRecord = vi.fn(() => Promise.resolve({ ok: true }))
    await render(<PlayTodayBook pick={pickOf()} childId="kid-1" island={6} onRecord={onRecord} />)
    await openAndRead()
    await press(byLabel('Skip'), 'skip')
    await press(byLabel('닫기'), 'close')
    expect(readRetellDone('kid-1')).toHaveLength(1)
    await openAndRead()
    expect(retellScene()).toBeNull()
    if (art === 'papercut') {
      expect(scope().querySelector('.pt-done-quiet')).toBeNull()
      expect(scope().querySelector('.pt-reward-stamp')).not.toBeNull()
    }
    expect(readRetellDone('kid-1')).toHaveLength(1)
  })

  it('skip at the entry: record still exactly once, quiet end, saved as skipped with 0 steps', async () => {
    const onRecord = vi.fn(() => Promise.resolve({ ok: true }))
    await render(<PlayTodayBook pick={pickOf()} childId="kid-1" island={6} onRecord={onRecord} />)
    await openAndRead()
    await press(byLabel('Skip'), 'skip')
    expect(onRecord).toHaveBeenCalledTimes(1)
    expect(retellScene()).toBeNull()
    expect(scope().querySelector('.pt-star, .pt-reward-stamp')).toBeNull()
    expect(readRetellDone('kid-1')).toEqual([{ bookId: 'fox-book', steps: 0, skipped: true, at: expect.any(String) }])
    expect(mocks.track.mock.calls.map(call => call[0].props.action)).not.toContain('advance')
  })

  it('skip inside a step counts as advance; closing mid-way saves the steps so far; the record stays once', async () => {
    const onRecord = vi.fn(() => Promise.resolve({ ok: true }))
    await render(<PlayTodayBook pick={pickOf()} childId="kid-1" island={6} onRecord={onRecord} />)
    await openAndRead()
    await press(byLabel('Tell the story'))
    for (const alt of baseBook.retell!.map(scene => scene.imageAlt)) await press(byLabel(`장면 놓기: ${alt}`), alt)
    await press(byLabel('Next activity'))
    expect(retellScene()?.getAttribute('data-retell-step')).toBe('say')
    await press(byLabel('오늘의 책 닫기'), 'close mid-way')
    expect(onRecord).toHaveBeenCalledTimes(1)
    expect(readRetellDone('kid-1')).toEqual([{ bookId: 'fox-book', steps: 1, skipped: true, at: expect.any(String) }])
    resetRetellMemory(); localStorage.clear()
    await openAndRead()
    await press(byLabel('Tell the story'))
    await press(byLabel('Skip'), 'skip in order step')
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'advance', activity: 'scene-order' } })
    expect(onRecord).toHaveBeenCalledTimes(2)
  })

  it('island 5: order only, then the quiet end', async () => {
    await render(<PlayTodayBook pick={pickOf({ ...baseBook, level: 4 })} childId="kid-1" island={5} onRecord={vi.fn(() => Promise.resolve({}))} />)
    await openAndRead()
    await press(byLabel('Tell the story'))
    expect(retellScene()?.getAttribute('data-retell-step')).toBe('order')
    for (const alt of baseBook.retell!.map(scene => scene.imageAlt)) await press(byLabel(`장면 놓기: ${alt}`), alt)
    await press(byLabel('Next activity'))
    expect(retellScene()).toBeNull()
    expect(readRetellDone('kid-1')).toEqual([{ bookId: 'fox-book', steps: 1, skipped: false, at: expect.any(String) }])
  })

  it.each([1, 4])('island %i: no retell — the usual end', async island => {
    await render(<PlayTodayBook pick={pickOf()} childId="kid-1" island={island} onRecord={vi.fn(() => Promise.resolve({}))} />)
    await openAndRead()
    expect(retellScene()).toBeNull()
    if (art === 'papercut') expect(scope().querySelector('.pt-reward-stamp')).not.toBeNull()
    expect(readRetellDone('kid-1')).toEqual([])
  })

  it('island 6 without retell materials: steps without materials are dropped (write only)', async () => {
    await render(<PlayTodayBook pick={pickOf({ ...baseBook, retell: undefined })} childId="kid-1" island={6} onRecord={vi.fn(() => Promise.resolve({}))} />)
    await openAndRead()
    await press(byLabel('Tell the story'))
    expect(retellScene()?.getAttribute('data-retell-step')).toBe('write')
  })

  it('with questions: the record goes once after the last answer, before retell', async () => {
    const q = (n: number) => ({ promptAudio: `/kids/media/test/q${n}.mp3`, prompt: 'Who hid?', choices: [{ image: pic(1), imageAlt: `Choice ${n}a` }, { image: pic(2), imageAlt: `Choice ${n}b` }], answer: '' })
    const onRecord = vi.fn(() => Promise.resolve({ ok: true }))
    await render(<PlayTodayBook pick={pickOf({ ...baseBook, questions: [q(1), q(2), q(3)] })} childId="kid-1" island={6} onRecord={onRecord} onCheck={() => Promise.resolve({ answer: pic(1) })} />)
    await openAndRead()
    for (let n = 1; n <= 3; n++) {
      await press(byLabel(`Choice ${n}a`), `choice ${n}`)
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 950)) })
    }
    expect(onRecord).toHaveBeenCalledTimes(1)
    expect((onRecord.mock.calls[0] as unknown[])[2]).toHaveLength(3)
    expect(retellScene()?.getAttribute('data-retell-step')).toBe('entry')
    await press(byLabel('Skip'))
    expect(onRecord).toHaveBeenCalledTimes(1)
  })
})

describe('SayRetell 회귀 · 선택 prop', () => {
  const activity = { id: 'r', kind: 'say-frame' as const, instruction: '', instructionAudio: '', frame: '___', choices: [], retell: baseBook.retell! }
  const hostButtons = () => [...host.querySelectorAll<HTMLButtonElement>('button')]
  const hostLabel = (label: string) => hostButtons().find(item => item.getAttribute('aria-label') === label && !item.disabled)

  it('without frameAudio/onSkip: no opener, no skip — today’s behaviour', async () => {
    const onComplete = vi.fn()
    await render(<SayRetell activity={activity} play={vi.fn()} onComplete={onComplete} />)
    expect(host.querySelector('.kids-retell-opener, .kids-retell-skip')).toBeNull()
    for (let scene = 0; scene < 3; scene++) {
      await act(async () => hostLabel('I said it')!.click())
      await act(async () => hostLabel(scene < 2 ? 'Next picture' : 'Next activity')!.click())
    }
    expect(onComplete).toHaveBeenCalledWith({ activityId: 'r', kind: 'say-frame', firstCorrect: null, assisted: false, independent: false })
  })

  it('missing First/Then clips hide the opener (no synthesis); a heard opener marks the try assisted', async () => {
    const play = vi.fn(), onComplete = vi.fn(), onSkip = vi.fn()
    await render(<SayRetell activity={activity} play={play} onComplete={onComplete} frameAudio={{ first: '/kids/media/frames/first.mp3', then: null }} onSkip={onSkip} />)
    const opener = host.querySelector<HTMLButtonElement>('.kids-retell-opener')!
    expect(opener.getAttribute('aria-label')).toBe('Hear First')
    expect(opener.textContent).toBe('First…')
    await act(async () => opener.click())
    expect(play).toHaveBeenCalledWith('/kids/media/frames/first.mp3')
    await act(async () => hostLabel('I said it')!.click())
    await act(async () => hostLabel('Next picture')!.click())
    // 「Then」 소리가 없으니 둘째 장면부터 단추가 없다
    expect(host.querySelector('.kids-retell-opener')).toBeNull()
    expect(play).toHaveBeenCalledTimes(1)
    for (let scene = 1; scene < 3; scene++) {
      await act(async () => hostLabel('I said it')!.click())
      await act(async () => hostLabel(scene < 2 ? 'Next picture' : 'Next activity')!.click())
    }
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ assisted: true, independent: false }))
    await act(async () => hostLabel('Skip')!.click())
    expect(onSkip).toHaveBeenCalledTimes(1)
  })
})
