// apps/web/src/components/wordvault/hooks/__tests__/listen-queue-failure.test.tsx
// 못 들은 낱말을 「들었다」로 세지 않는다 — useListenQueue 의 실패 · 다시 듣기 계약.
//   실패(미지원 · 네이티브 오류 · 동기 예외)면 같은 낱말 · 같은 순서 · 같은 회차에 멈추고 넘어가지 않는다.
//   다시 듣기는 지금 낱말 한 걸음만 처음부터(낱말→예문) 한 번 다시 읽는다. 옛 걸음의 늦은 콜백은 버린다.
//   빈 예문(선택)은 낱말 뒤에 건너뛴다 — 예문을 읽은 척하지 않고, 멈추지도 않는다.
// react 훅은 슬롯 기반 최소 런타임, 음성은 통제 대역, 타이머는 vi.useFakeTimers. 실제 소리·기기 음성은 검증하지 않는다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ListenSettings, WordItem } from '../../types'

// ─── 최소 훅 런타임 ───
const rt = vi.hoisted(() => {
  const state = {
    slots: [] as unknown[],
    cursor: 0,
    cleanups: [] as (() => void)[],
    effectsRun: new Set<number>(),
    render: null as null | (() => void),
  }
  const slot = <T,>(init: () => T): [T, number] => {
    const i = state.cursor++
    if (!(i in state.slots)) state.slots[i] = init()
    return [state.slots[i] as T, i]
  }
  return { state, slot }
})

vi.mock('react', () => ({
  useRef: <T,>(v: T) => rt.slot(() => ({ current: v }))[0],
  useCallback: <T,>(fn: T) => rt.slot(() => ({ fn }))[0].fn,
  useState: <T,>(v: T) => {
    const [box] = rt.slot(() => ({ v }))
    return [box.v, (n: T) => { box.v = n; rt.state.render?.() }]
  },
  useEffect: (fn: () => void | (() => void)) => {
    const [, i] = rt.slot(() => null)
    if (rt.state.effectsRun.has(i)) return
    rt.state.effectsRun.add(i)
    const c = fn()
    if (c) rt.state.cleanups.push(c)
  },
}))

// ─── 통제 음성 — cancel · 새 speak 는 읽던 발화를 오류(interrupted)로 끝낸다(실제 브라우저처럼) ───
interface Utter { text: string; onEnd?: () => void; onError?: () => void; settled: boolean }
const speech = vi.hoisted(() => ({ log: [] as { text: string; onEnd?: () => void; onError?: () => void; settled: boolean }[], throwNext: false }))
const endU = (u?: Utter) => { if (u && !u.settled) { u.settled = true; u.onEnd?.() } }
const errU = (u?: Utter) => { if (u && !u.settled) { u.settled = true; (u.onError ?? u.onEnd)?.() } }
vi.mock('../useSpeech', () => ({
  useSpeech: () => ({
    speak: (text: string, o: { onEnd?: () => void; onError?: () => void } = {}) => {
      errU(speech.log.at(-1))
      if (speech.throwNext) { speech.throwNext = false; throw new Error('speak threw') }
      speech.log.push({ text, onEnd: o.onEnd, onError: o.onError, settled: false })
    },
    cancel: () => errU(speech.log.at(-1)),
    englishVoice: true,
  }),
}))

import { useListenQueue, type UseListenQueueReturn } from '../useListenQueue'

let settings: ListenSettings
let api: UseListenQueueReturn
function mount(s: Partial<ListenSettings> = {}) {
  settings = { content: 'word', speed: 1, gap: 1, repeat: 1, shuffle: false, ...s }
  // 이 런타임에서는 훅을 감싼 함수가 곧 컴포넌트다
  function Harness() { rt.state.cursor = 0; api = useListenQueue(settings) }
  rt.state.render = Harness
  rt.state.render()
}
const unmount = () => { rt.state.cleanups.forEach((c) => c()); rt.state.cleanups = []; rt.state.render = null }
const w = (id: number, word: string, ex = `${word} ex.`): WordItem =>
  ({ id, word, exampleEn: ex, meaning: word, pos: 'n.', level: 'B1', levelClass: 'b', mastery: 0, lastDays: 0, nextDays: 0 }) as unknown as WordItem
const A = w(1, 'A'), B = w(2, 'B'), C = w(3, 'C')
const said = () => speech.log.map((u) => u.text)
const last = () => speech.log.at(-1)!
const finish = (ms = 1000) => { endU(last()); vi.advanceTimersByTime(ms) }
const fail = () => errU(last())

beforeEach(() => {
  vi.useFakeTimers()
  rt.state.slots = []; rt.state.cursor = 0; rt.state.cleanups = []; rt.state.effectsRun = new Set()
  speech.log = []; speech.throwNext = false
  ;(globalThis as { window?: unknown }).window = {}
})
afterEach(() => { unmount(); vi.useRealTimers() })

describe('실패하면 넘어가지 않는다', () => {
  it('네이티브 오류 → 같은 낱말에 멈추고 실패 상태, 재생 맥락 유지', () => {
    mount()
    api.startQueue([A, B])
    fail()
    vi.advanceTimersByTime(10_000)
    expect(said()).toEqual(['A'])
    expect(api.failed).toBe(true)
    expect(api.isPlaying).toBe(true)
    expect(api.currentIndex).toBe(0)
    expect(api.currentWord?.word).toBe('A')
  })

  it('speak 동기 예외 → 갇히지 않고 실패 상태, 다시 듣기로 복구', () => {
    mount()
    speech.throwNext = true
    expect(() => api.startQueue([A, B])).not.toThrow()
    expect(api.failed).toBe(true)
    expect(api.isPlaying).toBe(true)
    api.retry()
    expect(said()).toEqual(['A'])
    finish()
    expect(said()).toEqual(['A', 'B'])
  })

  it('오류 뒤 늦은 onend 가 와도 넘어가지 않는다', () => {
    mount()
    api.startQueue([A, B])
    const u = last()
    fail()
    u.onEnd?.()
    vi.advanceTimersByTime(10_000)
    expect(said()).toEqual(['A'])
    expect(api.failed).toBe(true)
  })

  it('회차 마지막 낱말 실패는 회차를 세지 않는다 — 다시 듣기 후 정상 2회차', () => {
    mount({ repeat: 2 })
    api.startQueue([A, B])
    finish(); fail() // 1회차 B 실패
    vi.advanceTimersByTime(10_000)
    expect(api.isPlaying).toBe(true)
    api.retry()
    for (let i = 0; i < 3; i++) finish()
    expect(said()).toEqual(['A', 'B', 'B', 'A', 'B'])
    expect(api.isPlaying).toBe(false)
  })

  it('실패 중 일시정지는 아무것도 하지 않는다(암묵적 다시 듣기 없음)', () => {
    mount()
    api.startQueue([A, B])
    fail()
    api.togglePause(); api.togglePause()
    vi.advanceTimersByTime(5000)
    expect(said()).toEqual(['A'])
    expect(api.isPaused).toBe(false)
    expect(api.failed).toBe(true)
  })
})

describe('다시 듣기', () => {
  it('같은 낱말부터 다시 → 성공하면 A 다음 B 로 정상 진행', () => {
    mount()
    api.startQueue([A, B])
    fail()
    api.retry()
    expect(api.failed).toBe(false)
    expect(said()).toEqual(['A', 'A'])
    finish(); finish()
    expect(said()).toEqual(['A', 'A', 'B'])
    expect(api.isPlaying).toBe(false)
  })

  it('빠르게 여러 번 눌러도 한 번만 다시 읽는다', () => {
    mount()
    api.startQueue([A, B])
    fail()
    api.retry(); api.retry(); api.retry()
    expect(said()).toEqual(['A', 'A'])
  })

  it('실패가 아닐 때 다시 듣기는 아무것도 하지 않는다', () => {
    mount()
    api.startQueue([A, B])
    api.retry()
    expect(said()).toEqual(['A'])
  })

  it('예문 실패 → 다시 듣기는 같은 걸음을 낱말부터', () => {
    mount({ content: 'word-example' })
    api.startQueue([A, B])
    endU(last()); vi.advanceTimersByTime(400)
    fail() // 예문 실패
    vi.advanceTimersByTime(10_000)
    expect(said()).toEqual(['A', 'A ex.'])
    expect(api.failed).toBe(true)
    api.retry()
    endU(last()); vi.advanceTimersByTime(400); finish()
    expect(said()).toEqual(['A', 'A ex.', 'A', 'A ex.', 'B'])
  })

  it('섞은 순서와 회차는 다시 듣기 뒤에도 그대로', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValueOnce(0.9).mockReturnValueOnce(0.1).mockReturnValue(0.5)
    mount({ repeat: 2, shuffle: true })
    api.startQueue([A, B, C])
    finish(); fail(); api.retry()
    for (let i = 0; i < 5; i++) finish()
    const s = said()
    expect(s[1]).toBe(s[2])
    expect([s[4], s[5], s[6]]).toEqual([s[0], s[1], s[3]])
    expect(api.isPlaying).toBe(false)
    spy.mockRestore()
  })
})

describe('빈 예문(선택)', () => {
  it('빈 예문은 낱말 뒤 건너뛴다 — 읽은 척하지 않고 멈추지 않는다', () => {
    mount({ content: 'word-example' })
    api.startQueue([w(1, 'A', '   '), w(2, 'B', '')])
    finish(); finish()
    expect(said()).toEqual(['A', 'B'])
    expect(api.isPlaying).toBe(false)
    expect(api.failed).toBe(false)
  })
})

describe('옛 걸음의 콜백은 새 걸음에 닿지 않는다', () => {
  it('실패 후 다음 → 실패 해제, 옛 A 오류는 B 를 실패시키지 않는다', () => {
    mount()
    api.startQueue([A, B, C])
    const a = last()
    fail()
    api.next()
    a.onError?.()
    expect(api.failed).toBe(false)
    expect(said()).toEqual(['A', 'B'])
    finish()
    expect(said()).toEqual(['A', 'B', 'C'])
  })

  it('실패 후 이전 → 실패 해제하고 그 낱말을 읽는다', () => {
    mount()
    api.startQueue([A, B])
    finish(); fail()
    api.prev()
    expect(api.failed).toBe(false)
    expect(said()).toEqual(['A', 'B', 'A'])
  })

  it('정지는 실패 상태를 지운다 — 늦은 오류도 다시 세우지 않는다', () => {
    mount()
    api.startQueue([A, B])
    const a = last()
    fail()
    api.stopQueue()
    a.onError?.()
    expect(api.failed).toBe(false)
    expect(api.isPlaying).toBe(false)
  })

  it('재시작: 이전 목록의 늦은 오류가 새 목록을 실패시키지 않는다', () => {
    mount()
    api.startQueue([A])
    const a = last()
    api.startQueue([B, C]) // 새 speak 가 A 를 interrupted 오류로 끝낸다
    a.onError?.()
    expect(api.failed).toBe(false)
    finish()
    expect(said()).toEqual(['A', 'B', 'C'])
  })

  it('다음 · 이전의 cancel 이 부른 오류는 새 걸음을 실패시키지 않는다', () => {
    mount()
    api.startQueue([A, B, C])
    api.next(); api.prev()
    expect(api.failed).toBe(false)
    expect(said()).toEqual(['A', 'B', 'A'])
  })

  it('다시 듣기 중 옛 실패 발화의 onend 가 와도 두 칸 가지 않는다', () => {
    mount()
    api.startQueue([A, B, C])
    const a1 = last()
    fail(); api.retry()
    a1.onEnd?.()
    vi.advanceTimersByTime(5000)
    expect(said()).toEqual(['A', 'A'])
    finish()
    expect(said()).toEqual(['A', 'A', 'B'])
  })

  it('언마운트 뒤 오류는 아무것도 하지 않는다', () => {
    mount()
    api.startQueue([A])
    const a = last()
    unmount()
    expect(() => a.onError?.()).not.toThrow()
    expect(said()).toEqual(['A'])
  })
})
