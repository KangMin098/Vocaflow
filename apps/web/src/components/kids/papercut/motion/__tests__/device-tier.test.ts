// apps/web/src/components/kids/papercut/motion/__tests__/device-tier.test.ts
// @vitest-environment happy-dom
// 기기 움직임 단계 — 첫 장면 프레임으로 느린 기기를 가르고, 느리면 바다 → 섬을 짧게 넘어간다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DIVE_LOW_MS, DIVE_NORMAL_MS, LONG_COUNT, SAMPLE_MS, tierOf } from '../device-tier'

const frames = (n: number, ms: number) => Array.from({ length: n }, () => ms)

describe('tierOf', () => {
  it('60fps 고르게 → normal', () => {
    const r = tierOf(frames(90, 16.7), SAMPLE_MS)
    expect(r.tier).toBe('normal')
    expect(r.fps).toBe(60)
    expect(r.long).toBe(0)
  })

  it('평균이 40fps 미만이면 low', () => {
    expect(tierOf(frames(50, 30), SAMPLE_MS).tier).toBe('low')
  })

  it('평균은 괜찮아도 50ms 넘는 프레임이 넉 장 이상이면 low', () => {
    const dts = [...frames(70, 16.7), ...frames(LONG_COUNT, 80)]
    const r = tierOf(dts, SAMPLE_MS)
    expect(r.fps).toBeGreaterThanOrEqual(40)
    expect(r.long).toBe(LONG_COUNT)
    expect(r.tier).toBe('low')
  })

  it('긴 프레임 세 장까지는 normal', () => {
    expect(tierOf([...frames(80, 16.7), ...frames(LONG_COUNT - 1, 80)], SAMPLE_MS).tier).toBe('normal')
  })
})

describe('sampleMotionTier · diveMs', () => {
  beforeEach(() => { vi.resetModules(); delete document.documentElement.dataset.motionTier; delete window.__pcTier })
  afterEach(() => { window.history.replaceState(null, '', '/') })

  it('재기 전에는 normal 시간', async () => {
    const { diveMs } = await import('../device-tier')
    expect(diveMs()).toBe(DIVE_NORMAL_MS)
  })

  it('주소로 low 를 고정하면 짧게 넘어간다', async () => {
    window.history.replaceState(null, '', '/?play_motion_tier=low')
    const { sampleMotionTier, diveMs, motionTier } = await import('../device-tier')
    sampleMotionTier()
    expect(motionTier()).toBe('low')
    expect(document.documentElement.dataset.motionTier).toBe('low')
    expect(window.__pcTier?.forced).toBe(true)
    expect(diveMs()).toBe(DIVE_LOW_MS)
  })

  it('rAF 프레임을 재서 단계를 적는다(페이지마다 한 번)', async () => {
    const cbs: FrameRequestCallback[] = []
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { cbs.push(cb); return cbs.length })
    const { sampleMotionTier, motionTier } = await import('../device-tier')
    sampleMotionTier()
    sampleMotionTier()
    expect(cbs).toHaveLength(1)
    // 33ms 간격(약 30fps) — 느린 기기
    let t = 1000
    while (cbs.length) { const cb = cbs.shift()!; cb(t); t += 33 }
    expect(motionTier()).toBe('low')
    expect(window.__pcTier?.forced).toBe(false)
    expect(window.__pcTier?.frames).toBeGreaterThan(40)
    raf.mockRestore()
  })
})
