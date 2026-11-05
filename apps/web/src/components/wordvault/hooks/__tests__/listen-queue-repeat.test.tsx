// apps/web/src/components/wordvault/hooks/__tests__/listen-queue-repeat.test.tsx
// 목록 반복(1x · 2x · Loop)과 늦은 콜백 차단을 실제 useListenQueue 로 고정한다.
// node 환경에 DOM 이 없어 react 의 훅 몇 개를 슬롯 기반 최소 런타임으로 바꿔 훅 본문을 그대로 돌린다.
// 음성은 통제 대역이다: speak 는 발화를 쌓아 두고 테스트가 끝을 알린다. 실제 브라우저처럼 cancel·새 speak 는
// 읽던 발화의 onEnd 를 부른다(늦은 콜백 반례). 타이머는 vi.useFakeTimers. 실제 소리·OS 음성은 검증하지 않는다.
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
    return [box.v, (n: T | ((previous: T) => T)) => {
      const next = typeof n === 'function' ? (n as (previous: T) => T)(box.v) : n
      // React는 같은 상태 값이면 렌더를 생략한다. ref 변경을 무조건 렌더해 주면 재시작의 낡은 표시를 가린다.
      if (Object.is(box.v, next)) return
      box.v = next
      rt.state.render?.()
    }]
  },
  useEffect: (fn: () => void | (() => void)) => {
    const [, i] = rt.slot(() => null)
    if (rt.state.effectsRun.has(i)) return
    rt.state.effectsRun.add(i)
    const c = fn()
    if (c) rt.state.cleanups.push(c)
  },
}))

// ─── 통제 음성 ───
interface Utter { text: string; onEnd?: () => void; ended: boolean }
const speech = vi.hoisted(() => ({ log: [] as { text: string; onEnd?: () => void; ended: boolean }[], cancels: 0 }))
const endUtter = (u: Utter | undefined) => { if (u && !u.ended) { u.ended = true; u.onEnd?.() } }
vi.mock('../useSpeech', () => ({
  useSpeech: () => ({
    speak: (text: string, o: { onEnd?: () => void } = {}) => {
      endUtter(speech.log.at(-1)) // 실제 useSpeech 는 speak 전에 cancel 한다 — 읽던 발화의 onEnd 가 온다
      speech.log.push({ text, onEnd: o.onEnd, ended: false })
    },
    cancel: () => { speech.cancels += 1; endUtter(speech.log.at(-1)) },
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
const setSettings = (s: Partial<ListenSettings>) => { settings = { ...settings, ...s }; rt.state.render?.() }
const unmount = () => { rt.state.cleanups.forEach((c) => c()); rt.state.cleanups = []; rt.state.render = null }

const w = (id: number, word: string): WordItem =>
  ({ id, word, exampleEn: `${word} ex.`, meaning: word, pos: 'n.', level: 'B1', levelClass: 'b', mastery: 0, lastDays: 0, nextDays: 0 }) as unknown as WordItem
const A = w(1, 'A'), B = w(2, 'B'), C = w(3, 'C')
const said = () => speech.log.map((u) => u.text)
const last = () => speech.log.at(-1)!
/** 지금 발화를 끝내고 간격(gap)을 흘려보낸다 */
const finish = (gapMs = 1000) => { endUtter(last()); vi.advanceTimersByTime(gapMs) }

beforeEach(() => {
  vi.useFakeTimers()
  rt.state.slots = []; rt.state.cursor = 0; rt.state.cleanups = []; rt.state.effectsRun = new Set()
  speech.log = []; speech.cancels = 0
  ;(globalThis as { window?: unknown }).window = {}
})
afterEach(() => { unmount(); vi.useRealTimers() })

describe('목록 반복 횟수', () => {
  it('1x = A,B 후 정지', () => {
    mount({ repeat: 1 })
    api.startQueue([A, B])
    finish(); finish()
    expect(said()).toEqual(['A', 'B'])
    expect(api.isPlaying).toBe(false)
    vi.advanceTimersByTime(10_000)
    expect(said()).toEqual(['A', 'B'])
  })

  it('2x = A,B,A,B 후 정지', () => {
    mount({ repeat: 2 })
    api.startQueue([A, B])
    for (let i = 0; i < 4; i++) finish()
    expect(said()).toEqual(['A', 'B', 'A', 'B'])
    expect(api.isPlaying).toBe(false)
  })

  it('Loop = 멈출 때까지 되풀이하고 Stop 으로만 끝난다', () => {
    mount({ repeat: 999 })
    api.startQueue([A, B])
    for (let i = 0; i < 10; i++) finish()
    expect(said()).toEqual(['A', 'B', 'A', 'B', 'A', 'B', 'A', 'B', 'A', 'B', 'A'])
    expect(api.isPlaying).toBe(true)
    api.stopQueue()
    vi.advanceTimersByTime(10_000)
    expect(api.isPlaying).toBe(false)
    expect(said()).toHaveLength(11)
  })

  it('낱말+예문은 한 단위 — 2x 는 A,a,B,b,A,a,B,b', () => {
    mount({ repeat: 2, content: 'word-example' })
    api.startQueue([A, B])
    for (let i = 0; i < 4; i++) { endUtter(last()); vi.advanceTimersByTime(400); finish() }
    expect(said()).toEqual(['A', 'A ex.', 'B', 'B ex.', 'A', 'A ex.', 'B', 'B ex.'])
    expect(api.isPlaying).toBe(false)
  })

  it('섞기는 시작 때 한 번 — 모든 회차가 같은 순서', () => {
    const spy = vi.spyOn(Math, 'random')
    spy.mockReturnValueOnce(0.9).mockReturnValueOnce(0.1).mockReturnValueOnce(0.9).mockReturnValue(0.5)
    mount({ repeat: 2, shuffle: true })
    api.startQueue([A, B, C])
    for (let i = 0; i < 6; i++) finish()
    const s = said()
    expect(s.slice(0, 3)).toEqual(s.slice(3, 6))
    expect(new Set(s.slice(0, 3))).toEqual(new Set(['A', 'B', 'C']))
    expect(spy.mock.calls.length).toBeLessThanOrEqual(3 * 2) // 두 번째 회차에서 다시 섞지 않는다
    spy.mockRestore()
  })
})

describe('빈 목록 · 한 낱말', () => {
  it('빈 목록은 바로 정지하고 아무것도 읽지 않는다', () => {
    mount({ repeat: 999 })
    api.startQueue([])
    vi.advanceTimersByTime(5000)
    expect(api.isPlaying).toBe(false)
    expect(said()).toEqual([])
  })

  it('한 낱말 2x = A,A', () => {
    mount({ repeat: 2 })
    api.startQueue([A])
    finish(); finish()
    expect(said()).toEqual(['A', 'A'])
    expect(api.isPlaying).toBe(false)
  })

  it('한 낱말 Loop 는 계속 A', () => {
    mount({ repeat: 999 })
    api.startQueue([A])
    for (let i = 0; i < 4; i++) finish()
    expect(said()).toEqual(['A', 'A', 'A', 'A', 'A'])
  })
})

describe('정지 뒤 늦은 콜백', () => {
  it('간격 중 정지 — 타이머가 다음 낱말을 읽지 않는다', () => {
    mount({ repeat: 999 })
    api.startQueue([A, B])
    endUtter(last())
    vi.advanceTimersByTime(300)
    api.stopQueue()
    vi.advanceTimersByTime(10_000)
    expect(said()).toEqual(['A'])
  })

  it('낱말 중 정지 — cancel 이 부른 onEnd 가 넘어가지 않고 예문도 읽지 않는다', () => {
    mount({ repeat: 999, content: 'word-example' })
    api.startQueue([A, B])
    api.stopQueue()
    vi.advanceTimersByTime(10_000)
    expect(said()).toEqual(['A'])
  })

  it('예문 대기(400ms) 중 정지 — 예문을 읽지 않는다', () => {
    mount({ repeat: 1, content: 'word-example' })
    api.startQueue([A])
    endUtter(last())
    api.stopQueue()
    vi.advanceTimersByTime(10_000)
    expect(said()).toEqual(['A'])
  })

  it('이미 취소된 발화의 onEnd 를 나중에 다시 불러도 아무 일도 없다', () => {
    mount({ repeat: 999, content: 'word-example' })
    api.startQueue([A, B])
    const first = last()
    api.stopQueue()
    first.onEnd?.(); first.onEnd?.()
    vi.advanceTimersByTime(10_000)
    expect(said()).toEqual(['A'])
  })

  it('언마운트 뒤 타이머·onEnd 는 아무것도 하지 않는다', () => {
    mount({ repeat: 999 })
    api.startQueue([A, B])
    const u = last()
    unmount()
    u.onEnd?.()
    vi.advanceTimersByTime(10_000)
    expect(said()).toEqual(['A'])
  })
})

describe('재시작', () => {
  it('목록 A 재생 중 목록 B 로 다시 시작 — 늦게 온 A 의 완료가 B 를 밀지 않는다', () => {
    mount({ repeat: 2 })
    api.startQueue([A, C])
    const aUtter = last()
    endUtter(aUtter) // A 완료 — 간격 타이머 대기 중
    api.startQueue([B])
    expect(api.currentWord).toBe(B)
    expect(api.queueLength).toBe(1)
    aUtter.onEnd?.() // 늦은 중복 완료
    vi.advanceTimersByTime(1000) // A 의 간격 타이머 시각
    expect(said()).toEqual(['A', 'B'])
    expect(api.currentWord?.word).toBe('B')
    finish(); finish()
    expect(said()).toEqual(['A', 'B', 'B'])
    expect(api.isPlaying).toBe(false)
  })

  it('재시작은 회차 수를 초기화한다', () => {
    mount({ repeat: 2 })
    api.startQueue([A, B])
    finish(); finish() // 1회차 끝, 2회차 A 재생 중
    api.startQueue([A, B])
    for (let i = 0; i < 4; i++) finish()
    expect(said()).toEqual(['A', 'B', 'A', 'A', 'B', 'A', 'B'])
    expect(api.isPlaying).toBe(false)
  })
  it('첫 낱말을 읽는 중 다른 목록으로 바꾸면 음성과 표시가 즉시 같은 자료다', () => {
    mount()
    api.startQueue([A, C])
    const old = last()
    api.startQueue([B])
    expect(said()).toEqual(['A', 'B'])
    expect(api.currentWord).toBe(B)
    expect(api.queueLength).toBe(1)
    expect(api.currentIndex).toBe(0)
    old.onEnd?.()
    vi.advanceTimersByTime(10_000)
    expect(api.currentWord).toBe(B)
    expect(said()).toEqual(['A', 'B'])
  })
  it('같은 ID의 뜻·예문이 바뀐 목록을 다시 시작해도 이전 표시가 남지 않는다', () => {
    mount()
    api.startQueue([A])
    const revised = { ...A, meaning: '개정한 뜻', exampleEn: 'Revised example.' }
    api.startQueue([revised])
    expect(api.currentWord).toBe(revised)
    expect(api.currentWord?.meaning).toBe('개정한 뜻')
    expect(api.currentWord?.exampleEn).toBe('Revised example.')
    expect(api.queueLength).toBe(1)
  })
  it('일시정지 중 새 목록 시작은 첫 낱말로 재생하고 정지 뒤에는 큐 표시를 비운다', () => {
    mount()
    api.startQueue([A, C])
    api.togglePause()
    expect(api.isPaused).toBe(true)
    api.startQueue([B])
    expect(api.isPaused).toBe(false)
    expect(api.currentWord).toBe(B)
    expect(api.currentIndex).toBe(0)
    api.stopQueue()
    expect(api.isPlaying).toBe(false)
    expect(api.currentWord).toBeNull()
    expect(api.queueLength).toBe(0)
  })
})

describe('수동 다음 · 이전', () => {
  it('마지막 낱말에서 다음 = 회차 경계 한 번 (2x → 2회차 첫 낱말)', () => {
    mount({ repeat: 2 })
    api.startQueue([A, B])
    finish() // B 재생 중
    api.next()
    expect(said()).toEqual(['A', 'B', 'A'])
    expect(api.isPlaying).toBe(true)
    vi.advanceTimersByTime(10_000) // B 취소 onEnd 가 한 칸 더 밀지 않는다
    expect(said()).toEqual(['A', 'B', 'A'])
    finish(); api.next() // 2회차 마지막에서 다음 = 정지
    expect(api.isPlaying).toBe(false)
    expect(said()).toEqual(['A', 'B', 'A', 'B'])
  })

  it('1x 마지막에서 다음 = 정지', () => {
    mount({ repeat: 1 })
    api.startQueue([A, B])
    finish(); api.next()
    expect(api.isPlaying).toBe(false)
  })

  it('이전은 끝낸 회차를 돌려주지 않는다', () => {
    mount({ repeat: 2 })
    api.startQueue([A, B])
    finish(); finish() // 2회차 A
    api.prev() // 0 에 머문다 — 회차는 그대로 2회차
    expect(said()).toEqual(['A', 'B', 'A', 'A'])
    finish(); finish()
    expect(said()).toEqual(['A', 'B', 'A', 'A', 'B'])
    expect(api.isPlaying).toBe(false)
  })

  it('다음을 빠르게 두 번 — 정확히 두 칸', () => {
    mount({ repeat: 1 })
    api.startQueue([A, B, C])
    api.next(); api.next()
    vi.advanceTimersByTime(10_000)
    expect(said()).toEqual(['A', 'B', 'C'])
    expect(api.currentIndex).toBe(2)
  })
})

describe('중복 완료 · 일시정지', () => {
  it('같은 발화의 onEnd 가 두 번 와도 한 칸만 간다', () => {
    mount({ repeat: 1 })
    api.startQueue([A, B, C])
    const u = last()
    u.onEnd?.(); u.onEnd?.()
    vi.advanceTimersByTime(1000)
    expect(said()).toEqual(['A', 'B'])
  })

  it('낱말 중 일시정지 → 재개 = 그 낱말을 다시 읽고 두 칸 가지 않는다', () => {
    mount({ repeat: 1 })
    api.startQueue([A, B])
    api.togglePause()
    vi.advanceTimersByTime(5000)
    expect(said()).toEqual(['A'])
    api.togglePause() // 재개 — speak 가 읽던 A 의 onEnd 를 부르지만 버려진다
    vi.advanceTimersByTime(5000)
    expect(said()).toEqual(['A', 'A'])
    finish(); finish()
    expect(said()).toEqual(['A', 'A', 'B'])
    expect(api.isPlaying).toBe(false)
  })

  it('간격 중 일시정지 → 재개 = 다음 낱말로 한 번', () => {
    mount({ repeat: 1 })
    api.startQueue([A, B])
    endUtter(last())
    api.togglePause()
    vi.advanceTimersByTime(5000)
    expect(said()).toEqual(['A'])
    api.togglePause()
    vi.advanceTimersByTime(5000)
    expect(said()).toEqual(['A', 'B'])
  })

  it('일시정지 중 다음 → 재개 때 새 낱말을 읽는다', () => {
    mount({ repeat: 1 })
    api.startQueue([A, B, C])
    api.togglePause(); api.next()
    expect(said()).toEqual(['A'])
    api.togglePause()
    expect(said()).toEqual(['A', 'B'])
  })

  it('일시정지 중 탐색은 표시만 바꾸고 발화하지 않는다', () => {
    mount({ repeat: 999 })
    api.startQueue([A, B, C])
    api.togglePause()

    api.next()
    expect(api.currentIndex).toBe(1)
    expect(api.currentWord?.word).toBe('B')
    expect(said()).toEqual(['A'])

    api.prev()
    expect(api.currentIndex).toBe(0)
    expect(api.currentWord?.word).toBe('A')
    expect(said()).toEqual(['A'])

    api.next(); api.next()
    expect(api.currentIndex).toBe(2)
    expect(api.currentWord?.word).toBe('C')
    api.next() // Loop 경계
    expect(api.currentIndex).toBe(0)
    expect(api.currentWord?.word).toBe('A')
    expect(api.isPaused).toBe(true)
    expect(said()).toEqual(['A'])
  })
})

describe('반복 값은 회차 경계에서 최신 값을 읽는다', () => {
  it('2x 재생 중 1x 로 바꾸면 지금 회차 끝에서 멈춘다', () => {
    mount({ repeat: 2 })
    api.startQueue([A, B])
    finish()
    setSettings({ repeat: 1 })
    finish()
    expect(said()).toEqual(['A', 'B'])
    expect(api.isPlaying).toBe(false)
  })

  it('1x 재생 중 2x 로 바꾸면 총 2회차까지만', () => {
    mount({ repeat: 1 })
    api.startQueue([A, B])
    finish()
    setSettings({ repeat: 2 })
    for (let i = 0; i < 5; i++) finish()
    expect(said()).toEqual(['A', 'B', 'A', 'B'])
    expect(api.isPlaying).toBe(false)
  })

  it('Loop 3회차에서 2x 로 바꾸면 그 회차 끝에서 멈춘다', () => {
    mount({ repeat: 999 })
    api.startQueue([A, B])
    for (let i = 0; i < 4; i++) finish() // 3회차 A
    setSettings({ repeat: 2 })
    finish(); finish()
    expect(said()).toEqual(['A', 'B', 'A', 'B', 'A', 'B'])
    expect(api.isPlaying).toBe(false)
  })

  it('속도 · 간격 변경은 다음 낱말부터 반영된다', () => {
    mount({ repeat: 1, gap: 1 })
    api.startQueue([A, B])
    setSettings({ gap: 2 })
    endUtter(last())
    vi.advanceTimersByTime(1000)
    expect(said()).toEqual(['A'])
    vi.advanceTimersByTime(1000)
    expect(said()).toEqual(['A', 'B'])
  })
})
