// apps/web/src/components/kids/__tests__/word-scenes-correct.test.tsx
// @vitest-environment happy-dom
// 낱말 뜻 장면(게시판 9·10·11·12)은 「맞힌 뒤」에만 — 26차 조율 19:20.
// 첫 응답이 맞으면 그 활동 자리의 장면을 띄우고, 틀렸거나 맞고 틀림이 없는 활동(null) 뒤에는 건너뛴다. 움직임이 꺼져 있으면 부르지 않는다.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { KidsAttempt, KidsCourse, KidsWord } from '../contracts'

const mocks = vi.hoisted(() => ({ correct: true as boolean | null, show: vi.fn<[number], Promise<void>>(async () => undefined), skip: vi.fn<[number], void>(), quiet: [] as boolean[] }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play: vi.fn(), stop: vi.fn(), retry: vi.fn(), failed: false, playing: false, activeSrc: null, position: () => 0 }) }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('@/lib/play-device/art-mode', async importOriginal => ({ ...(await importOriginal<object>()), usePlayArt: () => 'classic' }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => '/kids' }))
vi.mock('next/image', () => ({ default: ({ src, alt }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '' }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))
vi.mock('../Activities', () => ({ KidsActivityView: (props: { activity: { id: string; kind: KidsAttempt['kind'] }; onComplete: (a: KidsAttempt) => void }) => <button type="button" data-testid="finish-activity" onClick={() => props.onComplete({ activityId: props.activity.id, kind: props.activity.kind, firstCorrect: mocks.correct, assisted: false, firstResponse: ['sun'] })}>done</button> }))
// 활동 사이의 이음: 덮였다는 소식만 바로 준다
vi.mock('@/components/kids/papercut/motion/day/TurnTransition', () => ({
  TurnTransition: React.forwardRef(function Turn(_p, ref) {
    React.useImperativeHandle(ref, () => ({ used: () => [], async run(a: unknown, b?: () => unknown) { await ((typeof a === 'function' ? a : b) as () => unknown)() } }), [])
    return <div data-fake-cover="turn" />
  }),
}))
// 진짜 훅처럼: 꺼져 있으면(enabled=false) 계획이 비어 아무것도 띄우지 않는다
// 이야기 날(quiet)도 훅에 넘겨 훅이 「이야기 날」로 남긴다(29차) — 여기서는 받은 값만 본다
vi.mock('@/components/kids/papercut/motion/day/useWordScenes', () => ({ useWordScenes: (_c: unknown, enabled: boolean, _i: number, quiet = false) => { mocks.quiet.push(quiet); return { show: enabled && !quiet ? mocks.show : async () => undefined, skip: enabled ? mocks.skip : () => undefined, clear: () => undefined, layer: null } } }))

import { KidsCoursePlayer } from '../KidsApp'

const w = (word: string) => ({ word, ko: word, kind: 'shape', value: word, audio: `/kids/media/${word}.wav` }) as unknown as KidsWord
const sun = w('sun'), moon = w('moon')
const course = { id: 'c-scenes', revision: 'r1', unitId: 'u', activities: ['a1', 'a2', 'a3'].map(id => ({ id, kind: 'listen', instruction: 'Listen', instructionAudio: '/kids/media/i.wav', target: sun, choices: [sun, moon] })) } as unknown as KidsCourse

let host: HTMLDivElement, root: Root
beforeEach(() => {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host); localStorage.clear(); mocks.show.mockClear(); mocks.skip.mockClear(); mocks.quiet = []
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
})
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
const click = async (el: Element | null | undefined) => { if (!el) throw new Error('missing element'); await act(async () => { (el as HTMLElement).click() }) }

async function finishFirst(motion: boolean, quietScenes = false) {
  await act(async () => root.render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={async () => undefined} {...(motion ? { motion: { gate: false } } : {})} quietScenes={quietScenes} />))
  await click(host.querySelector('[data-testid="kids-activity-invitation"] button'))
  await click(host.querySelector('[data-testid="finish-activity"]'))
  await act(async () => { await new Promise(r => setTimeout(r, 0)) })
}

describe('낱말 뜻 장면은 틀린 뒤에만 건너뛴다(28차)', () => {
  it('첫 응답이 맞으면 그 활동 자리(0)의 장면을 띄운다', async () => {
    mocks.correct = true
    await finishFirst(true)
    expect(mocks.show).toHaveBeenCalledTimes(1)
    expect(mocks.show).toHaveBeenCalledWith(0)
  })
  it('틀렸으면 건너뛴다', async () => {
    mocks.correct = false
    await finishFirst(true)
    expect(mocks.show).not.toHaveBeenCalled()
    expect(mocks.skip).toHaveBeenCalledWith(0) // 틀림으로 남긴다
  })
  it('맞고 틀림이 없는 활동(null) 뒤에는 띄운다', async () => {
    mocks.correct = null
    await finishFirst(true)
    expect(mocks.show).toHaveBeenCalledWith(0)
  })
  it('이야기가 나오는 날(M5)에는 맞혀도 부르지 않는다', async () => {
    mocks.correct = true
    await finishFirst(true, true)
    expect(mocks.show).not.toHaveBeenCalled()
    expect(mocks.quiet.at(-1)).toBe(true)
  })
  it('움직임이 꺼져 있으면 부르지 않는다', async () => {
    mocks.correct = true
    await finishFirst(false)
    expect(mocks.show).not.toHaveBeenCalled()
  })
})
