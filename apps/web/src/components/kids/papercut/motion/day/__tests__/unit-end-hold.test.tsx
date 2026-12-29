// apps/web/src/components/kids/papercut/motion/day/__tests__/unit-end-hold.test.tsx
// @vitest-environment happy-dom
// 26차 /dev/play-day: 앞 종이 장면(마지막 활동 · 한 번 더)의 붙잡기가 깃발 틀 위에 남아 깃발을 가렸다.
// 깃발이 준비되면 그 틀로 붙잡기를 걷는다(releaseHold) · 준비되기 전에는 걷지 않는다(빈 바탕이 보이지 않게).
import React, { act, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { endsUnit } from '../unit-end'

const mocks = vi.hoisted(() => ({ release: vi.fn(), ready: true, length: null as string | null }))
vi.mock('../../../game-art/hold', () => ({ releaseHold: mocks.release }))
vi.mock('@/components/kids/useKidsAudio', () => ({ useKidsAudio: () => ({ play: vi.fn(() => Promise.resolve()) }) }))
vi.mock('next/dynamic', () => ({
  default: () => function FlagStub({ onReady, length }: { onReady: () => void; length: string }) {
    mocks.length = length
    useEffect(() => { if (mocks.ready) onReady() }, [onReady])
    return <i data-flag-stub="" />
  },
}))
import { UnitEndGate } from '../UnitEndGate'

const last = buildIslandOne().courses.find(endsUnit)!
let root: Root, host: HTMLElement
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; mocks.release.mockClear(); host = document.body.appendChild(document.createElement('div')); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

async function open(short = false) {
  await act(async () => root.render(<UnitEndGate course={last} enabled={true} short={short}><b data-complete="" /></UnitEndGate>))
  // 표·그림 목록을 불러오는 동적 import 가 끝날 때까지
  for (let i = 0; i < 20 && !host.querySelector('[data-flag-stub]'); i++) await act(async () => { await new Promise(r => setTimeout(r, 20)) })
}

describe('유닛 깃발 — 앞 장면 붙잡기를 걷는다', () => {
  it('깃발이 준비되면 깃발 틀로 걷는다', async () => {
    mocks.ready = true
    await open()
    expect(host.querySelector('[data-flag-stub]')).not.toBeNull()
    expect(mocks.release).toHaveBeenCalledTimes(1)
    expect(mocks.release.mock.calls[0][0]).toBe(host.querySelector('[data-unit-end]'))
  })
  it('준비되기 전에는 걷지 않는다', async () => {
    mocks.ready = false
    await open()
    expect(host.querySelector('[data-flag-stub]')).not.toBeNull()
    expect(mocks.release).not.toHaveBeenCalled()
  })
})

describe('이야기가 나오는 날(M5) — 짧은 판', () => {
  it('short 면 늘 짧은 판이고 하루 한 번 길게 기록을 쓰지 않는다', async () => {
    localStorage.clear(); mocks.ready = true
    await open(true)
    expect(mocks.length).toBe('short')
    expect(localStorage.getItem('everyen-play-unit-flag-day')).toBeNull()
  })
  it('아니면 그날 첫 유닛 마침은 길게', async () => {
    localStorage.clear(); mocks.ready = true
    await open(false)
    expect(mocks.length).toBe('full')
  })
})
