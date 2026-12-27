// apps/web/src/components/kids/__tests__/once-more-paper.test.tsx
// @vitest-environment happy-dom
// 게시판 8: 종이 모습(papercut)으로 코스를 하다 틀리면 끝의 「한 번 더」도 같은 종이 무대(PapercutRoot · pc-course)에 그린다.
// 옛 모습이면 지금처럼 종이 무대 없이.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { KidsAttempt, KidsCourse, KidsWord } from '../contracts'

const mocks = vi.hoisted(() => ({ art: 'papercut' as 'papercut' | 'classic' }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play: vi.fn(), stop: vi.fn(), retry: vi.fn(), failed: false, playing: false, activeSrc: null, position: () => 0 }) }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('@/lib/play-device/art-mode', async importOriginal => ({ ...(await importOriginal<object>()), usePlayArt: () => mocks.art }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => '/kids' }))
vi.mock('next/image', () => ({ default: ({ src, alt }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '' }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))
// 활동은 「마침」 단추 하나 — 코스 안 활동은 첫 응답을 틀린 것으로 보낸다(한 번 더가 열리게)
vi.mock('../Activities', () => ({ KidsActivityView: (props: { activity: { id: string; kind: KidsAttempt['kind'] }; onComplete: (a: KidsAttempt) => void }) => <button type="button" data-testid="finish-activity" data-activity={props.activity.id} onClick={() => props.onComplete({ activityId: props.activity.id, kind: props.activity.kind, firstCorrect: false, assisted: false, firstResponse: ['moon'] })}>done</button> }))

import { KidsCoursePlayer } from '../KidsApp'

const w = (word: string, ko: string) => ({ word, ko, kind: 'shape', value: word, audio: `/kids/media/${word}.wav` }) as unknown as KidsWord
const sun = w('sun', '해'), moon = w('moon', '달'), star = w('star', '별')
const course = { id: 'c-once', revision: 'r1', unitId: 'u', activities: [{ id: 'a1', kind: 'listen', instruction: 'Listen', instructionAudio: '/kids/media/i.wav', target: sun, choices: [sun, moon, star] }] } as unknown as KidsCourse

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); localStorage.clear(); window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
const click = async (el: Element | null | undefined) => { if (!el) throw new Error('missing element'); await act(async () => { (el as HTMLElement).click() }) }

async function missFirstAndFinish() {
  await act(async () => root.render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={async () => undefined} />))
  await click(host.querySelector('[data-testid="kids-activity-invitation"] button'))
  await click(host.querySelector('[data-testid="finish-activity"]'))
  return host.querySelector<HTMLElement>('main[aria-label="한 번 더"]')
}

describe('「한 번 더」 그림체 (게시판 8)', () => {
  it('papercut: 코스와 같은 종이 무대 안에 그린다', async () => {
    mocks.art = 'papercut'
    const once = await missFirstAndFinish()
    expect(once).not.toBeNull()
    expect(once!.closest('.pc-root[data-papercut-screen="activity"]')).not.toBeNull()
    expect(once!.classList.contains('pc-course')).toBe(true)
  })

  it('classic: 지금처럼 종이 무대 없이', async () => {
    mocks.art = 'classic'
    const once = await missFirstAndFinish()
    expect(once).not.toBeNull()
    expect(once!.closest('.pc-root')).toBeNull()
    expect(once!.classList.contains('pc-course')).toBe(false)
  })
})
