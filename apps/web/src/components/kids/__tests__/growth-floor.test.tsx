// apps/web/src/components/kids/__tests__/growth-floor.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { growthFloorKey, useGrowthFloor, type GrowthFloorDeps } from '../useGrowthFloor'
import { ladder, type PlayGrowth } from '@/lib/play-content/growth'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); localStorage.clear() })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const growth = (learned: number, known: number, learnedWords: string[], over: Partial<PlayGrowth> = {}): PlayGrowth => ({
  skills: { listen: { total: 0, today: 0, week: 0 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known, learned, fading: Math.max(0, learned - known), met: learned, ...ladder(learned) }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, learnedWords, ...over,
})

function Probe({ growth, childId, deps }: { growth: PlayGrowth | null; childId?: string; deps?: GrowthFloorDeps }) {
  const shown = useGrowthFloor(growth, childId, deps)
  return <p data-learned={shown?.words.learned ?? 'none'} data-fading={shown?.words.fading ?? 'none'} data-next={shown?.words.next ?? 'none'}>{shown?.learnedWords?.join(',') ?? ''}</p>
}
const read = () => { const p = host.querySelector('p')!; return { learned: p.dataset.learned, fading: p.dataset.fading, next: p.dataset.next, words: p.textContent } }
const stored = (childId: string) => JSON.parse(localStorage.getItem(growthFloorKey(childId)) ?? 'null')

describe('useGrowthFloor', () => {
  // 서버 렌더(window 없음)에서는 효과가 돌지 않아 서버 값 그대로다 — 저장소는 마운트 뒤 칠하기 전(useLayoutEffect)에만 읽는다.
  it('stores the floor after mount and shows the server value when there is no floor yet', async () => {
    await act(async () => root.render(<Probe growth={growth(5, 5, ['a', 'b'])} childId="c1" />))
    expect(read()).toMatchObject({ learned: '5', words: 'a,b' })
    expect(stored('c1')).toEqual({ v: 1, learned: 5, words: ['a', 'b'] })
  })
  it('never shows fewer learned words than this device has seen, and never lowers the floor', async () => {
    localStorage.setItem(growthFloorKey('c1'), JSON.stringify({ v: 1, learned: 12, words: ['a', 'c'] }))
    await act(async () => root.render(<Probe growth={growth(8, 6, ['a', 'b'], { degraded: { missing: 3 } })} childId="c1" />))
    expect(read()).toEqual({ learned: '12', fading: '6', next: '30', words: 'a,b,c' })
    expect(stored('c1')).toEqual({ v: 1, learned: 12, words: ['a', 'b', 'c'] })
    await act(async () => root.render(<Probe growth={growth(30, 30, ['a', 'b', 'c', 'd'])} childId="c1" />))
    expect(read()).toMatchObject({ learned: '30', fading: '0', next: '60' })
    expect(stored('c1').learned).toBe(30)
    await act(async () => root.render(<Probe growth={growth(4, 4, ['a'])} childId="c1" />))
    expect(read().learned).toBe('30')
    expect(stored('c1').learned).toBe(30)
  })
  it('keeps floors per child', async () => {
    localStorage.setItem(growthFloorKey('c1'), JSON.stringify({ v: 1, learned: 40, words: [] }))
    await act(async () => root.render(<Probe growth={growth(3, 3, ['a'])} childId="c2" />))
    expect(read().learned).toBe('3')
    expect(stored('c2')).toEqual({ v: 1, learned: 3, words: ['a'] })
  })
  it('falls back to the server value when storage fails, and passes null / guest through', async () => {
    const broken: GrowthFloorDeps = { storage: { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } } }
    await act(async () => root.render(<Probe growth={growth(6, 6, ['a'])} childId="c1" deps={broken} />))
    expect(read().learned).toBe('6')
    const noWrite: GrowthFloorDeps = { storage: { getItem: () => JSON.stringify({ v: 1, learned: 9, words: [] }), setItem: () => { throw new Error('quota') } } }
    await act(async () => root.render(<Probe growth={growth(6, 6, ['a'])} childId="c1" deps={noWrite} />))
    expect(read().learned).toBe('9')
    await act(async () => root.render(<Probe growth={null} childId="c1" />))
    expect(read().learned).toBe('none')
    await act(async () => root.render(<Probe growth={growth(2, 2, ['a'])} />))
    expect(read().learned).toBe('2')
  })
  it('ignores a corrupt stored value and rewrites it', async () => {
    localStorage.setItem(growthFloorKey('c1'), '{not json')
    await act(async () => root.render(<Probe growth={growth(3, 3, ['a'])} childId="c1" />))
    expect(read().learned).toBe('3')
    expect(stored('c1')).toEqual({ v: 1, learned: 3, words: ['a'] })
  })
})
