// apps/web/src/components/dictation/__tests__/results-relisten-recovery.test.tsx
// @vitest-environment node
// 결과 화면 다시 듣기 실패 복구 — 기기 음성 onerror 를 그 행 안내로 보이고, 같은 버튼으로만 다시 시도한다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }))
vi.mock('@/lib/recommend/use-next-action', () => ({ useNextAction: () => null }))
vi.mock('@/lib/dictation/persist', () => ({ readDictationSessionDetail: vi.fn() }))

import { AudioController } from '@/lib/dictation/audio-control'
import { ResultsRelisten } from '@/lib/dictation/results-relisten'
import { systemSpeaker } from '../DictationResultsClient'

const flush = () => new Promise((r) => setTimeout(r, 0))

function controlled() {
  const pending: Array<{ ok: () => void; fail: () => void }> = []
  return {
    pending,
    speak: vi.fn(() => new Promise<void>((ok, no) => pending.push({ ok, fail: () => no(new Error('raw device error')) }))),
    cancel: vi.fn(),
  }
}

describe('ResultsRelisten 실패 상태', () => {
  it('최신 발화 실패 → 재생을 풀고 그 행만 실패, 자동 재시도 없음', async () => {
    const sp = controlled()
    const p = new ResultsRelisten(sp)
    p.toggle(0, 'A.')
    sp.pending[0].fail()
    await flush()
    expect(p.getPlaying()).toBeNull()
    expect(p.getFailed()).toBe(0)
    expect(sp.speak).toHaveBeenCalledTimes(1)
  })

  it('같은 버튼 재시도는 같은 문장을 읽고 시작 즉시 안내를 지운다 · 성공 뒤에도 없음', async () => {
    const sp = controlled()
    const p = new ResultsRelisten(sp)
    p.toggle(0, 'A.')
    sp.pending[0].fail()
    await flush()
    p.toggle(0, 'A.')
    expect(sp.speak).toHaveBeenLastCalledWith('A.')
    expect(p.getFailed()).toBeNull()
    expect(p.getPlaying()).toBe(0)
    sp.pending[1].ok()
    await flush()
    expect(p.getFailed()).toBeNull()
    expect(p.getPlaying()).toBeNull()
  })

  it('동기 throw 도 reject 와 같게 그 행 실패로 남는다', () => {
    const p = new ResultsRelisten({ speak: () => { throw new Error('sync') }, cancel: vi.fn() })
    p.toggle(1, 'B.')
    expect(p.getPlaying()).toBeNull()
    expect(p.getFailed()).toBe(1)
  })

  it('다른 행 시작은 옛 안내를 지우고, 옛 A 의 늦은 실패는 B 를 바꾸지 않는다', async () => {
    const sp = controlled()
    const p = new ResultsRelisten(sp)
    p.toggle(0, 'A.')
    sp.pending[0].fail()
    await flush()
    p.toggle(0, 'A.')
    p.toggle(1, 'B.')
    expect(p.getFailed()).toBeNull()
    sp.pending[1].fail() // 옛 A 재시도의 늦은 실패
    await flush()
    expect(p.getPlaying()).toBe(1)
    expect(p.getFailed()).toBeNull()
  })

  it('정지는 안내를 지우고 정지 뒤 늦은 실패는 무시한다', async () => {
    const sp = controlled()
    const p = new ResultsRelisten(sp)
    p.toggle(0, 'A.')
    sp.pending[0].fail()
    await flush()
    p.stop()
    expect(p.getFailed()).toBeNull()
    p.toggle(1, 'B.')
    p.stop()
    sp.pending[1].fail()
    await flush()
    expect(p.getFailed()).toBeNull()
  })

  it('이미 멈춘 상태의 무효화(주인 해제 revalidate · 불허 toggle)도 안내를 지운다', async () => {
    let allowed = true
    const sp = controlled()
    const p = new ResultsRelisten(sp, () => allowed)
    p.toggle(0, 'A.')
    sp.pending[0].fail()
    await flush()
    allowed = false
    p.revalidate()
    expect(p.getFailed()).toBeNull()
    allowed = true
    p.toggle(0, 'A.')
    sp.pending[1].fail()
    await flush()
    allowed = false
    p.toggle(0, 'A.')
    expect(p.getFailed()).toBeNull()
    expect(sp.speak).toHaveBeenCalledTimes(2)
  })

  it('재생 중 주인 해제 → 늦은 실패가 안내를 만들지 않는다', async () => {
    let allowed = true
    const sp = controlled()
    const p = new ResultsRelisten(sp, () => allowed)
    p.toggle(0, 'A.')
    allowed = false
    p.revalidate()
    sp.pending[0].fail()
    await flush()
    expect(p.getFailed()).toBeNull()
    expect(p.getPlaying()).toBeNull()
  })

  it('폐기(snapshot 교체 · 화면 이탈) 뒤 늦은 실패는 상태도 알림도 없다', async () => {
    const sp = controlled()
    const p = new ResultsRelisten(sp)
    const seen = vi.fn()
    p.subscribe(seen)
    p.toggle(0, 'A.')
    p.dispose()
    seen.mockClear()
    sp.pending[0].fail()
    await flush()
    expect(p.getFailed()).toBeNull()
    expect(seen).not.toHaveBeenCalled()
  })
})

describe('systemSpeaker — 실제 AudioController 의 onerror 를 본다', () => {
  type U = { text: string; onend?: () => void; onerror?: (e: { error: string }) => void }
  let current: U | null
  const g = globalThis as unknown as Record<string, unknown>
  beforeEach(() => {
    current = null
    g.SpeechSynthesisUtterance = class { onend?: () => void; onerror?: (e: { error: string }) => void; constructor(public text: string) {} }
    g.window = {
      speechSynthesis: {
        getVoices: () => [{ lang: 'en-US', voiceURI: 'v', default: true }],
        addEventListener() {}, removeEventListener() {},
        speak: (u: U) => { current = u },
        cancel: () => { const u = current; current = null; u?.onerror?.({ error: 'interrupted' }) },
      },
    }
  })
  afterEach(() => {
    delete g.window
    delete g.SpeechSynthesisUtterance
  })
  const settle = async () => { for (let i = 0; i < 5; i++) await flush() }

  it('기준: AudioController.speak 는 onerror 뒤에도 resolve 한다(Promise 만으론 실패를 모른다)', async () => {
    const onError = vi.fn()
    const done = new AudioController().speak({ text: 'A.', onError })
    await settle()
    current!.onerror!({ error: 'synthesis-failed' })
    await expect(done).resolves.toBeUndefined()
    expect(onError).toHaveBeenCalledTimes(1)
  })

  it('기기 음성 onerror(synthesis-failed) → reject', async () => {
    const run = systemSpeaker().speak('A.')
    await settle()
    current!.onerror!({ error: 'synthesis-failed' })
    await expect(run).rejects.toThrow()
  })

  it('끝까지 읽으면 resolve · 정지가 끊은 발화(interrupted)는 실패가 아니다', async () => {
    const sp = systemSpeaker()
    const a = sp.speak('A.')
    await settle()
    current!.onend!()
    await expect(a).resolves.toBeUndefined()
    const b = sp.speak('B.')
    await settle()
    sp.cancel()
    await expect(b).resolves.toBeUndefined()
  })

  it('ResultsRelisten + systemSpeaker: onerror → 그 행 실패, 재시도 성공 → 해제', async () => {
    const p = new ResultsRelisten(systemSpeaker())
    p.toggle(0, 'A.')
    await settle()
    current!.onerror!({ error: 'audio-busy' })
    await settle()
    expect(p.getFailed()).toBe(0)
    p.toggle(0, 'A.')
    await settle()
    expect(current!.text).toBe('A.')
    current!.onend!()
    await settle()
    expect(p.getFailed()).toBeNull()
    expect(p.getPlaying()).toBeNull()
  })
})
