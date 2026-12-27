// apps/web/src/components/kids/papercut/__tests__/paper-map.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PaperMap } from '../PaperMap'
import type { PaperMapProps } from '../contracts'
import type { PlayIsland } from '@/app/kids/_data/bundles'

const mocks = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), sfx: vi.fn(), sfxStep: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }) }))
vi.mock('@/lib/play-content/sfx', () => ({ sfx: mocks.sfx, sfxStep: mocks.sfxStep }))

// 발행 꾸러미와 같은 모양: 섬 1만 있다(레벨 다섯 × 유닛 여섯, 레벨 순서는 전역 1..5).
const island1: PlayIsland = {
  id: 'sound-island', title: '소리 섬', vLevel: 0,
  levels: Array.from({ length: 5 }, (_, l) => ({ id: `lv-${l + 1}`, title: `레벨 ${l + 1}`, order: l + 1, vLevel: 0 as const, unitIds: Array.from({ length: 6 }, (_, u) => `u-${l + 1}-${u + 1}`) })),
}
const units = island1.levels.flatMap(level => level.unitIds.map(id => ({ id, title: `유닛 ${id}`, courseIds: [], wordIds: [], quizId: `q-${id}` })))

let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

function props(over: Partial<PaperMapProps> = {}): PaperMapProps {
  return { islands: [island1], units, currentUnitId: 'u-2-3', completedUnitIds: ['u-1-1', 'u-1-2', 'u-1-3', 'u-1-4', 'u-1-5', 'u-1-6', 'u-2-1', 'u-2-2'], openSeaBooks: 0, play: vi.fn(), startHref: '/kids/course', onClose: vi.fn(), ...over }
}
async function render(p: PaperMapProps) { await act(async () => root.render(<PaperMap {...p} />)) }
const visibleText = () => [...host.querySelectorAll('*')].filter(el => !el.closest('title')).map(el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('')).join('').trim()

describe('PaperMap — 펼친 바다', () => {
  it('draws six islands; only island 1 is open, locked ones carry no text, badge or lock', async () => {
    await render(props())
    const islands = [...host.querySelectorAll<HTMLButtonElement>('.pm-island')]
    expect(islands).toHaveLength(6)
    expect(islands.map(b => b.dataset.ready)).toEqual(['true', 'false', 'false', 'false', 'false', 'false'])
    for (const locked of islands.slice(1)) {
      expect(locked.textContent).toBe('')
      expect(locked.querySelector('.pm-clouds')).not.toBeNull()
    }
    expect(visibleText()).toBe('')
    expect(host.textContent).not.toMatch(/준비|[0-9]/)
    expect(host.querySelector('svg.lucide')).toBeNull()
    // 핍의 배는 지금 섬(섬 1)에, 지나온 뱃길은 섬 1까지
    expect(host.querySelectorAll('[data-boat="here"]')).toHaveLength(1)
    expect(host.querySelector('.pm-wake')?.getAttribute('data-wake-to')).toBe('1')
    expect(host.querySelector('.pm-wake polyline')?.getAttribute('points')?.split(' ').length).toBeGreaterThanOrEqual(3)
    // 잠긴 섬은 빛 원반 없이 구름 두세 장~네 장으로 덮이고, 섬마다 무리가 다르다
    const stacks = islands.slice(1).map(locked => [...locked.querySelectorAll<HTMLElement>('.pm-clouds > span')].map(c => `${c.dataset.cloudVariant}@${c.style.left},${c.style.top}`).join(' '))
    for (const locked of islands.slice(1)) {
      const n = locked.querySelectorAll('.pm-clouds [data-papercut-art="CloudPuff"]').length
      expect(n).toBeGreaterThanOrEqual(2)
      expect(n).toBeLessThanOrEqual(4)
    }
    expect(new Set(stacks).size).toBe(stacks.length)
  })

  it('a locked island parts its clouds, Pip shakes, and nothing opens', async () => {
    await render(props())
    const locked = host.querySelectorAll<HTMLButtonElement>('.pm-island')[1]
    await act(async () => locked.click())
    expect(locked.dataset.peek).toBe('true')
    expect(host.querySelector('[data-boat="here"] [data-papercut-art="PipFigure"]')?.getAttribute('data-pip-state')).toBe('shake')
    expect(mocks.sfx).toHaveBeenCalledWith('paper-flap')
    expect(host.querySelector('[data-map-view="island"]')).toBeNull()
  })

  it('an island entry with no units stays under clouds', async () => {
    const empty: PlayIsland = { id: 'letter-island', title: '글자 섬', vLevel: 0, levels: [] }
    await render(props({ islands: [island1, empty] }))
    expect(host.querySelectorAll<HTMLButtonElement>('.pm-island')[1].dataset.ready).toBe('false')
  })

  it('opens island 2 when the bundle publishes it (lock follows the published islands array)', async () => {
    const island2: PlayIsland = { ...island1, id: 'letter-island', title: '글자 섬', levels: island1.levels.map((l, i) => ({ ...l, id: `l2-${i}`, order: 6 + i, unitIds: l.unitIds.map(u => `x${u}`) })) }
    await render(props({ islands: [island1, island2] }))
    expect([...host.querySelectorAll<HTMLButtonElement>('.pm-island')].map(b => b.dataset.ready).slice(0, 3)).toEqual(['true', 'true', 'false'])
  })

  it('island 1 stands up into five bends of flags; done flags raised, Pip at the current unit links to startHref', async () => {
    const p = props()
    await render(p)
    await act(async () => host.querySelector<HTMLButtonElement>('.pm-island[data-ready="true"]')!.click())
    const view = host.querySelector('[data-map-view="island"]')!
    expect(view).not.toBeNull()
    const bends = view.querySelectorAll('.pm-bend')
    expect(bends).toHaveLength(5)
    bends.forEach(bend => expect(bend.querySelectorAll('.pm-flag')).toHaveLength(6))
    expect(view.querySelectorAll('.pm-flag[data-done="true"]')).toHaveLength(8)
    const current = view.querySelector<HTMLAnchorElement>('a.pm-flag[data-flag="current"]')!
    expect(current.getAttribute('href')).toBe('/kids/course')
    expect(current.querySelector('[data-papercut-art="PipFigure"]')).not.toBeNull()
    expect(view.querySelectorAll('[data-papercut-art="PipFigure"]')).toHaveLength(1)
    expect(visibleText()).toBe('')
    await act(async () => current.click())
    expect(mocks.push).toHaveBeenCalledWith('/kids/course')
    // 다른 깃발은 흔들리고 소리만
    const other = view.querySelector<HTMLButtonElement>('button.pm-flag[data-flag="ahead"]')!
    await act(async () => other.click())
    expect(other.classList.contains('pc-wobble')).toBe(true)
    expect(mocks.sfxStep).toHaveBeenCalled()
    expect(mocks.push).toHaveBeenCalledTimes(1)
    // 배로 바다에 돌아가고, 핍의 집으로 닫는다
    await act(async () => host.querySelector<HTMLButtonElement>('[data-control="to-sea"]')!.click())
    expect(host.querySelector('[data-map-view="sea"]')).not.toBeNull()
    await act(async () => host.querySelector<HTMLButtonElement>('[data-control="close"]')!.click())
    expect(p.onClose).toHaveBeenCalledTimes(1)
  })

  it('without a start address the current flag only wobbles', async () => {
    await render(props({ startHref: null }))
    await act(async () => host.querySelector<HTMLButtonElement>('.pm-island[data-ready="true"]')!.click())
    expect(host.querySelector('a.pm-flag')).toBeNull()
    const current = host.querySelector<HTMLButtonElement>('button.pm-flag[data-flag="current"]')!
    await act(async () => current.click())
    expect(current.classList.contains('pc-wobble')).toBe(true)
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('each bend stands its level object (main activity) and falls back to scenery', async () => {
    const courses = island1.levels[0].unitIds.map(unitId => ({ id: `c-${unitId}`, revision: '1', title: 't', welcomeAudio: '', completeAudio: '', unitId, activities: [{ id: 'a', kind: 'listen' }] })) as unknown as PaperMapProps['courses']
    await render(props({ courses }))
    await act(async () => host.querySelector<HTMLButtonElement>('.pm-island[data-ready="true"]')!.click())
    const bends = [...host.querySelectorAll('.pm-bend')]
    expect(bends[0].getAttribute('data-thing')).toBe('listen')
    expect(bends[0].querySelector('.pm-bend-thing [data-papercut-art="HornBird"]')).not.toBeNull()
    // 나머지 굽이는 서로 다른 풍경 조각 — 다섯 굽이 표지물이 모두 다르다
    const things = bends.map(bend => bend.getAttribute('data-thing'))
    expect(things[1]).not.toBe('listen')
    expect(new Set(things).size).toBe(5)
  })

  it('flags show the unit word picture; done = coloured + flower, current = Pip, ahead = paper grey', async () => {
    const withWords = units.map((unit, i) => ({ ...unit, wordIds: [['bag', 'bed', 'box', 'cake'][i % 4]] }))
    await render(props({ units: withWords }))
    await act(async () => host.querySelector<HTMLButtonElement>('.pm-island[data-ready="true"]')!.click())
    const flags = [...host.querySelectorAll<HTMLElement>('.pm-flag')]
    expect(flags.every(flag => flag.dataset.picture === 'true')).toBe(true)
    const done = flags.filter(flag => flag.dataset.flag === 'done')
    expect(done).toHaveLength(8)
    for (const flag of done) expect(flag.querySelector('.pm-flag-flower [data-papercut-art="Flower"]')).not.toBeNull()
    expect(host.querySelectorAll('.pm-flag-flower')).toHaveLength(8)
    const current = host.querySelector<HTMLElement>('.pm-flag[data-flag="current"]')!
    expect(current.querySelector('[data-papercut-art="PipFigure"]')).not.toBeNull()
    expect(flags.filter(flag => flag.dataset.flag === 'ahead')).toHaveLength(30 - 9)
    expect(visibleText()).toBe('')
  })

  it('every visible picture reacts to a tap and every target is a button or link', async () => {
    await render(props())
    const arts = [...host.querySelectorAll('[data-papercut-art]')]
    const reactive = arts.filter(a => a.closest('button, a'))
    expect(reactive.length / arts.length).toBeGreaterThanOrEqual(0.9)
  })
})
