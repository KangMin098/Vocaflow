// apps/web/src/components/kids/__tests__/pip-demo-layer.test.tsx
// @vitest-environment happy-dom
// 핍 시범(2차 지시 §1.1): 시범의 누름은 응답 기록(코스 응답 제출 onProgress)에 들어가지 않는다 · 처음 세 번만 · 건너뛰기.
import React, { act } from 'react'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KidsCoursePlayer } from '../KidsApp'
import type { KidsCourse, KidsWord } from '../contracts'
import { PIP_DEMO_SEEN_KEY } from '@/lib/play-device/pip-demo-seen'
import { PIP_DEMO_EXIT_MS, PIP_DEMO_TWO_STEP_MS } from '@/lib/play-content/pip-demo'

const mocks = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), track: vi.fn() }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ ...mocks, failed: false, playing: false }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))

const audio = '/kids/media/test/audio.mp3'
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }
const moon: KidsWord = { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio }
const course: KidsCourse = {
  id: 'pip-demo-test', revision: '1', title: 'Test only', welcomeAudio: audio, completeAudio: audio,
  activities: [{ id: 'listen', kind: 'listen', instruction: '소리를 들어요', instructionAudio: audio, target: sun, choices: [sun, moon] }],
}
let root: Root | null = null
let host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

async function render(node: React.ReactNode) {
  if (!root) { host = document.createElement('div'); document.body.append(host); root = createRoot(host) }
  await act(async () => root?.render(node))
}
const control = (label: string) => [...host.querySelectorAll<HTMLElement>('button')].find(element => element.getAttribute('aria-label') === label)
async function click(label: string) { await act(async () => control(label)!.click()) }
async function advance(ms: number) { await act(async () => { vi.advanceTimersByTime(ms) }) }
const layer = () => host.querySelector<HTMLElement>('.pip-demo-layer')

/** 시작부터 시범 끝까지. 반환: 시범 중 손이 보였는지·눌렀는지. */
async function startAndWatch(onStarted?: () => void) {
  await click('안내 듣고 활동 시작')
  onStarted?.()
  const seen = { shown: false, pressed: false }
  for (let t = 0; t <= PIP_DEMO_TWO_STEP_MS + PIP_DEMO_EXIT_MS + 100; t += 50) {
    await advance(50)
    const hand = host.querySelector('.pip-demo-hand')
    if (hand?.getAttribute('data-shown') === 'true') seen.shown = true
    if (hand?.getAttribute('data-pressed') === 'true') seen.pressed = true
  }
  return seen
}

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); mocks.play.mockClear() })
afterEach(async () => { await act(async () => root?.unmount()); root = null; host?.remove(); vi.useRealTimers(); vi.restoreAllMocks() })

describe('핍 시범 겹침 층', () => {
  it('시범의 누름은 실제 단추를 누르지 않고 응답 제출(onProgress)을 부르지 않는다', async () => {
    const save = vi.fn().mockResolvedValue(undefined)
    await render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={save} />)
    const clicks: EventTarget[] = []
    // 시작 단추를 누른 뒤부터 시범이 끝날 때까지 어떤 click 도 일어나지 않는다
    const seen = await startAndWatch(() => host.addEventListener('click', event => clicks.push(event.target!), true))
    expect(seen).toEqual({ shown: true, pressed: true })
    expect(clicks).toHaveLength(0)
    expect(save).not.toHaveBeenCalled()
    expect(host.querySelector('[data-choice-state="retry"], [data-choice-state="solved"], [data-choice-state="out"]')).toBeNull()
    expect(control('Next activity')).toBeUndefined()
    expect(layer()?.hidden).toBe(true)
    // 시범 뒤 아이의 실제 응답은 그대로 기록된다
    await click('해'); await click('Next activity')
    expect(save).toHaveBeenCalledWith(1, { independent: true, activityId: 'listen', kind: 'listen', firstCorrect: true, assisted: false, firstResponse: ['sun'] })
  })

  it('아이가 화면을 누르면 시범이 바로 끝나고, 그 누름은 아래 활동에 닿는다', async () => {
    const save = vi.fn().mockResolvedValue(undefined)
    await render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={save} />)
    await click('안내 듣고 활동 시작')
    await advance(300)
    expect(layer()?.dataset.running).toBe('true')
    const choice = control('해')!
    await act(async () => { choice.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); choice.click() })
    expect(layer()?.hidden).toBe(true)
    await click('Next activity')
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('건너뛰기 단추와 키 누름으로 끝난다', async () => {
    await render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={vi.fn()} />)
    await click('안내 듣고 활동 시작')
    await advance(100)
    expect(control("Skip Pip's demo")).toBeDefined()
    await click("Skip Pip's demo")
    expect(layer()?.hidden).toBe(true)
    expect(control("Skip Pip's demo")).toBeUndefined()
    localStorage.clear()
    await act(async () => root?.unmount()); root = null
    await render(<KidsCoursePlayer course={{ ...course, id: 'again' }} initialProgress={0} onProgress={vi.fn()} />)
    await click('안내 듣고 활동 시작')
    await advance(100)
    expect(layer()?.dataset.running).toBe('true')
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' })) })
    expect(layer()?.hidden).toBe(true)
  })

  it('같은 종류는 처음 세 번만 — 네 번째부터는 보이지 않는다', async () => {
    for (let time = 1; time <= 4; time += 1) {
      await render(<KidsCoursePlayer course={{ ...course, id: `course-${time}` }} initialProgress={0} onProgress={vi.fn()} />)
      const seen = await startAndWatch()
      expect(seen.shown, `${time}번째`).toBe(time <= 3)
    }
    expect(JSON.parse(localStorage.getItem(PIP_DEMO_SEEN_KEY)!)).toEqual({ listen: 3 })
  })

  it('기기 보관을 쓸 수 없으면 시범을 보여 준다', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    await render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={vi.fn()} />)
    expect((await startAndWatch()).shown).toBe(true)
  })

  it('시작 소리는 한국어 안내가 아니다(영어 목표 소리) — 시범과 함께 열린다', async () => {
    await render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={vi.fn()} />)
    await click('안내 듣고 활동 시작')
    expect(mocks.play).toHaveBeenCalledTimes(1)
    expect(mocks.play).toHaveBeenCalledWith(sun.audio)
  })
})

describe('기록 경로와 분리됨 — 구조', () => {
  const source = readFileSync(path.resolve(process.cwd(), 'src/components/kids/PipDemoLayer.tsx'), 'utf8')
  const css = readFileSync(path.resolve(process.cwd(), 'src/components/kids/pip-demo.css'), 'utf8')
  it('겹침 층은 click 을 보내거나 응답·기록 함수를 부르지 않는다', () => {
    expect(source).not.toMatch(/\.click\(|dispatchEvent|onComplete|onProgress|preventDefault|stopPropagation|speechSynthesis/)
  })
  it('겹침 층과 손은 pointer 입력을 받지 않고, 건너뛰기만 받는다(56px)', () => {
    expect(css).toMatch(/\.pip-demo-layer \{[^}]*pointer-events: none/)
    expect(css).toMatch(/\.pip-demo-hand \{[^}]*pointer-events: none/)
    expect(css).toMatch(/\.pip-demo-skip \{[^}]*min-width: 56px; min-height: 56px; pointer-events: auto/)
    expect(css).toMatch(/\.pip-demo-skip:focus-visible \{[^}]*outline/)
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.pip-demo-hand \{ transition: opacity/)
  })
})

describe('코스를 여는 두 길 모두 시범 층을 붙인다', () => {
  it('온라인 코스(KidsApp)와 연결 없이 이어하기(PlayOffline) 모두 시작 뒤 활동마다 PipDemoLayer 를 연다', () => {
    for (const file of ['src/components/kids/KidsApp.tsx', 'src/components/kids/PlayOffline.tsx']) {
      const text = readFileSync(path.resolve(process.cwd(), file), 'utf8')
      expect(text, file).toMatch(/<PipDemoLayer key=\{activity\.id\} kind=\{activity\.kind\} \/>/)
    }
  })
})
