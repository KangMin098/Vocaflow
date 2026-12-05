// @vitest-environment happy-dom
// apps/web/src/components/csat/bundle/__tests__/beat-cue.test.tsx
//
// 박자와 큐 맞춤(지시문 9 §3) — 마지막 박자는 마지막 큐가 시작될 때, 건너뛴 박자는 500ms 간격으로 차례로.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { beatOfCue, STEP_MS, useSteppedBeat } from '../Scenes'

describe('beatOfCue', () => {
  const run = (total: number, beats: number) => Array.from({ length: total }, (_, i) => beatOfCue(i, total, beats))
  it.each([
    [1, 3, [3]],
    [2, 3, [1, 3]],
    [4, 3, [1, 1, 2, 3]],
    [5, 3, [1, 1, 2, 2, 3]],
    [1, 4, [4]],
    [2, 4, [1, 4]],
    [4, 4, [1, 2, 3, 4]],
    [5, 4, [1, 1, 2, 3, 4]],
  ])('큐 %i · 박자 %i', (total, beats, want) => {
    const got = run(total, beats)
    expect(got).toEqual(want)
    // 마지막 큐에서만 마지막 박자 · 줄지 않는다
    expect(got.indexOf(beats)).toBe(total - 1)
    got.slice(1).forEach((b, i) => expect(b).toBeGreaterThanOrEqual(got[i]))
  })
})

describe('useSteppedBeat', () => {
  afterEach(() => {
    vi.useRealTimers()
  })
  it('0 → 4 로 건너뛰면 한 칸씩 STEP_MS 간격으로 지난다', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-05T00:00:00Z'))
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    const seen: (number | null)[] = []
    function Probe({ t }: { t: number | null }) {
      const b = useSteppedBeat(t)
      seen.push(b)
      return null
    }
    const root = createRoot(document.createElement('div'))
    act(() => root.render(<Probe t={0} />))
    act(() => root.render(<Probe t={4} />))
    act(() => void vi.advanceTimersByTime(0))
    expect(seen.at(-1)).toBe(1)
    act(() => void vi.advanceTimersByTime(STEP_MS - 1))
    expect(seen.at(-1)).toBe(1)
    act(() => void vi.advanceTimersByTime(1))
    expect(seen.at(-1)).toBe(2)
    act(() => void vi.advanceTimersByTime(STEP_MS))
    expect(seen.at(-1)).toBe(3)
    act(() => void vi.advanceTimersByTime(STEP_MS))
    expect(seen.at(-1)).toBe(4)
    expect(new Set(seen.filter((x) => x != null))).toEqual(new Set([0, 1, 2, 3, 4]))
    act(() => root.render(<Probe t={null} />))
    expect(seen.at(-1)).toBeNull()
    act(() => root.unmount())
  })
})
