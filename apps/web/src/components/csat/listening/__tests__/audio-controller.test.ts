// apps/web/src/components/csat/listening/__tests__/audio-controller.test.ts
// 합성 테스트 음원(가짜 오디오 요소)으로 재생 · 구간 반복 · 속도 · 실패 · 원음 없음 상태를 본다. 실제 음원은 없다.
import { describe, expect, it } from 'vitest'

import { createAudioController, type AudioLike } from '../useListeningAudio'

function fakeAudio(opts: { rejectPlay?: boolean } = {}) {
  const ls = new Map<string, Set<() => void>>()
  const emit = (t: string) => ls.get(t)?.forEach((f) => f())
  const el: AudioLike & { emit: typeof emit; paused: boolean } = {
    currentTime: 0,
    playbackRate: 1,
    paused: true,
    play() {
      if (opts.rejectPlay) return Promise.reject(new Error('NotAllowedError'))
      el.paused = false
      emit('play')
      return Promise.resolve()
    },
    pause() {
      el.paused = true
      emit('pause')
    },
    addEventListener: (t, f) => void (ls.get(t) ?? ls.set(t, new Set()).get(t)!).add(f),
    removeEventListener: (t, f) => void ls.get(t)?.delete(f),
    emit,
  }
  return el
}

const SYN = { kind: 'synthetic-test-fixture', url: '/test/synthetic.mp3', rights: 'unverified' } as const

describe('createAudioController', () => {
  it("kind 'none' → no-source, 요소를 만들지 않는다", () => {
    let made = 0
    const c = createAudioController({ kind: 'none', rights: 'unverified' }, () => {
      made++
      return fakeAudio()
    })
    expect(c.get().status).toBe('no-source')
    c.toggle()
    expect(made).toBe(0)
  })

  it('권리 미검증 official 은 재생하지 않는다', () => {
    expect(createAudioController({ kind: 'official', url: '/a.mp3', rights: 'unverified' }, () => fakeAudio()).get().status).toBe('no-source')
  })

  it('재생 · 일시정지 · 속도 · 구간 반복 끝에서 멈춤', () => {
    const el = fakeAudio()
    const c = createAudioController(SYN, () => el)
    expect(c.get().status).toBe('idle')
    c.toggle()
    expect(c.get().status).toBe('playing')
    c.toggle()
    expect(c.get().status).toBe('paused')
    c.setRate(0.75)
    expect(el.playbackRate).toBe(0.75)
    expect(c.get().rate).toBe(0.75)
    c.playSegment(2000, 4000)
    expect(el.currentTime).toBe(2)
    expect(c.get().segmentEndMs).toBe(4000)
    el.currentTime = 4.01
    el.emit('timeupdate')
    expect(el.paused).toBe(true)
    expect(c.get().segmentEndMs).toBeNull()
  })

  it('요소 오류 · 재생 거부 → error', async () => {
    const el = fakeAudio()
    const c = createAudioController(SYN, () => el)
    el.emit('error')
    expect(c.get().status).toBe('error')
    const c2 = createAudioController(SYN, () => fakeAudio({ rejectPlay: true }))
    c2.toggle()
    await Promise.resolve()
    await Promise.resolve()
    expect(c2.get().status).toBe('error')
    const c3 = createAudioController(SYN, () => {
      throw new Error('no Audio')
    })
    expect(c3.get().status).toBe('error')
  })

  it('소유한 요소의 실패 뒤 명시적 재생 한 번으로 복구한다', async () => {
    const opts = { rejectPlay: true }
    const el = fakeAudio(opts)
    const play = el.play.bind(el)
    let calls = 0
    el.play = () => { calls++; return play() }
    const c = createAudioController(SYN, () => el)
    expect(c.get().canRetry).toBe(false)
    c.toggle()
    await Promise.resolve()
    expect(c.get()).toMatchObject({ status: 'error', canRetry: true })
    expect(calls).toBe(1)
    opts.rejectPlay = false
    c.toggle()
    expect(c.get()).toMatchObject({ status: 'playing', canRetry: false })
    expect(calls).toBe(2)
    c.toggle()
    expect(c.get().status).toBe('paused')
  })

  it('반복된 실패는 재시도 가능 상태로 남고 자동으로 재생하지 않는다', async () => {
    const el = fakeAudio({ rejectPlay: true })
    const play = el.play.bind(el)
    let calls = 0
    el.play = () => { calls++; return play() }
    const c = createAudioController(SYN, () => el)
    c.toggle()
    await Promise.resolve()
    await Promise.resolve()
    expect(calls).toBe(1)
    c.toggle()
    await Promise.resolve()
    await Promise.resolve()
    expect(c.get()).toMatchObject({ status: 'error', canRetry: true })
    expect(calls).toBe(2)
  })

  it('요소 생성 실패와 재생 불가 원음에는 재시도 기능이 없다', () => {
    let made = 0
    const c = createAudioController(SYN, () => { made++; throw new Error('no element') })
    c.toggle()
    expect(c.get()).toMatchObject({ status: 'error', canRetry: false })
    expect(made).toBe(1)
    for (const source of [{ kind: 'none', rights: 'unverified' }, { kind: 'official', url: '/a.mp3', rights: 'unverified' }] as const) {
      const absent = createAudioController(source, () => { made++; return fakeAudio() })
      absent.toggle()
      expect(absent.get()).toMatchObject({ status: 'no-source', canRetry: false })
    }
    expect(made).toBe(1)
  })

  it('이전 재시도의 늦은 거부는 더 최신 재생을 실패로 바꾸지 않는다', async () => {
    const el = fakeAudio()
    const failures: ((reason: Error) => void)[] = []
    let plays = 0
    el.play = () => {
      plays++
      if (plays === 3) {
        el.emit('play')
        return Promise.resolve()
      }
      return new Promise<void>((_, reject) => { failures.push(reject) })
    }
    const c = createAudioController(SYN, () => el)
    c.toggle()
    failures[0](new Error('first play failed'))
    await Promise.resolve()
    expect(c.get()).toMatchObject({ status: 'error', canRetry: true })
    c.toggle()
    c.toggle()
    expect(c.get()).toMatchObject({ status: 'playing', canRetry: false })
    failures[1](new Error('older retry failed late'))
    await Promise.resolve()
    expect(c.get()).toMatchObject({ status: 'playing', canRetry: false })
    expect(plays).toBe(3)
  })

  it('해제하면 재시도 기능과 늦은 실패의 상태 변경을 무효화한다', async () => {
    const el = fakeAudio()
    let reject!: (reason: Error) => void
    let plays = 0
    el.play = () => { plays++; return new Promise<void>((_, fail) => { reject = fail }) }
    const c = createAudioController(SYN, () => el)
    c.toggle()
    el.emit('error')
    expect(c.get().canRetry).toBe(true)
    c.dispose()
    const disposed = c.get()
    expect(disposed.canRetry).toBe(false)
    reject(new Error('late rejection'))
    await Promise.resolve()
    c.toggle()
    c.playSegment(0, 1000)
    c.setRate(0.75)
    el.emit('play')
    expect(c.get()).toBe(disposed)
    expect(plays).toBe(1)
  })
})
