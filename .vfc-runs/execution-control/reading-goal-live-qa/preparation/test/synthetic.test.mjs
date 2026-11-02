// .vfc-runs/execution-control/reading-goal-live-qa/preparation/test/synthetic.test.mjs
// T-0384 합성 증명 — 대역 드라이버만. 실제 Auth · RLS · PostgREST · Next 통과를 주장하지 않는다.
//   node --test test/synthetic.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { runFlow } from '../lib/flow.mjs'
import { APPROVED_SQL_SHA256, checkBudget, checkSourcePin, containsSecretLike, createAnalyticsBlocker, sanitizeTerminal } from '../lib/guards.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const pinned = JSON.parse(fs.readFileSync(path.join(here, '..', 'source-pin.json'), 'utf8'))
const scope = JSON.parse(fs.readFileSync(path.join(here, '..', 'scope.proposed.json'), 'utf8'))
const finalPin = { ...pinned, provisional: false }
const GOAL = '11111111-2222-4333-8444-555555555555'
const KEY = '99999999-8888-4777-8666-555555555555'
let clock = 0
const now = () => new Date(Date.UTC(2026, 10, 2, 0, 0, clock++)).toISOString()
const cfg = (o = {}) => ({ manifest: finalPin, approvedScope: scope, runScope: scope, now, approvalBound: true, ...o })

/** 합성 세계 — A/B 원장 · 컨텍스트 · 분석 요청 */
function world(o = {}) {
  const ledger = { A: o.aExisting ? [{ goalId: 'eeeeeeee-0000-4000-8000-000000000000', revision: 1, templateId: 'C-RD1', action: 'create', lifecycle: 'active' }] : [], B: [] }
  const closed = []
  const latest = (rows) => Object.values(rows.reduce((m, r) => ((m[r.goalId] = !m[r.goalId] || m[r.goalId].revision < r.revision ? r : m[r.goalId]), m), {}))
  const ctx = (acct) => {
    const blocker = createAnalyticsBlocker()
    let leaked = 0
    const nav = async () => {
      blocker.onNavigate()
      // 화면 진입 때 ScreenViewTracker 가 보내는 분석 요청
      for (const u of ['/api/analytics/event', 'https://eu.i.posthog.com/e/']) if (!blocker.onRequest(u)) leaked++
    }
    const write = (action, outcome, sends = 1) => {
      if (outcome === 'appended') {
        const prev = ledger[acct].filter((r) => r.goalId === GOAL).length
        ledger[acct].push({ goalId: GOAL, revision: prev + 1, templateId: 'C-RD1', action, lifecycle: action === 'pause' ? 'paused' : 'active', requestKey: KEY })
      }
      return { outcome, sends, goalId: GOAL, requestKey: KEY }
    }
    return {
      account: acct,
      blocker,
      unblockedAnalytics: () => leaked,
      close: () => closed.push(acct),
      freshLogin: async () => o.loginFail !== acct,
      sessionMarginMinutes: async () => o.margin?.[acct] ?? 55,
      navigate: async () => {
        if (o.navigateBeforeArm === acct) {
          /* 이미 nav 됨 */
        }
        await nav()
      },
      load: async () => ({ state: o.loadState?.[acct] ?? 'own', goals: latest(ledger[acct]), history: [...ledger[acct]] }),
      reload: async () => (o.reloadLoses ? { state: 'own', goals: [], history: [] } : { state: 'own', goals: latest(ledger[acct]), history: [...ledger[acct]] }),
      create: async () => write('create', o.create ?? 'appended', o.createSends ?? 1),
      pause: async () => write('pause', o.pause ?? 'appended'),
      resume: async () => write('resume', o.resume ?? 'appended'),
      statusByRequestKey: async () => ({ status: o.bKeyStatus ?? 'absent' }),
      displayContainsForeign: async () => Boolean(o.bDisplayLeak),
    }
  }
  const d = {
    pagePath: '/library',
    sourceActual: async () => ({ commit: finalPin.commit, files: { ...finalPin.files, ...(o.fileOverride ?? {}) } }),
    newContext: async (acct) => {
      const c = ctx(acct)
      if (o.navigateBeforeArm === acct) c.blocker.onNavigate()
      return c
    },
    ledgerCounts: async () => ({ A: ledger.A.length, B: ledger.B.length + (o.bWrites ?? 0) }),
    authObservations: () => ({ refreshObserved: false, tokenRotationObserved: false }),
  }
  return { d, ledger, closed }
}

const terminalOk = (r) => {
  for (const k of ['contract', 'phase', 'result', 'startedAt', 'endedAt', 'counters', 'phasesCompleted', 'cleanup']) assert.ok(k in r, `missing ${k}`)
  assert.equal(containsSecretLike(r), false, 'terminal must not contain id/token/email/cookie')
}

test('정상 흐름 — A 3행 · B 0행 · 분석 탐색 전 차단 · 완료', async () => {
  const { d, ledger, closed } = world()
  const r = await runFlow(d, cfg())
  assert.equal(r.result, 'completed', r.stopReason)
  assert.equal(r.pass, true)
  assert.equal(ledger.A.length, 3)
  assert.equal(ledger.B.length, 0)
  assert.deepEqual(r.budget.problems, [])
  assert.equal(r.analytics.A.armedBeforeNavigation, true)
  assert.equal(r.analytics.A.blocked, 2)
  assert.equal(r.analytics.unblockedAnalytics, 0)
  assert.equal(r.authEffects.serverSideAuditEffects, 'UNKNOWN_NOT_OBSERVABLE')
  assert.deepEqual(r.counters.confirmed, { create: 1, pause: 1, resume: 1 })
  assert.equal(r.counters.uncertain, 0)
  assert.deepEqual(closed.sort(), ['A', 'B'])
  terminalOk(r)
})

test('승인 결속 없음 · 범위 불일치 · 원본 고정 불일치/잠정 → 쓰기 전 정지', async () => {
  for (const [c, reason, o] of [
    [cfg({ approvalBound: false }), 'approval_not_bound', {}],
    [cfg({ runScope: { ...scope, budget: { ...scope.budget, A_new_reading_goal_revision_rows: 4 } } }), 'scope_mismatch', {}],
    [cfg(), 'source:hash_mismatch:apps/web/src/middleware.ts', { fileOverride: { 'apps/web/src/middleware.ts': '0'.repeat(64) } }],
    [cfg({ manifest: { ...pinned, provisional: true } }), 'source:pin_provisional', {}],
  ]) {
    const { d, ledger } = world(o)
    const r = await runFlow(d, c)
    assert.equal(r.result, 'stopped')
    assert.equal(r.stopReason, reason)
    assert.equal(r.pass, false)
    assert.equal(ledger.A.length, 0)
    terminalOk(r)
  }
})

test('A 에 기존 C-RD1 목표 → 만들기 전 정지(기존 목표를 바꾸지 않음)', async () => {
  const { d, ledger } = world({ aExisting: true })
  const r = await runFlow(d, cfg())
  assert.equal(r.stopReason, 'a_existing_goal')
  assert.equal(ledger.A.length, 1)
  assert.equal(r.counters.attempted.create, 0)
  terminalOk(r)
})

test('중복 전송 · 결과 불명 · 충돌 → 그 자리 정지, 다시 보내지 않음, 부분 정지는 PASS 아님', async () => {
  for (const [o, reason, phasesBefore] of [
    [{ createSends: 2 }, 'create_duplicate_send', 5],
    [{ create: 'unconfirmed' }, 'create_unconfirmed', 5],
    [{ pause: 'unconfirmed' }, 'pause_unconfirmed', 7],
    [{ resume: 'conflict' }, 'resume_conflict', 8],
    [{ pause: 'replayed' }, 'pause_replayed', 7],
  ]) {
    const { d } = world(o)
    const r = await runFlow(d, cfg())
    assert.equal(r.result, 'stopped')
    assert.equal(r.stopReason, reason)
    assert.equal(r.pass, false)
    assert.equal(r.phasesCompleted.length, phasesBefore)
    assert.ok(!r.phasesCompleted.includes('verify'))
    const sent = r.counters.attempted
    assert.ok(sent.create <= 2 && sent.pause <= 1 && sent.resume <= 1)
    terminalOk(r)
  }
})

test('B 격리 — A 목표가 보이거나 키 상태가 absent 가 아니면(unavailable 포함) 정지', async () => {
  for (const [o, reason] of [
    [{ bKeyStatus: 'unavailable' }, 'b_key_status_unavailable'],
    [{ bKeyStatus: 'found' }, 'b_key_status_found'],
    [{ bDisplayLeak: true }, 'b_display_shows_a'],
    [{ bWrites: 1 }, 'budget:b_wrote'],
  ]) {
    const { d } = world(o)
    const r = await runFlow(d, cfg())
    assert.equal(r.stopReason, reason)
    assert.equal(r.pass, false)
    terminalOk(r)
  }
})

test('다시 읽기에서 저장이 안 보이면 정지 · 분석 차단이 탐색 뒤 무장되면 정지', async () => {
  const a = await runFlow(world({ reloadLoses: true }).d, cfg())
  assert.equal(a.stopReason, 'reload_1_not_persisted')
  const b = await runFlow(world({ navigateBeforeArm: 'A' }).d, cfg())
  assert.equal(b.stopReason, 'analytics_not_armed_before_navigation')
  assert.equal(b.pass, false)
  terminalOk(a)
  terminalOk(b)
})

test('위생 처리 — 허용 키 외 · id · 토큰 · 이메일 · 쿠키 제거', () => {
  // 비밀처럼 보이는 합성 값은 실행 때 조립한다(저장소 비밀 검사가 원문 픽스처를 잡지 않게) — 실제 값 아님
  const seg = (c) => c.repeat(12)
  const fakeJwt = ['ey' + 'J' + seg('a'), 'ey' + 'J' + seg('b'), seg('c')].join('.')
  const fakeCookie = ['sb', 'abc', 'auth', 'token'].join('-') + '=' + seg('z')
  const fakeEmail = ['qa', 'example.test'].join('@')
  const r = sanitizeTerminal({ phase: `x ${GOAL}`, result: fakeJwt, stopReason: `${fakeEmail} ${fakeCookie}`, rawBody: { a: 1 }, pass: false })
  assert.equal(r.result, '[jwt]')
  assert.equal(r.stopReason, '[email] sb-abc-auth-token=[cookie]')
  assert.equal('rawBody' in r, false)
  assert.equal(containsSecretLike(r), false)
  assert.match(r.phase, /\[id\]/)
})

test('원본 고정 — 실제 SQL sha 와 다르면 정지 · 예산 검사 단위', () => {
  assert.equal(finalPin.files['supabase/migrations/20261101235535_r0_reading_goal_revision.sql'], APPROVED_SQL_SHA256)
  const bad = { ...finalPin, files: { ...finalPin.files, 'supabase/migrations/20261101235535_r0_reading_goal_revision.sql': '1'.repeat(64) } }
  assert.ok(checkSourcePin(bad, { commit: bad.commit, files: bad.files }).problems.includes('sql_pin_not_approved_sha'))
  assert.deepEqual(checkBudget({ A: 0, B: 0 }, { A: 4, B: 0 }, 3).problems, ['a_over_budget', 'a_count_unexpected'])
})

test('결과 불명 전송은 confirmed 가 아니라 uncertain 으로 센다 · 세션 여유 부족은 쓰기 전 정지', async () => {
  const u = await runFlow(world({ pause: 'unconfirmed' }).d, cfg())
  assert.deepEqual(u.counters.confirmed, { create: 1, pause: 0, resume: 0 })
  assert.equal(u.counters.attempted.pause, 1)
  assert.equal(u.counters.uncertain, 1)
  const w = world({ margin: { A: 5 } })
  const m = await runFlow(w.d, cfg())
  assert.equal(m.stopReason, 'session_margin_insufficient_a')
  assert.equal(w.ledger.A.length, 0)
  terminalOk(u)
  terminalOk(m)
})
