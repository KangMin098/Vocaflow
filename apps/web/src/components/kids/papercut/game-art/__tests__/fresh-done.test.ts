// apps/web/src/components/kids/papercut/game-art/__tests__/fresh-done.test.ts
// 섬 1 마침 연출 — 지난번 본 뒤 새로 마친 자리만 꽃 피우고, 그 때문에 다 찬 구역의 문만 연다. 처음 보는 기기는 아무것도 터뜨리지 않는다.
import { describe, expect, it } from 'vitest'
import { freshlyDone, type IslandNode } from '../GameMap'

const nodes = (doneUpTo: number): IslandNode[] =>
  Array.from({ length: 30 }, (_, i) => ({ id: `u${i}`, name: `u${i}`, level: Math.floor(i / 6), index: i % 6, state: i < doneUpTo ? 'done' : i === doneUpTo ? 'now' : 'next', seed: i }))

describe('freshlyDone', () => {
  it('celebrates nothing on a device that has never seen the map', () => {
    expect(freshlyDone(nodes(8), null)).toEqual({ bloom: [], gates: [] })
  })
  it('blooms only spots passed since last seen', () => {
    const seen = new Set(nodes(3).filter(n => n.state === 'done').map(n => n.id))
    expect(freshlyDone(nodes(4), seen)).toEqual({ bloom: ['u3'], gates: [] })
  })
  it('opens the gate when the sixth spot of a zone is newly passed', () => {
    const seen = new Set(nodes(5).filter(n => n.state === 'done').map(n => n.id))
    expect(freshlyDone(nodes(6), seen)).toEqual({ bloom: ['u5'], gates: [0] })
  })
  it('does not reopen a gate already seen open, and caps blooms at two', () => {
    const seen = new Set(nodes(6).filter(n => n.state === 'done').map(n => n.id))
    expect(freshlyDone(nodes(10), seen)).toEqual({ bloom: ['u8', 'u9'], gates: [] })
  })
})

describe('freshlyOpened (sea)', () => {
  it('opens nothing on a new device or when nothing changed', async () => {
    const { freshlyOpened } = await import('../GameMap')
    expect(freshlyOpened([true, false, false], null)).toBeNull()
    expect(freshlyOpened([true, false, false], 1)).toBeNull()
  })
  it('opens the newest ready island once', async () => {
    const { freshlyOpened } = await import('../GameMap')
    expect(freshlyOpened([true, true, false], 1)).toBe(1)
  })
  it('keeps the island-open CSS inside the timeline (≤ 6s, ends at final cue)', async () => {
    const { readFileSync } = await import('node:fs')
    const path = await import('node:path')
    const { ISLAND_OPEN } = await import('../../motion/timelines')
    const css = readFileSync(path.join(__dirname, '../game-map.css'), 'utf8')
    const cam = Number(/gm-sea-camera\[data-opening\] \{ animation: gm-open-cam ([\d.]+)s/.exec(css)?.[1])
    const final = ISLAND_OPEN.cues.find(c => c.id === 'final:open')!.at
    expect(cam).toBe(final)
    const rise = /gm-island\[data-opening\] \.gm-island-art \{ animation: gm-open-rise ([\d.]+)s [^;]* ([\d.]+)s both/.exec(css)
    expect(Number(rise?.[1]) + Number(rise?.[2])).toBeLessThanOrEqual(final)
    expect(ISLAND_OPEN.length).toBeLessThanOrEqual(6)
  })
})

describe('yesterday flowers (continuity memory)', () => {
  it('shows nothing on a fresh device and records only new spots per day', async () => {
    const { recordDay, lastDayBlooms } = await import('../GameMap')
    expect(lastDayBlooms({}, '2026-12-22')).toEqual([])
    let log = recordDay({}, '2026-12-20', ['u0', 'u1'])
    log = recordDay(log, '2026-12-21', ['u0', 'u1', 'u2', 'u3'])
    expect(log['2026-12-21']).toEqual(['u2', 'u3'])
    expect(lastDayBlooms(log, '2026-12-22')).toEqual(['u2', 'u3'])
    // 오늘 다시 열어도 오늘 것은 어제 꽃이 아니다
    log = recordDay(log, '2026-12-22', ['u0', 'u1', 'u2', 'u3', 'u4'])
    expect(lastDayBlooms(log, '2026-12-22')).toEqual(['u2', 'u3'])
  })
  it('skips days with nothing finished and keeps 14 days', async () => {
    const { recordDay, lastDayBlooms } = await import('../GameMap')
    let log = recordDay({}, '2026-12-01', ['a'])
    log = recordDay(log, '2026-12-02', ['a'])
    expect(lastDayBlooms(log, '2026-12-03')).toEqual(['a'])
    for (let d = 3; d <= 20; d++) log = recordDay(log, `2026-12-${String(d).padStart(2, '0')}`, ['a'])
    expect(Object.keys(log)).toHaveLength(14)
  })
})
