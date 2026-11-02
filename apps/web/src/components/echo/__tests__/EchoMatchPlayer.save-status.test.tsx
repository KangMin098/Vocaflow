// apps/web/src/components/echo/__tests__/EchoMatchPlayer.save-status.test.tsx
// T-0438 — 이번 시도 점수 저장 실패를 성공처럼 숨기지 않는다. 실제 저장기(createAttemptSaver) · 실제 알림 컴포넌트를 쓰고
// 전송(saveEchoAttempt)만 통제한다. vitest 가 node 환경이라 플레이어 배선은 소스로 고정한다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/echo/audio-recorder', () => ({}))
vi.mock('@/lib/echo/save-attempt', () => ({ saveEchoAttempt: vi.fn(), finalizeEchoSession: vi.fn() }))
vi.mock('@/lib/echo/record-sound', () => ({ loadSoundLemmas: vi.fn(), recordEchoSound: vi.fn() }))
vi.mock('@/lib/echo/piper-tts', () => ({ isPiperSupported: () => false, DEFAULT_PIPER_VOICE: 'x' }))
vi.mock('@/lib/workspace/speech-recognition', () => ({ isSpeechRecognitionSupported: () => false }))

import { AttemptSaveNotice, createAttemptSaver, type AttemptSaveResult, type AttemptSaveState } from '../EchoMatchPlayer'

function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

function setup(results: Array<AttemptSaveResult | Error | Promise<AttemptSaveResult>>) {
  const states: AttemptSaveState[] = []
  const save = vi.fn(async (_payload: { n: number }) => {
    void _payload
    const r = results.shift()
    if (r instanceof Error) throw r
    return (await r) ?? { ok: true }
  })
  const saver = createAttemptSaver<{ n: number }>({ save, onState: (s) => states.push(s) })
  const onOk = vi.fn()
  const last = () => states[states.length - 1]
  return { saver, save, onOk, states, last }
}

const html = (s: AttemptSaveState) => renderToStaticMarkup(<AttemptSaveNotice state={s} onRetry={() => undefined} />)

describe('저장 결과가 학습자에게 그대로 보인다', () => {
  it('1 ok → 알림 없음 · 시도 번호 확정', async () => {
    const t = setup([{ ok: true }])
    await t.saver.start({ n: 1 }, t.onOk, () => true)
    expect(t.last()).toEqual({ kind: 'none' })
    expect(t.onOk).toHaveBeenCalledTimes(1)
    expect(html(t.last())).toBe('')
  })

  it('2 {ok:false} → 알림 · 다시 저장 단추(44px · 보이는 초점)', async () => {
    const t = setup([{ ok: false, reason: 'insert failed' }])
    await t.saver.start({ n: 1 }, t.onOk, () => true)
    expect(t.last()).toEqual({ kind: 'failed', retrying: false })
    const out = html(t.last())
    expect(out).toContain('저장되지 않았어요')
    expect(out).toContain('다시 저장')
    expect(out).toContain('min-h-[44px]')
    expect(out).toContain('focus-visible:ring-2')
    expect(out).toContain('role="status"')
  })

  it('3 throw → 알림 · 처리되지 않은 거부 없음', async () => {
    const t = setup([new Error('network')])
    await expect(t.saver.start({ n: 1 }, t.onOk, () => true)).resolves.toBeUndefined()
    expect(t.last()).toEqual({ kind: 'failed', retrying: false })
  })

  it('4 retry → ok 는 알림을 지우고, retry → 실패는 알림을 남긴다 · 같은 기록을 다시 보낸다', async () => {
    const t = setup([{ ok: false, reason: 'x' }, { ok: false, reason: 'y' }, { ok: true }])
    await t.saver.start({ n: 7 }, t.onOk, () => true)
    await t.saver.retry()
    expect(t.last()).toEqual({ kind: 'failed', retrying: false })
    expect(t.onOk).not.toHaveBeenCalled()
    await t.saver.retry()
    expect(t.last()).toEqual({ kind: 'none' })
    expect(t.onOk).toHaveBeenCalledTimes(1)
    expect(t.save.mock.calls.map((c) => c[0])).toEqual([{ n: 7 }, { n: 7 }, { n: 7 }])
  })

  it('5 같은 프레임 두 번 누름 → 재전송 한 번 · 진행 중 단추는 비활성', async () => {
    const d = deferred<AttemptSaveResult>()
    const t = setup([{ ok: false, reason: 'x' }, d.promise])
    await t.saver.start({ n: 1 }, t.onOk, () => true)
    const a = t.saver.retry()
    const b = t.saver.retry()
    expect(t.save).toHaveBeenCalledTimes(2)
    expect(t.last()).toEqual({ kind: 'failed', retrying: true })
    expect(html(t.last())).toContain('disabled=""')
    d.resolve({ ok: true })
    await Promise.all([a, b])
    expect(t.save).toHaveBeenCalledTimes(2)
    expect(t.last()).toEqual({ kind: 'none' })
  })

  it('6 늦은 실패: 다음 문장 · 다시(reset) 뒤나 세대가 바뀐 뒤면 아무것도 보이지 않는다', async () => {
    const d1 = deferred<AttemptSaveResult>()
    const t = setup([d1.promise])
    const p = t.saver.start({ n: 1 }, t.onOk, () => true)
    t.saver.reset()
    d1.resolve({ ok: false, reason: 'late' })
    await p
    expect(t.last()).toEqual({ kind: 'none' })

    const d2 = deferred<AttemptSaveResult>()
    const t2 = setup([d2.promise])
    let current = true
    const p2 = t2.saver.start({ n: 1 }, t2.onOk, () => current)
    current = false
    d2.resolve({ ok: false, reason: 'late' })
    await p2
    expect(t2.last()).toEqual({ kind: 'none' })
    expect(t2.onOk).not.toHaveBeenCalled()
  })

  it('7 비로그인(unauthenticated) → 지금처럼 조용히 · 시도 번호 그대로', async () => {
    const t = setup([{ ok: false, reason: 'unauthenticated' }])
    await t.saver.start({ n: 1 }, t.onOk, () => true)
    expect(t.last()).toEqual({ kind: 'none' })
    expect(t.onOk).not.toHaveBeenCalled()
  })

  it('8 실패 뒤 시도 번호는 오르지 않는다 — 플레이어는 확인된 저장에서만 attemptCountRef 를 올린다', async () => {
    const t = setup([{ ok: false, reason: 'x' }])
    await t.saver.start({ n: 3 }, t.onOk, () => true)
    expect(t.onOk).not.toHaveBeenCalled()

    const c = readFileSync(join(__dirname, '../EchoMatchPlayer.tsx'), 'utf8')
    expect(c).not.toMatch(/void saveEchoAttempt\(/)
    expect((c.match(/attemptCountRef\.current\.set\(/g) ?? []).length).toBe(1)
    expect(c).toMatch(/saverRef\.current\?\.start\(\s*outcome\.save,\s*\(\) => attemptCountRef\.current\.set\(sentenceId, outcome\.attemptNumber\),\s*\(\) => gen === runGenRef\.current && authGuard\.isCurrent\(saveAuth\),/)
    // 점수 카드는 그대로 두고 알림을 그 아래 덧붙인다 · 시도를 끝내는 모든 길(dropAttempt)이 저장 상태를 닫는다
    expect(c).toMatch(/<ScoreCard [^\n]*\/>\}\n\s+\{phase === 'scored' && <AttemptSaveNotice state=\{saveState\}/)
    expect(c.slice(c.indexOf('function dropAttempt()'), c.indexOf('function handleRetry()'))).toContain('saverRef.current?.reset()')
  })
})
