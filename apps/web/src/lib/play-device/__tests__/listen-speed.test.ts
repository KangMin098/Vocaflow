// apps/web/src/lib/play-device/__tests__/listen-speed.test.ts
// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { AGAIN_RATE, isListenSlow, listenRate, LISTEN_SLOW_KEY, setListenSlow, SLOW_RATE } from '../listen-speed'

describe('turtle listening', () => {
  it('hearing the same sound again plays it a little slower; a new sound is normal speed', () => {
    expect(listenRate('/a.mp3', null, false)).toBe(1)
    expect(listenRate('/a.mp3', '/a.mp3', false)).toBe(AGAIN_RATE)
    expect(listenRate('/b.mp3', '/a.mp3', false)).toBe(1)
  })
  it('the turtle switch makes every sound slow and is remembered on the device', () => {
    setListenSlow(true)
    expect(isListenSlow()).toBe(true)
    expect(localStorage.getItem(LISTEN_SLOW_KEY)).toBe('1')
    expect(listenRate('/b.mp3', null, isListenSlow())).toBe(SLOW_RATE)
    setListenSlow(false)
    expect(localStorage.getItem(LISTEN_SLOW_KEY)).toBeNull()
  })
})
