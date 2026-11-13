// apps/web/src/components/echo/__tests__/EchoMatchPlayer.save-status.test.tsx
// T-0438 R2 — 이번 시도 점수 저장 상태(Root 리뷰 2026-11-03 F01 · F02 반영).
//   F01 시도 번호는 **유효한 시도가 끝난 순간** 한 번 잡는다(저장 응답 ACK 와 무관) — 늦은 · 버려진 첫 응답이 [1,1] 을 만들지 않는다.
//   F02 저장 실패 · 거부는 「저장 안 됨」 을 증명하지 못한다(응답만 잃었을 수 있다 · 직접 INSERT 에 멱등 계약 없음) —
//       중립 「확인하지 못했어요」 문구 · 다시 보내기 없음(모호한 오류 · 계정 불일치 모두). 점수 · 연습은 그대로.
// 실제 createAttemptSaver · completeTake · AttemptSaveNotice 를 쓰고 전송(saveEchoAttempt)만 통제한다. vitest 는 node 환경이라 플레이어 배선은 소스로 고정한다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/echo/audio-recorder', () => ({}))
vi.mock('@/lib/echo/save-attempt', () => ({ saveEchoAttempt: vi.fn(), finalizeEchoSession: vi.fn() }))
vi.mock('@/lib/echo/pending-attempts', () => ({ flushPendingEchoAttempts: vi.fn() }))
vi.mock('@/lib/echo/record-sound', () => ({ loadSoundLemmas: vi.fn(), recordEchoSound: vi.fn() }))
vi.mock('@/lib/echo/piper-tts', () => ({ isPiperSupported: () => false, DEFAULT_PIPER_VOICE: 'x' }))
vi.mock('@/lib/workspace/speech-recognition', () => ({ isSpeechRecognitionSupported: () => false }))

import * as Player from '../EchoMatchPlayer'
import type { AttemptSaveResult, AttemptSaveState } from '../EchoMatchPlayer'

const { AttemptSaveNotice, createAttemptSaver } = Player
const completeTake = (Player as unknown as { completeTake?: typeof import('../EchoMatchPlayer').completeTake }).completeTake

function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

type Payload = { sentenceId: string; attemptNumber: number }
function setup(results: Array<AttemptSaveResult | Error | Promise<AttemptSaveResult>>) {
  const states: AttemptSaveState[] = []
  const sent: Payload[] = []
  const save = vi.fn(async (p: Payload) => {
    sent.push(p)
    const r = results.shift()
    if (r instanceof Error) throw r
    return (await r) ?? { ok: true }
  })
  const saver = createAttemptSaver<Payload>({ save, onState: (s) => states.push(s) })
  return { saver, save, sent, states, last: () => states[states.length - 1] }
}
const html = (s: AttemptSaveState) => renderToStaticMarkup(<AttemptSaveNotice state={s} />)

describe('F01 — 시도 번호는 끝난 시도마다 한 번 · 저장 ACK 와 무관', () => {
  it('첫 저장 응답을 붙잡은 채 다시 녹음(reset) → 두 번째 시도 → 첫 응답이 늦게 와도 [1,2]', async () => {
    expect(typeof completeTake).toBe('function')
    const first = deferred<AttemptSaveResult>()
    const t = setup([first.promise, { ok: true }])
    const counts = new Map<string, number>()
    const take = (sentenceId: string) => {
      const attemptNumber = (counts.get(sentenceId) ?? 0) + 1 // 플레이어: scoredOutcome({ prevAttempts: counts.get ?? 0 }) → +1
      return completeTake!(counts, sentenceId, attemptNumber, t.saver, { sentenceId, attemptNumber }, () => true)
    }
    const p1 = take('s1')
    t.saver.reset() // 「다시」 · 다음 문장 — dropAttempt
    const p2 = take('s1')
    first.resolve({ ok: true })
    await Promise.all([p1, p2])
    expect(t.sent.map((p) => p.attemptNumber)).toEqual([1, 2])
    expect(counts.get('s1')).toBe(2)
  })

  it('첫 저장이 실패(모호)해도 번호는 이미 잡혔다 — 다음 시도는 2', async () => {
    const t = setup([{ ok: false, reason: 'insert failed' }, { ok: true }])
    const counts = new Map<string, number>()
    const n1 = (counts.get('s1') ?? 0) + 1
    await completeTake!(counts, 's1', n1, t.saver, { sentenceId: 's1', attemptNumber: n1 }, () => true)
    const n2 = (counts.get('s1') ?? 0) + 1
    await completeTake!(counts, 's1', n2, t.saver, { sentenceId: 's1', attemptNumber: n2 }, () => true)
    expect(t.sent.map((p) => p.attemptNumber)).toEqual([1, 2])
  })

  it('플레이어 배선 — 번호는 저장 시작 전에 잡고, 저장 콜백 안에서 올리지 않는다', () => {
    const c = readFileSync(join(__dirname, '../EchoMatchPlayer.tsx'), 'utf8').replace(/\r\n/g, '\n')
    expect(c).toMatch(/prevAttempts: attemptCountRef\.current\.get\(sentenceId\) \?\? 0,/)
    expect(c).toMatch(/completeTake\(\s*attemptCountRef\.current,\s*sentenceId,\s*outcome\.attemptNumber,\s*saverRef\.current,\s*(?:\/\/[^\n]*\n\s*)?\{ \.\.\.outcome\.save, attemptId: crypto\.randomUUID\(\)/)
    expect(c).not.toMatch(/\(\) => attemptCountRef\.current\.set\(/)
    expect(c).not.toMatch(/void saveEchoAttempt\(outcome\.save\)/)
  })
})

describe('F02 — 실패는 알리고 같은 시도 id 로 다시 저장(멱등)', () => {
  it('실패 → unconfirmed · 문구 · 다시 저장 버튼 → retry 는 같은 payload 를 한 번 더', async () => {
    const t = setup([new Error('network lost'), { ok: true }])
    const payload = { sentenceId: 's1', attemptNumber: 1 }
    await t.saver.start(payload, () => true)
    expect(t.last()).toEqual({ kind: 'unconfirmed' })
    const out = renderToStaticMarkup(<AttemptSaveNotice state={t.last()} onRetry={() => undefined} />)
    expect(out).toContain('아직 학습 기록에 저장하지 못했어요')
    expect(out).toContain('다시 저장')
    expect(out).toContain('role="status"')
    await t.saver.retry()
    expect(t.sent).toEqual([payload, payload])
    expect(t.states).toContainEqual({ kind: 'saving' })
    expect(t.last()).toEqual({ kind: 'none' })
  })

  it('다시 저장 연타 — 보내는 중에는 한 번만 · 성공 뒤 retry 는 아무것도 안 보낸다', async () => {
    const d = deferred<AttemptSaveResult>()
    const t = setup([{ ok: false, reason: 'x' }, d.promise])
    await t.saver.start({ sentenceId: 's1', attemptNumber: 1 }, () => true)
    const a = t.saver.retry()
    const b = t.saver.retry()
    d.resolve({ ok: true })
    await Promise.all([a, b])
    await t.saver.retry()
    expect(t.save).toHaveBeenCalledTimes(2)
  })

  it('정상 성공 · 비로그인(unauthenticated) → 알림 없음', async () => {
    for (const r of [{ ok: true }, { ok: false, reason: 'unauthenticated' }] as AttemptSaveResult[]) {
      const t = setup([r])
      await t.saver.start({ sentenceId: 's1', attemptNumber: 1 }, () => true)
      expect(t.last()).toEqual({ kind: 'none' })
      expect(html(t.last())).toBe('')
    }
  })

  it('늦은 응답 — reset 뒤 · 세대가 바뀐 뒤면 아무것도 보이지 않고 retry 도 없다', async () => {
    const d = deferred<AttemptSaveResult>()
    const t = setup([d.promise])
    const p = t.saver.start({ sentenceId: 's1', attemptNumber: 1 }, () => true)
    t.saver.reset()
    d.resolve({ ok: false, reason: 'late' })
    await p
    expect(t.last()).toEqual({ kind: 'none' })
    await t.saver.retry()
    expect(t.save).toHaveBeenCalledTimes(1)

    const d2 = deferred<AttemptSaveResult>()
    const t2 = setup([d2.promise])
    let live = true
    const p2 = t2.saver.start({ sentenceId: 's1', attemptNumber: 1 }, () => live)
    live = false
    d2.reject(new Error('late'))
    await p2
    expect(t2.last()).toEqual({ kind: 'none' })
  })

  it('플레이어 배선 — 알림은 점수 카드 아래 · 다시 저장 연결 · 진입 시 대기열 재전송 · 시도 종료가 상태를 닫는다', () => {
    const c = readFileSync(join(__dirname, '../EchoMatchPlayer.tsx'), 'utf8').replace(/\r\n/g, '\n')
    expect(c).toMatch(/<ScoreCard [^\n]*\/>\}\n\s+\{phase === 'scored' && <AttemptSaveNotice state=\{saveState\} onRetry=\{\(\) => void saverRef\.current\?\.retry\(\)\} \/>\}/)
    expect(c).toContain('void flushPendingEchoAttempts()')
    expect(c.slice(c.indexOf('function dropAttempt()'), c.indexOf('function handleRetry()'))).toContain('saverRef.current?.reset()')
  })
})
