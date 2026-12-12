// apps/web/src/lib/play-device/__tests__/play-device.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { configureHaptics, haptic, HAPTIC, hapticsEnabled, hapticsSupported, setHapticsEnabled } from '../haptics'
import { useStayAwake } from '../stay-awake'

describe('play haptics', () => {
  beforeEach(() => { localStorage.clear(); configureHaptics(null) })
  afterEach(() => configureHaptics(null))

  it('every pattern is short so it never drags past the sound', () => {
    for (const pattern of Object.values(HAPTIC)) expect(pattern!.reduce((sum, ms) => sum + ms, 0)).toBeLessThanOrEqual(300)
  })
  it('native driver wins over the web vibrate; guardian off silences both', () => {
    const native = vi.fn()
    configureHaptics(native)
    expect(hapticsSupported()).toBe(true)
    haptic('correct')
    expect(native).toHaveBeenCalledWith(HAPTIC.correct)
    expect(setHapticsEnabled(false)).toBe(true)
    expect(hapticsEnabled()).toBe(false)
    haptic('finish')
    expect(native).toHaveBeenCalledTimes(1)
  })
  it('sounds without a feel (hint) and devices without vibration stay silent', () => {
    const native = vi.fn()
    configureHaptics(native)
    haptic('hint')
    expect(native).not.toHaveBeenCalled()
    configureHaptics(() => { throw new Error('blocked') })
    expect(() => haptic('tap')).not.toThrow()
  })
})

describe('stay awake while listening', () => {
  it('holds the screen lock only while active and releases it after', async () => {
    const release = vi.fn(async () => {})
    const request = vi.fn(async () => ({ release }))
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
    function Probe({ on }: { on: boolean }) { useStayAwake(on); return null }
    const host = document.createElement('div')
    const root = createRoot(host)
    await act(async () => root.render(<Probe on={false} />))
    expect(request).not.toHaveBeenCalled()
    await act(async () => root.render(<Probe on />))
    expect(request).toHaveBeenCalledWith('screen')
    await act(async () => root.render(<Probe on={false} />))
    expect(release).toHaveBeenCalled()
    await act(async () => root.unmount())
  })
})
