// apps/web/src/components/kids/papercut/__tests__/paper-home-living.test.tsx
// @vitest-environment happy-dom
// 살아 있는 홈(게시판 §81 · §82): 자란 만큼이 있으면 HomeWorld 를 people · known · onWord 와 함께 켜고, 주인공은 지금 돌 위에 늘 선다(게시판 §86: 장면 안에 두면 돌이 얼굴을 가린다). 장면에는 곁 친구만 산다.
// 그리지 못하면(onFallback) 지금 홈과 멈춘 주인공으로 돌아간다.
import React, { useEffect } from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PaperHomeProps } from '../contracts'
import type { KidsCourse } from '../../contracts'
import { KIDS_COURSES } from '@/app/kids/_data/catalog'

type WorldProps = { people?: boolean | 'friends'; known?: readonly string[]; onWord?: (word: string) => void; reduced?: boolean; onReady?: () => void; onFallback?: (reason: string) => void; growth?: unknown }
const mocks = vi.hoisted(() => ({ outcome: 'ready' as 'ready' | 'fail' | 'wait', last: null as null | WorldProps }))

vi.mock('next/dynamic', () => ({
  default: () => function WorldStub(p: WorldProps) {
    if (p.growth !== undefined) mocks.last = p
    useEffect(() => { if (mocks.outcome === 'ready') p.onReady?.(); else if (mocks.outcome === 'fail') p.onFallback?.('no webgl') }, []) // eslint-disable-line react-hooks/exhaustive-deps
    return p.growth !== undefined ? <i data-world-stub="" /> : null
  },
}))
vi.mock('@/lib/play-content/voice', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/play-content/voice')>()),
  wordClipSrc: (id?: string) => (id === 'word/cat' ? '/kids/media/voice-g1/word/cat.wav' : null),
}))

const { PaperHome } = await import('../PaperHome')

function fixtureCourse(): KidsCourse {
  const base = KIDS_COURSES[0]
  const book = base.activities.find(activity => activity.kind === 'book')!
  const others = base.activities.filter(activity => activity.kind !== 'book').slice(0, 3)
  return { ...base, activities: [...others, book] }
}

function props(over: Partial<PaperHomeProps> = {}): PaperHomeProps {
  return {
    course: fixtureCourse(), cursor: 0, complete: false, stars: 0, startHref: '/kids/course', onBlocked: vi.fn(),
    todayBookCover: null, onTodayBook: vi.fn(), onBooks: vi.fn(), onPlay: vi.fn(), onMe: vi.fn(), onMap: vi.fn(),
    onAdult: vi.fn(), shopOpen: false, onShop: null, play: vi.fn(), playingAudio: null,
    heroGrowth: { islandsDone: 3, levelsDone: 12, picks: { 2: 'kol' } }, homeWords: ['Cat', 'dog', 'zzz'], wordAudio: w => (w === 'dog' ? '/kids/media/dog.wav' : undefined),
    ...over,
  }
}

let host: HTMLDivElement, root: Root
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  mocks.outcome = 'ready'; mocks.last = null
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers() })

const mount = (p: PaperHomeProps) => act(() => root.render(<PaperHome {...p} />))

describe('PaperHome living home', () => {
  it('turns the living home on with people, recorded words and a word player, and keeps the still hero on the current stone', () => {
    const p = props()
    mount(p)
    expect(host.querySelector('[data-living-home=ready] [data-world-stub]')).not.toBeNull()
    expect(mocks.last?.people).toBe('friends')
    expect([...(mocks.last?.known ?? [])].sort()).toEqual(['cat', 'dog'])
    act(() => mocks.last?.onWord?.('dog'))
    expect(p.play).toHaveBeenCalledWith('/kids/media/dog.wav')
    act(() => mocks.last?.onWord?.('cat'))
    expect(p.play).toHaveBeenCalledWith('/kids/media/voice-g1/word/cat.wav')
    expect(host.querySelectorAll('.ph-pip')).toHaveLength(1)
    expect(host.querySelector('[aria-current=step] .ph-pip')).not.toBeNull()
    // 시작 단추는 그대로 — 지금 돌이 시작한다
    expect(host.querySelector('[aria-current=step] [data-destination=start]')).not.toBeNull()
  })

  it('lays the group-1 living home over the current home art, under the path and stones', () => {
    mount(props({ heroGrowth: { islandsDone: 0, levelsDone: 0 } }))
    const world = host.querySelector('.pc-layer-near .ph-world')
    expect(world).not.toBeNull()
    expect(host.querySelector('.ph-scene > .ph-world')).toBeNull()
    expect(world!.compareDocumentPosition(host.querySelector('.ph-stones')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(host.querySelectorAll('.ph-pip')).toHaveLength(1)
  })

  it('keeps the still hero until the scene stands', () => {
    mocks.outcome = 'wait'
    mount(props())
    expect(host.querySelector('[data-living-home=loading]')).not.toBeNull()
    expect(host.querySelector('.ph-pip')).not.toBeNull()
  })

  it('falls back to the still home with the still hero when the stage cannot draw', () => {
    mocks.outcome = 'fail'
    mount(props())
    expect(host.querySelector('.ph-world')).toBeNull()
    expect(host.querySelector('.ph-pip')).not.toBeNull()
    expect(host.querySelector('[aria-current=step] .ph-pip')).not.toBeNull()
  })

  it('shows the still home and hero without growth', () => {
    mount(props({ heroGrowth: undefined }))
    expect(host.querySelector('.ph-world')).toBeNull()
    expect(host.querySelector('.ph-pip')).not.toBeNull()
  })
})
