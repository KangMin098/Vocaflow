// apps/web/src/lib/play-content/__tests__/ambience.test.ts
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ ctx: null as unknown, level: 'on' as 'on' | 'soft' | 'off', speaking: false }))
vi.mock('../sfx', () => ({
  sfxContext: () => state.ctx,
  sfxLevel: () => state.level,
  speechPlaying: () => state.speaking,
}))

import { AMBIENCE_LEVEL, AMBIENCE_OVERLAP, ambienceGain, ambienceUrl, nextLoop, startAmbience, type AmbienceKind } from '../ambience'

const KINDS: AmbienceKind[] = ['meadow', 'hearth']

describe('장면 환경음 규칙', () => {
  it('켜기에서만 아주 작게 깔리고, 말소리 중에는 더 낮아지며, 작게·끄기에서는 꺼진다', () => {
    expect(ambienceGain('on', false)).toBe(AMBIENCE_LEVEL)
    expect(ambienceGain('on', false)).toBeLessThanOrEqual(0.2)
    expect(ambienceGain('on', true)).toBeLessThan(ambienceGain('on', false) * 0.2)
    expect(ambienceGain('soft', false)).toBe(0)
    expect(ambienceGain('off', false)).toBe(0)
  })

  it('고리는 1.5초 앞에서 예약하고 1초씩 겹쳐 이어지며, 지난 시각이면 바로 다음 순간부터 시작한다', () => {
    expect(nextLoop(0, 10, 16)).toBeNull()
    expect(nextLoop(9, 10, 16)).toEqual({ at: 10, due: 10 + 16 - AMBIENCE_OVERLAP })
    const late = nextLoop(40, 10, 16)!
    expect(late.at).toBeCloseTo(40.05, 5)
    expect(nextLoop(0, 0, 1.5)).toBeNull()
  })

  it('파일이 있고 원장(자체 합성·해시)과 일치한다', () => {
    const dir = join(__dirname, '../../../../public/audio/play-ambience')
    const ledger = JSON.parse(readFileSync(join(dir, 'LEDGER.json'), 'utf8')) as { entries: { file: string; license: string; processed_sha256: string; seconds: number }[] }
    for (const kind of KINDS) {
      const file = ambienceUrl(kind).split('/').pop()!
      expect(existsSync(join(dir, file)), file).toBe(true)
      const entry = ledger.entries.find(e => e.file === file)
      expect(entry?.license, file).toMatch(/no third-party/)
      expect(entry?.seconds).toBeGreaterThan(AMBIENCE_OVERLAP * 2)
      expect(entry?.processed_sha256).toBe(createHash('sha256').update(readFileSync(join(dir, file))).digest('hex'))
    }
  })
})

describe('장면 환경음 재생', () => {
  afterEach(() => { vi.useRealTimers(); state.ctx = null; state.level = 'on'; state.speaking = false; vi.unstubAllGlobals() })

  function fakeContext(running: boolean) {
    const started: number[] = []
    const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() })
    const node = () => ({ gain: param(), connect: vi.fn(function (this: unknown, next: unknown) { return next }) })
    const ctx = {
      state: running ? 'running' : 'suspended', currentTime: 3, destination: {},
      resume: vi.fn(), createGain: vi.fn(node),
      createBufferSource: vi.fn(() => ({ buffer: null, connect: vi.fn((next: unknown) => next), start: vi.fn((at: number) => started.push(at)), stop: vi.fn(), onended: null })),
      decodeAudioData: vi.fn(async () => ({ duration: 16 })),
    }
    return { ctx, started }
  }

  it('첫 입력 전(장치 멈춤)에는 깨우지도 재생하지도 않고, 장치가 깨어나면 고리를 시작한다', async () => {
    vi.useFakeTimers(); vi.stubGlobal('window', globalThis)
    const { ctx, started } = fakeContext(false)
    state.ctx = ctx
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })))
    const stop = startAmbience('meadow')
    await vi.advanceTimersByTimeAsync(1200)
    expect(ctx.resume).not.toHaveBeenCalled()
    expect(started).toHaveLength(0)
    ctx.state = 'running'
    await vi.advanceTimersByTimeAsync(500)
    expect(started).toHaveLength(1)
    stop()
  })

  it('보호자 「작게」에서는 고리를 예약하지 않는다', async () => {
    vi.useFakeTimers(); vi.stubGlobal('window', globalThis)
    const { ctx, started } = fakeContext(true)
    state.ctx = ctx; state.level = 'soft'
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })))
    const stop = startAmbience('hearth')
    await vi.advanceTimersByTimeAsync(2000)
    expect(started).toHaveLength(0)
    stop()
  })
})
