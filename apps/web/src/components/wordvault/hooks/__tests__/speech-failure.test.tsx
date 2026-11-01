// apps/web/src/components/wordvault/hooks/__tests__/speech-failure.test.tsx
// useSpeech 의 선택적 onError 계약 — 실패를 알고 싶은 호출자만 실패를 받는다.
//   onError 가 있으면: 미지원 · 네이티브 onerror · 동기 예외(생성자 · speak) 가 onError 로 **한 번만** 끝나고 onEnd 는 부르지 않는다.
//   onError 가 없으면: 예전 그대로(미지원·onerror 는 onEnd 로 완료 처리) — 기존 소비자(StudyMode 등)가 바뀌지 않는다.
// react 훅은 슬롯 기반 최소 런타임으로 돌리고, speechSynthesis 는 통제 대역이다. 실제 소리·기기 음성은 검증하지 않는다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const rt = vi.hoisted(() => {
  const state = { slots: [] as unknown[], cursor: 0 }
  const slot = <T,>(init: () => T): T => {
    const i = state.cursor++
    if (!(i in state.slots)) state.slots[i] = init()
    return state.slots[i] as T
  }
  return { state, slot }
})
vi.mock('react', () => ({
  useCallback: <T,>(fn: T) => rt.slot(() => ({ fn })).fn,
  useState: <T,>(v: T) => { const box = rt.slot(() => ({ v })); return [box.v, (n: T) => { box.v = n }] },
  useEffect: () => {},
}))

import { attachCompletion, useSpeech } from '../useSpeech'

interface FakeUtter { text: string; onend: null | (() => void); onerror: null | ((e: { error: string }) => void) }
let spoken: FakeUtter[]
let throwOn: 'ctor' | 'speak' | null
function install(supported = true) {
  spoken = []
  throwOn = null
  const g = globalThis as Record<string, unknown>
  g.window = supported
    ? {
        speechSynthesis: {
          cancel: () => {},
          speak: (u: FakeUtter) => { if (throwOn === 'speak') throw new Error('speak failed'); spoken.push(u) },
          getVoices: () => [{ lang: 'en-US' }],
        },
      }
    : {}
  g.SpeechSynthesisUtterance = function (this: FakeUtter, text: string) {
    if (throwOn === 'ctor') throw new Error('ctor failed')
    this.text = text
    this.onend = null
    this.onerror = null
  }
}
// 이 런타임에서는 훅을 부르는 함수가 곧 컴포넌트다
function Harness() { rt.state.cursor = 0; return useSpeech().speak }
const speakApi = () => Harness()

beforeEach(() => { rt.state.slots = []; install() })
afterEach(() => { delete (globalThis as Record<string, unknown>).SpeechSynthesisUtterance })

describe('onError 를 받는 호출자', () => {
  it('미지원 브라우저 → onError 한 번, onEnd 없음', () => {
    install(false)
    const onEnd = vi.fn(), onError = vi.fn()
    speakApi()('A', { onEnd, onError })
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('네이티브 onerror → onError 한 번, 늦은 onend 는 무시', () => {
    const onEnd = vi.fn(), onError = vi.fn()
    speakApi()('A', { onEnd, onError })
    spoken[0].onerror?.({ error: 'synthesis-failed' })
    spoken[0].onend?.()
    spoken[0].onerror?.({ error: 'synthesis-failed' })
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('정상 onend → onEnd 한 번, 뒤의 onerror 는 무시', () => {
    const onEnd = vi.fn(), onError = vi.fn()
    speakApi()('A', { onEnd, onError })
    spoken[0].onend?.()
    spoken[0].onerror?.({ error: 'interrupted' })
    expect(onEnd).toHaveBeenCalledTimes(1)
    expect(onError).not.toHaveBeenCalled()
  })

  it('생성자 동기 예외 → 던지지 않고 onError 한 번', () => {
    throwOn = 'ctor'
    const onEnd = vi.fn(), onError = vi.fn()
    expect(() => speakApi()('A', { onEnd, onError })).not.toThrow()
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('speak 동기 예외 → 던지지 않고 onError 한 번', () => {
    throwOn = 'speak'
    const onEnd = vi.fn(), onError = vi.fn()
    expect(() => speakApi()('A', { onEnd, onError })).not.toThrow()
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onEnd).not.toHaveBeenCalled()
  })
})

describe('onError 가 없는 예전 호출자 — 동작 그대로', () => {
  it('미지원 → onEnd (큐가 멈추지 않게 완료로 넘긴다)', () => {
    install(false)
    const onEnd = vi.fn()
    speakApi()('A', { onEnd })
    expect(onEnd).toHaveBeenCalledTimes(1)
  })

  it('네이티브 onerror → onEnd 한 번', () => {
    const onEnd = vi.fn()
    speakApi()('A', { onEnd })
    spoken[0].onerror?.({ error: 'synthesis-failed' })
    spoken[0].onend?.()
    expect(onEnd).toHaveBeenCalledTimes(1)
  })

  it('attachCompletion 두 인자 호출은 오류도 완료로 본다', () => {
    const done = vi.fn()
    const u = {} as { onend?: (() => void) | null; onerror?: (() => void) | null }
    attachCompletion(u as never, done)
    u.onerror?.()
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('attachCompletion 에 onError 를 주면 오류는 onError 로만', () => {
    const done = vi.fn(), err = vi.fn()
    const u = {} as { onend?: (() => void) | null; onerror?: (() => void) | null }
    attachCompletion(u as never, done, err)
    u.onerror?.(); u.onend?.()
    expect(err).toHaveBeenCalledTimes(1)
    expect(done).not.toHaveBeenCalled()
  })
})
