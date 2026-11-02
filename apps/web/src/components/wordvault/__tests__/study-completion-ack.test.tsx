// apps/web/src/components/wordvault/__tests__/study-completion-ack.test.tsx
// @vitest-environment node
// T-0433 — 완료 화면은 실제 저장 확인(ACK) 상태를 보이고, 남은 원래 평가만 다시 보낸다.
// 실제 WordVaultStudyClient → StudyMode 합성을 실제 Chromium 에 마운트해 실제 http://127.0.0.1 서버로 띄운다. 대기열(session-storage) ·
// flush-session · push-owned · FSRS applyReview · 인증 경계는 실제, 서버 액션 · Supabase 브라우저 인증 · 음성 · 라우터는 대역이다
// (실제 Auth · DB · 서버 FSRS 적용 없음). 하네스는 output/claude-team/wordvault-study-ack-recovery/ 에 있다.
// 기준선(수정 전 main 4dd75a64 의 세 원본)은 응답 전 · 실패 · 부분 ACK 에서도 「간격에 맞춰 다시 만난다」를 약속하고 다시 보낼 길이 없어야 한다.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const WEB = path.resolve(__dirname, '../../../..')
const REPO = path.resolve(WEB, '../..')
const HARNESS = path.join(REPO, 'output/claude-team/wordvault-study-ack-recovery')
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 't0433-'))

interface Snap {
  done: boolean; phase: string | null; statusRole: string | null; status: string | null; promisesInterval: boolean; showsServerError: boolean
  retry: { text: string; disabled: string | null } | null; links: string[]
  calls: { word: string; rating: number; at: string; owner?: string }[][]
  applyReview: number; cacheCard: number; enqueue: { word: string; rating: number; at: string }[]
  queue: { word: string; owner?: string; rating: number; at: string }[]
}
type Results = Record<string, Record<string, Snap | unknown>>
interface Run { manifest: { source_ref: string; sources_sha256: Record<string, string> }; results: Results; pc: Record<string, Record<string, unknown>> }

function run(mode: 'baseline' | 'current'): Run {
  const env = { ...process.env, T0433_HARNESS_DIR: TMP, T0433_SHOT_DIR: TMP, T0433_RUN_OUT: path.join(TMP, `run-${mode}.json`) }
  const tsx = path.join(REPO, 'node_modules/tsx/dist/cli.mjs')
  execFileSync(process.execPath, [tsx, '--tsconfig', 'scripts/tsconfig.harness.json', path.join(HARNESS, 'build-harness.mts'), ...(mode === 'baseline' ? ['--baseline'] : [])], { cwd: WEB, env, stdio: 'pipe' })
  execFileSync(process.execPath, [path.join(HARNESS, 'run-harness.mjs'), mode], { cwd: REPO, env, stdio: 'pipe', maxBuffer: 1 << 26 })
  return JSON.parse(fs.readFileSync(env.T0433_RUN_OUT, 'utf8')) as Run
}
const s = (r: Run, scenario: string, step: string) => r.results[scenario][step] as Snap
const LINKS = ['/wordvault', '/wordvault/browse', '/library/scripts']

let baseline: Run
let current: Run
beforeAll(() => {
  baseline = run('baseline')
  current = run('current')
}, 600_000)

describe('기준선 반례(4dd75a64)', () => {
  it('기준선 원문은 수정 전 커밋의 세 원본이다', () => {
    expect(baseline.manifest.source_ref).toBe('4dd75a64f5bd6aae967138b90e45cbacfe0c3dc9')
    expect(baseline.manifest.sources_sha256).toEqual({
      study: 'deb157da02f4a26359b66789284aeb5e69d556ff1a9c41613098caa1432f3999',
      client: '193bf950474ca413a79d776ec5f1793b4e4cb5b57eef462e3b334e4ec9f25274',
      flush: '95b159442d9c0b7c0e9c99d125894782cae8e0200e2fbcb39ac7d3a99cadfa2b',
    })
    expect(current.manifest.source_ref).toBe('worktree')
  })
  it.each([
    ['partial_then_retry', 'pending'], ['partial_then_retry', 'partial'], ['failure', 'fail'], ['mismatched_ack', 'mismatched'],
    ['counts_without_ack', 'counts'], ['a_to_b_late', 'late'], ['signout_unconfirmed', 'out'],
  ])('%s/%s: 저장 확인 없이 일정 반영을 약속하고 다시 보낼 단추가 없다', (scenario, step) => {
    const r = s(baseline, scenario, step)
    expect(r.promisesInterval).toBe(true)
    expect(r.retry).toBeNull()
  })
  it('부분 ACK 뒤 남은 평가는 이 화면에서 보낼 길이 없다(액션 1회 · 큐에 2개 남음)', () => {
    const r = s(baseline, 'partial_then_retry', 'final')
    expect(r.calls).toHaveLength(1)
    expect(r.queue.map((q) => q.word)).toEqual(['lantern', 'meadow'])
  })
})

describe('수정 후: 마지막 평가 → 확인 중 → 부분 ACK → 남은 것만 다시 보내기 → 모두 확인', () => {
  it('완료는 곧바로 보이고, 응답 전에는 확인 중(약속 없음) · 링크 그대로', () => {
    const r = s(current, 'partial_then_retry', 'pending')
    expect([r.done, r.phase, r.statusRole, r.promisesInterval, r.retry]).toEqual([true, 'checking', 'status', false, null])
    expect(r.links).toEqual(LINKS)
  })
  it('부분 ACK: 미확인 2개 · 다시 보내기 단추 하나 · 확인된 harbor 만 큐에서 빠진다', () => {
    const r = s(current, 'partial_then_retry', 'partial')
    expect([r.phase, r.promisesInterval, r.retry?.text]).toEqual(['unconfirmed', false, '남은 평가 2개 다시 보내기'])
    expect(r.queue.map((q) => [q.word, q.owner])).toEqual([['lantern', 'viewer-a'], ['meadow', 'viewer-a']])
    expect(r.links).toEqual(LINKS)
  })
  it('다시 보내기: Enter + Space + click×2 → 액션 1회 · 남은 원래 평가(같은 rating · reviewedAt)만 · apply/cache/enqueue 0 증가', () => {
    const partial = s(current, 'partial_then_retry', 'partial')
    const r = s(current, 'partial_then_retry', 'retrying')
    expect(r.calls).toHaveLength(2)
    const original = Object.fromEntries(partial.enqueue.map((e) => [e.word, e]))
    expect(r.calls[1].map((i) => [i.word, i.rating, i.at])).toEqual(['lantern', 'meadow'].map((w) => [w, original[w].rating, original[w].at]))
    expect([r.applyReview, r.cacheCard, r.enqueue.length]).toEqual([3, 3, 3])
    expect(r.retry).toEqual({ text: '보내는 중…', disabled: 'true' })
  })
  it('전체 ACK 뒤에만 「모두 저장 · 간격에 맞춰」를 말하고 단추를 거둔다 · 초점은 상태 문장으로', () => {
    const r = s(current, 'partial_then_retry', 'final')
    expect([r.phase, r.promisesInterval, r.retry, r.queue]).toEqual(['acknowledged', true, null, []])
    expect(r.calls).toHaveLength(2)
    expect(current.results.partial_then_retry.focusAfter).toBe('study-done-ack')
    expect(current.results.partial_then_retry.pageErrors).toEqual([])
  })
})

describe('수정 후: 확인이 아닌 응답은 모두 저장됐다고 말하지 않는다', () => {
  it.each([['failure', 'fail'], ['throw_then_retry_fail', 'first'], ['throw_then_retry_fail', 'second'], ['mismatched_ack', 'mismatched'], ['counts_without_ack', 'counts']])('%s/%s: 미확인 3개 · 큐 보존 · 서버 원문 없음', (scenario, step) => {
    const r = s(current, scenario, step)
    expect([r.phase, r.promisesInterval, r.showsServerError, r.retry?.text]).toEqual(['unconfirmed', false, false, '남은 평가 3개 다시 보내기'])
    expect(r.queue.map((q) => q.word)).toEqual(['harbor', 'lantern', 'meadow'])
    expect(r.links).toEqual(LINKS)
  })
  it('큐에서 사라진 범위 키(meadow)는 다시 만들지 않고 미확인으로 남는다 · 보낼 원래 항목이 없으면 서버를 부르지 않는다', () => {
    const a = s(current, 'missing_queued_key', 'afterRetry')
    expect(a.calls.map((c) => c.map((i) => i.word))).toEqual([['harbor', 'lantern', 'meadow'], ['lantern']])
    expect([a.phase, a.retry?.text, a.enqueue.length, a.applyReview]).toEqual(['unconfirmed', '남은 평가 1개 다시 보내기', 3, 3])
    const b = s(current, 'missing_queued_key', 'afterSecondRetry')
    expect([b.phase, b.calls.length, b.promisesInterval, b.queue]).toEqual(['unconfirmed', 2, false, []])
  })
})

describe('F02 — 대기열 쓰기 실패가 있으면 보낸 평가를 모두 ACK 받아도 「모두 저장」이 아니다', () => {
  it('기준선: 세 번째 평가가 큐에 없는데도 간격 반영을 약속한다', () => {
    const r = s(baseline, 'capture_quota_failure', 'after')
    expect(r.queue.map((q) => q.word)).not.toContain('meadow')
    expect(r.promisesInterval).toBe(true)
  })
  it('수정 후: 미확인 · 간격 약속 없음 · meadow 를 다시 넣거나 다시 매기지 않는다', () => {
    const r = s(current, 'capture_quota_failure', 'after')
    expect(r.calls.map((c) => c.map((i) => i.word))).toEqual([['harbor', 'lantern']])
    expect([r.phase, r.promisesInterval, r.retry]).toEqual(['unconfirmed', false, null])
    expect(r.status).toContain('이 기기에 남기지 못한 평가')
    expect([r.applyReview, r.cacheCard, r.enqueue.length]).toEqual([3, 3, 3])
    expect(r.queue).toEqual([])
    expect(current.results.capture_quota_failure.pageErrors).toEqual([])
  })
})

describe('수정 후: 계정 · 자료 · 수명 경계', () => {
  it('A→B 뒤 A 의 늦은 전체 ACK: B 화면에 「모두 저장」 · 다시 보내기 없음 · B 의 항목은 그대로', () => {
    for (const step of ['switched', 'late', 'afterClick']) {
      const r = s(current, 'a_to_b_late', step)
      expect([r.phase, r.promisesInterval, r.retry]).toEqual(['identity-unavailable', false, null])
      expect(r.calls).toHaveLength(1)
      expect(r.queue.filter((q) => q.owner === 'viewer-b').map((q) => q.word)).toEqual(['apple'])
    }
  })
  it('미확인 상태에서 로그아웃: 단추를 거두고 보내지 않는다', () => {
    const r = s(current, 'signout_unconfirmed', 'afterClick')
    expect([r.phase, r.retry, r.calls.length]).toEqual(['identity-unavailable', null, 1])
    expect(r.queue.map((q) => q.word)).toEqual(['lantern', 'meadow'])
  })
  it('자료가 바뀐 뒤 옛 완주 응답이 와도 새 학습 화면을 덮지 않는다 · 언마운트 뒤 응답도 오류 없음', () => {
    const late = s(current, 'props_change_late', 'late')
    expect([late.done, late.phase, late.promisesInterval]).toEqual([false, null, false])
    expect(current.results.props_change_late.studyCardStill).toBe(true)
    expect(current.results.props_change_late.pageErrors).toEqual([])
    expect(current.results.unmount_late.pageErrors).toEqual([])
  })
})

describe('PC 1280 / 1440 (실제 앱 CSS)', () => {
  it.each(['1280', '1440'])('%s: Tab 으로 다시 보내기 도달 · 44px · 초점 표시 · Space 1회 · 상태 영역 · 넘침 없음 · 링크 44px', (w) => {
    const p = current.pc[w] as Record<string, never> & { retryFocus: { h: number; w: number; outlineOk: boolean }; statusFocus: { outlineOk: boolean }; overflow: { scrollW: number; clientW: number }; overflowAfter: { scrollW: number; clientW: number }; linkSizes: { h: number }[]; acknowledged: Snap; retrying: Snap; unconfirmed: Snap }
    expect(p.tabReachedRetry).toBe(true)
    expect(p.retryFocus.h).toBeGreaterThanOrEqual(44)
    expect(p.retryFocus.w).toBeGreaterThanOrEqual(44)
    expect(p.retryFocus.outlineOk).toBe(true)
    expect(p.unconfirmed.statusRole).toBe('status')
    expect(p.retrying.calls).toHaveLength(2)
    expect(p.acknowledged.phase).toBe('acknowledged')
    expect(p.focusAfter).toBe('study-done-ack')
    expect(p.statusFocus.outlineOk).toBe(true)
    expect(p.overflow.scrollW).toBeLessThanOrEqual(p.overflow.clientW)
    expect(p.overflowAfter.scrollW).toBeLessThanOrEqual(p.overflowAfter.clientW)
    for (const l of p.linkSizes) expect(l.h).toBeGreaterThanOrEqual(44)
    expect(p.pageErrors).toEqual([])
  })
})
