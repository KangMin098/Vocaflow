// apps/web/src/lib/play-content/__tests__/sfx.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SFX, voiceNotes, type Note, type SfxName } from '../sfx'

const VOICES = ['voice-sera', 'voice-jun', 'voice-mina', 'voice-doha', 'voice-ara', 'voice-rio'] as const satisfies readonly SfxName[]
const tonal = (notes: Note[]) => notes.filter(n => !n.noise)
const register = (name: SfxName) => { const t = tonal(SFX[name]); return t.reduce((sum, n) => sum + n.f, 0) / t.length }
const waveOf = (name: SfxName) => tonal(SFX[name])[0]!.wave ?? 'sine'
const vibOf = (name: SfxName) => tonal(SFX[name])[0]!.vib?.rate ?? 0

describe('richer synthesized sounds', () => {
  it('every note and voice layer stays short and quiet', () => {
    for (const notes of Object.values(SFX)) for (const n of notes) {
      expect(n.at + n.d).toBeLessThanOrEqual(0.7)
      expect(n.g ?? 0.07).toBeLessThanOrEqual(0.1)
      if (n.harm) expect(n.harm.g).toBeLessThan(1)
      if (n.env) expect(n.env.a + n.env.dcy).toBeLessThan(n.d)
    }
    for (const v of VOICES) for (const n of voiceNotes(v, 5)) { expect(n.at + n.d).toBeLessThanOrEqual(0.7); expect(n.g ?? 0.07).toBeLessThanOrEqual(0.1) }
  })

  it('each partner voice has its own waveform+register+vibrato signature', () => {
    const signatures = VOICES.map(v => `${waveOf(v)}|${Math.round(register(v) / 100)}|${vibOf(v)}`)
    expect(new Set(signatures).size).toBe(VOICES.length)
    expect(new Set(VOICES.map(waveOf)).size).toBeGreaterThanOrEqual(4)
    for (let i = 0; i < VOICES.length; i++) for (let j = i + 1; j < VOICES.length; j++) {
      const a = VOICES[i]!, b = VOICES[j]!
      const differ = waveOf(a) !== waveOf(b) || Math.abs(register(a) - register(b)) / Math.min(register(a), register(b)) > 0.15
      expect(differ, `${a} vs ${b}`).toBe(true)
    }
  })

  it('older kids are lower and steadier, younger kids higher and bouncier', () => {
    expect(register('voice-jun')).toBeLessThan(register('voice-mina'))
    expect(vibOf('voice-jun')).toBeLessThan(vibOf('voice-mina'))
    expect(vibOf('voice-sera')).toBeLessThan(vibOf('voice-doha'))
    expect(register('voice-ara')).toBeLessThan(register('voice-mina'))
  })

  it('celebrations carry a chord shimmer', () => {
    for (const name of ['evolve', 'gift', 'coin'] as const) {
      const shimmering = SFX[name].filter(n => n.vib)
      expect(shimmering.length, name).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('sfxTone — 원하는 높이 한 음(집 피아노 건반)', () => {
  /** 소리 장치 대역: 만든 음의 높이·시작 시각과 연결 대상을 모은다 */
  function fakeAudio(currentTime: number) {
    const tones: { f: number; at: number; type: string; stop: number; to: unknown }[] = []
    class FakeContext {
      state = 'running'
      currentTime = currentTime
      destination = { kind: 'destination' }
      createOscillator() {
        const tone = { f: 0, at: 0, type: '', stop: 0, to: null as unknown }
        tones.push(tone)
        return {
          set type(value: string) { tone.type = value },
          frequency: { setValueAtTime: (f: number, at: number) => { tone.f = f; tone.at = at } },
          connect: () => ({ connect: (to: unknown) => { tone.to = to; return to } }),
          start: () => {},
          stop: (at: number) => { tone.stop = at },
        }
      }
      createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (to: unknown) => to } }
      resume() { return Promise.resolve() }
    }
    return { tones, FakeContext }
  }
  const store: Record<string, string> = {}
  beforeEach(() => {
    vi.resetModules()
    for (const key of Object.keys(store)) delete store[key]
    vi.stubGlobal('localStorage', { getItem: (key: string) => store[key] ?? null, setItem: (key: string, value: string) => { store[key] = value } })
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('그 높이의 삼각파 한 음을 소리 장치 시계(currentTime + delay)에 맞춰 바로 스피커로 낸다', async () => {
    const { tones, FakeContext } = fakeAudio(12.5)
    vi.stubGlobal('window', { AudioContext: FakeContext })
    const { sfxTone } = await import('../sfx')
    sfxTone(523.25)
    sfxTone(659.25, 0.36)
    expect(tones.map(tone => [tone.f, tone.type])).toEqual([[523.25, 'triangle'], [659.25, 'triangle']])
    expect(tones[0]!.at).toBe(12.5)
    expect(tones[1]!.at).toBeCloseTo(12.86, 6)
    expect(tones.every(tone => tone.stop - tone.at <= 0.7)).toBe(true)
    expect(tones.every(tone => (tone.to as { kind?: string }).kind === 'destination')).toBe(true)
  })

  it('효과음을 끈 기기·소리 장치가 없는 기기·잘못된 높이는 조용히 넘어간다', async () => {
    const { tones, FakeContext } = fakeAudio(0)
    vi.stubGlobal('window', { AudioContext: FakeContext })
    const { sfxTone, setSfxEnabled, PLAY_SFX_KEY } = await import('../sfx')
    setSfxEnabled(false)
    expect(store[PLAY_SFX_KEY]).toBe('off')
    sfxTone(440)
    sfxTone(0)
    expect(tones).toHaveLength(0)
    setSfxEnabled(true)
    sfxTone(-1)
    expect(tones).toHaveLength(0)
    vi.stubGlobal('window', {})
    vi.resetModules()
    const fresh = await import('../sfx')
    expect(() => fresh.sfxTone(440)).not.toThrow()
  })
})

describe('학습 효과 소리 규칙', () => {
  it('연속 정답은 5음 사다리로 한 칸씩 오르고 다시 해 보기에서 처음으로 돌아간다', async () => {
    const { shapeSfx, createSfxState } = await import('../sfx')
    const st = createSfxState()
    const top = (t: number) => shapeSfx('correct', SFX.correct, t, st)![0]!.f
    const a = top(0), b = top(1), c = top(2)
    expect(b).toBeGreaterThan(a); expect(c).toBeGreaterThan(b)
    for (let i = 3; i < 9; i++) top(i)
    expect(top(10) / a).toBeCloseTo(5 / 3, 5)
    shapeSfx('retry', SFX.retry, 11, st)
    expect(top(12)).toBeCloseTo(a, 5)
  })

  it('진행 사다리 칸은 도·레·미·솔·라로 오르고 범위 밖은 끝 칸에 멈추며, 정답 연속은 건드리지 않는다', async () => {
    const { stepNotes, shapeSfx, createSfxState } = await import('../sfx')
    const base = SFX.ink[0]!.f
    expect([0, 1, 2, 3, 4].map(s => stepNotes(SFX.ink, s)[0]!.f / base)).toEqual([1, 9 / 8, 5 / 4, 3 / 2, 5 / 3])
    expect(stepNotes(SFX.ink, -3)[0]!.f).toBe(base)
    expect(stepNotes(SFX.ink, 99)[0]!.f / base).toBeCloseTo(5 / 3, 5)
    const lift = stepNotes(SFX.lift, 2)
    expect(lift.find(n => n.noise)!.f).toBe(SFX.lift.find(n => n.noise)!.f)
    const st = createSfxState()
    shapeSfx('ink', SFX.ink, 0, st); shapeSfx('ink', SFX.ink, 0.5, st)
    expect(st.streak).toBe(0)
  })

  it('파트너 목소리와 마지막 진화음은 녹음 악기 파일이 있고, 단계가 오를수록 화음 층이 늘어난다', async () => {
    const { SFX_FILES, voiceLayers } = await import('../sfx')
    for (const name of [...VOICES, 'roar'] as const) expect(SFX_FILES[name], name).toBe(3)
    expect([1, 2, 3, 4, 5].map(s => voiceLayers(s).length)).toEqual([0, 0, 1, 1, 2])
  })

  it('조작물 소리(집기·놓기·제자리)는 판정음보다 작고 짧으며 버저·하강 슬라이드가 없다', () => {
    for (const name of ['lift', 'drop', 'back'] as const) for (const n of SFX[name]) {
      expect(n.at + n.d, name).toBeLessThanOrEqual(0.12)
      expect(n.g ?? 0.07, name).toBeLessThanOrEqual(0.05)
      expect(n.wave === 'square' || n.wave === 'sawtooth', name).toBe(false)
      if (n.slide) expect(n.slide, name).toBeGreaterThan(n.f)
    }
  })

  it('60ms 안 같은 소리는 한 번만, 1초 4개 넘으면 장식음은 빠지되 판정음은 남는다', async () => {
    const { shapeSfx, createSfxState } = await import('../sfx')
    const st = createSfxState()
    expect(shapeSfx('tap', SFX.tap, 0, st)).not.toBeNull()
    expect(shapeSfx('tap', SFX.tap, 0.03, st)).toBeNull()
    shapeSfx('flip', SFX.flip, 0.1, st); shapeSfx('open', SFX.open, 0.2, st); shapeSfx('page', SFX.page, 0.3, st)
    expect(shapeSfx('star', SFX.star, 0.4, st)).toBeNull()
    expect(shapeSfx('correct', SFX.correct, 0.5, st)).not.toBeNull()
  })

  it('같은 소리를 반복하면 ±30센트로 돌아가며 바뀐다', async () => {
    const { shapeSfx, createSfxState } = await import('../sfx')
    const st = createSfxState()
    const d = [0, 1, 2].map(t => shapeSfx('tap', SFX.tap, t, st)![0]!.detune)
    expect(new Set(d).size).toBe(3)
  })

  it('다시 해 보기 소리는 내려가는 슬라이드·버저 없이 짧고 낮다', () => {
    for (const n of SFX.retry) { expect(n.slide).toBeUndefined(); expect(n.wave === 'square' || n.wave === 'sawtooth').toBe(false) }
  })

  it('음량: 작게는 절반, 말소리 중에는 낮추고, 끄기는 0', async () => {
    const { sfxGain } = await import('../sfx')
    expect(sfxGain('on', false)).toBe(1); expect(sfxGain('soft', false)).toBe(0.5)
    expect(sfxGain('on', true)).toBeLessThan(0.5); expect(sfxGain('off', false)).toBe(0)
  })
})

describe('렌더한 음원 파일', () => {
  it('매니페스트의 모든 파일이 있고 원장(자체 제작·해시)에 올라 있다', async () => {
    const { createHash } = await import('node:crypto')
    const { existsSync, readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const { SFX_FILES, sfxFileUrl } = await import('../sfx')
    const pub = join(process.cwd(), 'public')
    const ledger = JSON.parse(readFileSync(join(pub, 'audio/play-sfx/LEDGER.json'), 'utf8')) as { entries: { file: string; license: string; processed_sha256: string }[] }
    const names = Object.keys(SFX_FILES) as SfxName[]
    expect(names.length).toBeGreaterThanOrEqual(12)
    for (const name of names) for (let v = 1; v <= SFX_FILES[name]!; v++) {
      const url = sfxFileUrl(name, v)
      expect(existsSync(join(pub, url)), url).toBe(true)
      const entry = ledger.entries.find(e => `/audio/play-sfx/${e.file}` === url)
      expect(entry?.license, url).toBeTruthy()
      expect(entry?.processed_sha256).toBe(createHash('sha256').update(readFileSync(join(pub, url))).digest('hex'))
    }
  })

  it('파일 재생값은 사다리 배율과 변주 번호를 그대로 따른다', async () => {
    const { shapeSfx, createSfxState, fileCue } = await import('../sfx')
    const st = createSfxState()
    const first = fileCue('correct', shapeSfx('correct', SFX.correct, 0, st)!)
    const second = fileCue('correct', shapeSfx('correct', SFX.correct, 1, st)!)
    expect(first).toEqual({ variant: 1, rate: 1 })
    expect(second.variant).toBe(2)
    expect(second.rate).toBeCloseTo(9 / 8, 5)
  })
})

it('진입 때 세 파일만 먼저 준비하고 첫 입력 전에는 장치를 깨우지 않는다', async () => {
  vi.resetModules()
  const resume = vi.fn(async () => {})
  const fetchClip = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }))
  const start = vi.fn()
  const param = () => ({ value: 0, setValueAtTime: vi.fn() })
  const node = () => ({ connect: (to: unknown) => to, gain: param() })
  class Device {
    currentTime = 0
    state = 'suspended'
    resume = resume
    createBufferSource = () => ({ ...node(), start, playbackRate: param() })
    createGain = () => ({ ...node(), context: this })
    createDynamicsCompressor = () => ({ ...node(), threshold: param(), ratio: param(), attack: param(), release: param() })
    createDelay = () => ({ ...node(), delayTime: param() })
    createBiquadFilter = () => ({ ...node(), context: this, frequency: param(), Q: param() })
    decodeAudioData = async () => ({})
  }
  vi.stubGlobal('window', { AudioContext: Device, setTimeout: vi.fn(), clearTimeout: vi.fn() })
  vi.stubGlobal('document', { hidden: false, querySelectorAll: () => [] })
  vi.stubGlobal('fetch', fetchClip)
  try {
    const { warmPlaySounds, sfx } = await import('../sfx')
    const stop = warmPlaySounds()
    expect(fetchClip).toHaveBeenCalledTimes(3)
    expect(resume).not.toHaveBeenCalled()
    await new Promise(resolve => setTimeout(resolve, 0))
    sfx('tap')
    expect(resume).toHaveBeenCalledOnce()
    expect(start).toHaveBeenCalledOnce()
    expect(fetchClip).toHaveBeenCalledTimes(4)
    stop?.()
  } finally {
    vi.unstubAllGlobals()
    vi.resetModules()
  }
})
