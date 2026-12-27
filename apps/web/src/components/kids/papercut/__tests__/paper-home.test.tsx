// apps/web/src/components/kids/papercut/__tests__/paper-home.test.tsx
// @vitest-environment happy-dom
import React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { PaperHome, pathPoint, pathThings, stoneSpots, stoneThing } from '../PaperHome'
import type { PaperHomeProps } from '../contracts'
import type { KidsCourse } from '../../contracts'
import { KIDS_COURSES } from '@/app/kids/_data/catalog'

const HANGUL = /[ㄱ-ㆎ가-힣]/

/** 시범 코스: 첫 발행 코스에 활동을 더해 돌 다섯 + 책 한 권이 되게 한다 */
function fixtureCourse(): KidsCourse {
  const base = KIDS_COURSES[0]
  const book = base.activities.find(activity => activity.kind === 'book')!
  const others = base.activities.filter(activity => activity.kind !== 'book')
  const extra = KIDS_COURSES[1].activities.filter(activity => activity.kind !== 'book')
  const stones = [...others, ...extra].slice(0, 5).map((activity, i) => ({ ...activity, id: `${activity.id}-s${i}` }))
  return { ...base, activities: [...stones, book] }
}

function props(over: Partial<PaperHomeProps> = {}): PaperHomeProps {
  return {
    course: fixtureCourse(), cursor: 2, complete: false, stars: 1, startHref: '/kids/course', onBlocked: vi.fn(),
    todayBookCover: '/kids/media/cover.webp', onTodayBook: vi.fn(), onBooks: vi.fn(), onPlay: vi.fn(), onMe: vi.fn(), onMap: vi.fn(),
    onAdult: vi.fn(), shopOpen: false, onShop: null, play: vi.fn(), playingAudio: null, ...over,
  }
}

function render(p: PaperHomeProps): HTMLElement {
  const host = document.createElement('div')
  host.innerHTML = renderToStaticMarkup(<PaperHome {...p} />)
  return host
}

/** 보이는 글 — 화면 읽기 전용(.pc-sr)·SVG 제목은 빼고 */
function visibleText(host: HTMLElement): string {
  const clone = host.cloneNode(true) as HTMLElement
  clone.querySelectorAll('.pc-sr, title').forEach(el => el.remove())
  return clone.textContent ?? ''
}

describe('PaperHome', () => {
  it('lays one stepping stone per non-book activity and ends the path with one book', () => {
    const host = render(props())
    expect(host.querySelectorAll('.ph-stone')).toHaveLength(5)
    expect(host.querySelectorAll('.ph-bookspot')).toHaveLength(1)
    expect(host.querySelectorAll('.ph-stone[data-done]')).toHaveLength(2)
    expect(host.querySelectorAll('.ph-stone-flower')).toHaveLength(2)
    expect(host.querySelectorAll('[aria-current=step]')).toHaveLength(1)
    expect(host.querySelector('[aria-current=step] .pc-glint')).not.toBeNull()
    expect(host.querySelector('.ph-tbook-cover img')).not.toBeNull()
  })

  it('starts from Pip on the glowing stone through the start link — no separate play button', () => {
    const host = render(props())
    const starts = host.querySelectorAll('[data-destination=start]')
    expect(starts).toHaveLength(1)
    expect(starts[0].tagName).toBe('A')
    expect(starts[0].getAttribute('href')).toBe('/kids/course')
    expect(starts[0].querySelector('[data-papercut-art=PipFigure]')).not.toBeNull()
    expect(starts[0].querySelector('.pc-glint')).not.toBeNull()
  })

  it('turns Pip into a blocked button when the course cannot start', () => {
    const host = render(props({ startHref: null }))
    const start = host.querySelector('[data-destination=start]')
    expect(start?.tagName).toBe('BUTTON')
    expect(host.querySelector('a[data-destination=start]')).toBeNull()
  })

  it('keeps at most nine tappable things, even with the shop open and the book current', () => {
    for (const p of [props(), props({ shopOpen: true, onShop: vi.fn(), complete: true, cursor: 6, stars: 3 }), props({ cursor: 5 })]) {
      const host = render(p)
      const tappables = host.querySelectorAll('a, button, [tabindex]')
      expect(tappables.length).toBeLessThanOrEqual(9)
      expect(tappables.length).toBeGreaterThanOrEqual(6)
    }
  })

  it('shows the shop stall only when the shop is open', () => {
    expect(render(props()).querySelector('[data-destination=shop]')).toBeNull()
    expect(render(props({ shopOpen: true, onShop: vi.fn() })).querySelector('[data-destination=shop]')).not.toBeNull()
  })

  it('keeps pond and boat as reacting pictures when play or map are missing', () => {
    const host = render(props({ onPlay: null, onMap: null }))
    expect(host.querySelector('[data-destination=play]')).toBeNull()
    expect(host.querySelector('[data-destination=map]')).toBeNull()
    expect(host.querySelector('[data-react=pond]')).not.toBeNull()
    expect(host.querySelector('[data-react=boat]')).not.toBeNull()
  })

  it('draws today stars as paper stars with empty outlines and no numerals', () => {
    const host = render(props({ stars: 2 }))
    expect(host.querySelectorAll('.ph-star [data-papercut-art=PaperStar]')).toHaveLength(2)
    expect(host.querySelectorAll('.ph-star [data-papercut-art=EmptyStar]')).toHaveLength(1)
    expect(visibleText(host)).not.toMatch(/\d/)
  })

  it('uses no lucide icons and no visible Korean', () => {
    const host = render(props({ shopOpen: true, onShop: vi.fn() }))
    expect(host.querySelectorAll('svg.lucide')).toHaveLength(0)
    expect(visibleText(host)).not.toMatch(HANGUL)
  })

  it('lets every visible scenery picture react', () => {
    const host = render(props())
    for (const name of ['sun', 'cloud', 'sea', 'ground', 'grass', 'flower', 'star', 'stone', 'hill']) expect(host.querySelector(`[data-react=${name}]`)).not.toBeNull()
  })

  it('maps activity kinds to their stone objects and walks the path up to the right', () => {
    expect(stoneThing('listen')).toBe('listen')
    expect(stoneThing('initial')).toBe('sound')
    expect(stoneThing('trace')).toBe('write')
    expect(stoneThing('repeat')).toBe('speak')
    expect(stoneThing('read-alone')).toBe('read')
    expect(stoneThing('picture-card')).toBe('flower')
    const a = pathPoint(0), b = pathPoint(1)
    expect(b.x).toBeGreaterThan(a.x)
    expect(b.y).toBeGreaterThan(a.y)
  })

  it('lets Pip listen and the current object send sound arcs while audio plays', () => {
    const quiet = render(props())
    expect(quiet.querySelector('[data-pip-pose]')?.getAttribute('data-pip-pose')).toBe('point')
    expect(quiet.querySelectorAll('.ph-arcs')).toHaveLength(0)
    const host = render(props({ playingAudio: '/kids/media/welcome.wav' }))
    expect(host.querySelector('[data-pip-pose]')?.getAttribute('data-pip-pose')).toBe('listen')
    expect(host.querySelectorAll('[aria-current=step] .ph-arcs')).toHaveLength(1)
  })

  it('stands the today book slightly open with page edges, marked as a real book', () => {
    const book = render(props()).querySelector('[data-papercut-book]')
    expect(book?.querySelectorAll('.ph-tbook-page')).toHaveLength(3)
    expect(book?.querySelector('.ph-tbook-cover img')).not.toBeNull()
  })

  it('never stands the same object twice on the path', () => {
    const things = pathThings(['listen', 'listen-find', 'initial', 'trace', 'repeat'])
    expect(things.map(t => t.thing)).toEqual(['listen', 'flower', 'sound', 'write', 'speak'])
    const host = render(props())
    const arts = [...host.querySelectorAll('.ph-stone-thing > svg')].map(svg => `${svg.getAttribute('data-papercut-art')}`)
    expect(new Set(arts).size).toBe(arts.length)
  })

  it('puts the current stone in the middle of the left third and makes it the biggest', () => {
    const spots = stoneSpots(5, 2)
    expect(spots[2]).toMatchObject({ x: 18, y: 30 })
    expect(spots[2].scale).toBeGreaterThan(Math.max(...spots.filter((_, i) => i !== 2).map(s => s.scale)))
    expect(spots[0].x).toBeLessThan(spots[2].x)
    expect(spots[4].x).toBeGreaterThan(spots[3].x)
    const host = render(props())
    expect(host.querySelector('[aria-current=step] .ph-ring')).not.toBeNull()
  })

  it('tags all three places the same way and keeps small creatures in the grass', () => {
    const host = render(props({ onPlay: null }))
    expect(host.querySelectorAll('.ph-critter')).toHaveLength(2)
    expect(host.querySelectorAll('[data-react=snail], [data-react=butterfly]')).toHaveLength(2)
    expect(host.querySelector('[data-react=frog], [data-react=shell], [data-react=bush]')).toBeNull()
    expect(host.querySelectorAll('.ph-critter button, .ph-critter a')).toHaveLength(0)
  })

  it('opens the today book visibly before going in', () => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    vi.useFakeTimers()
    const onTodayBook = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    act(() => root.render(<PaperHome {...props({ onTodayBook })} />))
    const button = host.querySelector<HTMLButtonElement>('[data-destination=today-book-scene]')!
    act(() => { button.click() })
    expect(host.querySelector('[data-destination=today-book-scene] .ph-book')?.hasAttribute('data-open')).toBe(true)
    act(() => { vi.advanceTimersByTime(400) })
    expect(onTodayBook).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(400) })
    expect(onTodayBook).toHaveBeenCalledTimes(1)
    act(() => root.unmount())
    host.remove()
    vi.useRealTimers()
  })

  it('gives the first spread cut-paper pictures and the current stone a paper halo, not a dashed ring', () => {
    const host = render(props())
    expect(host.querySelector('.ph-tbook-page-3 .ph-spread')).not.toBeNull()
    expect(host.querySelector('.ph-tbook-inside .ph-spread')).not.toBeNull()
    expect(host.querySelector('.ph-tbook-front img')).not.toBeNull()
    const ring = host.querySelector('[aria-current=step] .ph-ring')!
    expect(ring.querySelector('[stroke-dasharray]')).toBeNull()
    expect(ring.querySelectorAll('path[fill="var(--pc-paper)"]')).toHaveLength(2)
  })

  it('answers each scenery object with its own motion', () => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    act(() => root.render(<PaperHome {...props({ onPlay: null })} />))
    const expected: Record<string, string> = { sun: 'ph-r-sun', snail: 'ph-r-snail', butterfly: 'ph-r-fly', cloud: 'ph-r-drift', star: 'ph-r-twinkle', grass: 'ph-r-bend', pond: 'ph-r-ripple' }
    for (const [kind, cls] of Object.entries(expected)) {
      const el = host.querySelector<HTMLElement>(`[data-react=${kind}]`)!
      act(() => { el.click() })
      expect(el.classList.contains(cls)).toBe(true)
    }
    expect(host.querySelector('[data-destination=me] .ph-door-panel')).not.toBeNull()
    act(() => root.unmount())
    host.remove()
  })

  it('renders a closed book and a waiting Pip without a course', () => {
    const host = render(props({ course: null, cursor: 0, startHref: null, todayBookCover: null }))
    expect(host.querySelectorAll('.ph-stone')).toHaveLength(0)
    expect(host.querySelector('.ph-tbook-cover img')).toBeNull()
    expect(host.querySelector('[data-destination=start]')?.tagName).toBe('BUTTON')
  })
})
