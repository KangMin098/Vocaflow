// .vfc-runs/execution-control/reading-goal-live-qa/preparation/lib/flow.mjs
//
// 한 번만 도는 실행 흐름(T-0384 준비) — 드라이버 주입. 여기서는 네트워크를 열지 않는다.
//   A: 탐색 전 분석 차단 → 새 로그인 1회 → 기존 C-RD1 목표 있으면 쓰기 전 STOP → 만들기 → 다시 읽기 → 멈추기 → 다시 시작 → 다시 읽기/기록
//   B: 별도 컨텍스트 · 새 로그인 1회 → 자기 목표 읽기 + A 요청 키 상태 읽기 → A 데이터 없음(빈 B 가 아니라 A 부재) · 화면에 A 내용 없음
//   어떤 단계든 저장 결과가 확정 저장이 아니면 그 자리에서 멈춘다 — 다시 보내기 · 새 키 · 재무장 없음.
//   모든 종료 경로는 위생 처리된 phase · result · 시각 · 카운터 · 정리 결과를 남긴다.
import { BUDGET, CONTRACT, checkBudget, checkScope, checkSourcePin, sanitizeTerminal } from './guards.mjs'

const SAVED = new Set(['appended'])

class Stop extends Error {
  constructor(reason) {
    super(reason)
    this.reason = reason
  }
}

/**
 * @param {object} d   드라이버(실제 실행 때만 실제 구현 — 준비 단계는 합성 대역)
 * @param {object} cfg { manifest, approvedScope, runScope, now: () => string, approvalBound: boolean }
 */
export async function runFlow(d, cfg) {
  const t0 = cfg.now()
  const counters = { sends: { create: 0, pause: 0, resume: 0 }, logins: { A: 0, B: 0 }, ledgerBefore: null, ledgerAfter: null }
  const done = []
  let phase = 'preflight'
  const owned = []
  const authEffects = { freshLogins: counters.logins, refreshObserved: null, tokenRotationObserved: null, serverSideAuditEffects: 'UNKNOWN_NOT_OBSERVABLE' }
  let analytics = null
  let budget = null
  const step = (p) => {
    phase = p
  }
  const finish = (result, stopReason) => {
    const cleanup = []
    for (const c of owned.reverse()) {
      try {
        c.close()
        cleanup.push('closed')
      } catch {
        cleanup.push('close_failed')
      }
    }
    const pass = result === 'completed'
    return sanitizeTerminal({
      contract: CONTRACT,
      phase,
      result,
      stopReason: stopReason ?? null,
      startedAt: t0,
      endedAt: cfg.now(),
      counters,
      analytics,
      budget,
      authEffects,
      unknowns: ['server_side_auth_audit', 'middleware_cookie_refresh_db_effect', 'trigger_side_effects_beyond_ledger'],
      phasesCompleted: [...done],
      pass,
      cleanup,
    })
  }
  try {
    // 준비 단계 · 실행 SHA 결속 없는 실행은 시작하지 않는다
    if (!cfg.approvalBound) throw new Stop('approval_not_bound')
    const sc = checkScope(cfg.approvedScope, cfg.runScope)
    if (!sc.ok) throw new Stop(sc.problems[0])
    done.push('preflight')

    step('source_pin')
    const pin = checkSourcePin(cfg.manifest, await d.sourceActual())
    if (!pin.ok) throw new Stop(`source:${pin.problems[0]}`)
    done.push('source_pin')

    step('analytics_block')
    const a = await d.newContext('A')
    owned.push(a)
    a.blocker.arm() // 탐색 전
    done.push('analytics_block')

    step('login_a')
    counters.logins.A++
    if (!(await a.freshLogin())) throw new Stop('login_a_failed')
    await a.navigate(d.pagePath)
    done.push('login_a')

    step('a_existing_check')
    const before = await a.load()
    if (before.state !== 'own') throw new Stop(`a_load_${before.state}`)
    if (before.goals.some((g) => g.templateId === 'C-RD1')) throw new Stop('a_existing_goal')
    counters.ledgerBefore = { A: before.history.length, B: null }
    done.push('a_existing_check')

    const write = async (kind, act) => {
      step(kind)
      const r = await act()
      counters.sends[kind] = r.sends
      if (r.sends > 1) throw new Stop(`${kind}_duplicate_send`)
      if (!SAVED.has(r.outcome)) throw new Stop(`${kind}_${r.outcome}`) // unconfirmed · conflict · replayed · invalid — 다시 보내지 않는다
      done.push(kind)
      return r
    }
    const created = await write('create', () => a.create())

    step('reload_1')
    const r1 = await a.reload()
    const g1 = r1.goals.find((g) => g.goalId === created.goalId)
    if (r1.state !== 'own' || !g1 || g1.lifecycle !== 'active') throw new Stop('reload_1_not_persisted')
    done.push('reload_1')

    await write('pause', () => a.pause(created.goalId))
    await write('resume', () => a.resume(created.goalId))

    step('reload_history')
    const r2 = await a.reload()
    const g2 = r2.goals.find((g) => g.goalId === created.goalId)
    const mine = r2.history.filter((h) => h.goalId === created.goalId).map((h) => h.action)
    if (!g2 || g2.lifecycle !== 'active' || g2.revision !== 3 || mine.join(',') !== 'create,pause,resume') throw new Stop('history_mismatch')
    done.push('reload_history')

    step('login_b')
    const b = await d.newContext('B')
    owned.push(b)
    b.blocker.arm()
    counters.logins.B++
    if (!(await b.freshLogin())) throw new Stop('login_b_failed')
    await b.navigate(d.pagePath)
    done.push('login_b')

    step('b_isolation')
    const bl = await b.load()
    if (bl.state !== 'own') throw new Stop(`b_load_${bl.state}`)
    if (bl.goals.some((g) => g.goalId === created.goalId) || bl.history.some((h) => h.goalId === created.goalId)) throw new Stop('b_sees_a_goal')
    const ks = await b.statusByRequestKey(created.requestKey)
    // A 부재 단언: 상태 읽기가 「absent」를 확정해야 한다(unavailable 을 부재로 접지 않는다)
    if (ks.status !== 'absent') throw new Stop(`b_key_status_${ks.status}`)
    if (await b.displayContainsForeign(created.goalId)) throw new Stop('b_display_shows_a')
    done.push('b_isolation')

    step('verify')
    const after = await d.ledgerCounts()
    counters.ledgerBefore.B = bl.history.length
    counters.ledgerAfter = { A: after.A, B: after.B }
    budget = checkBudget(counters.ledgerBefore, counters.ledgerAfter, BUDGET.A_NEW_LEDGER_ROWS)
    analytics = { A: a.blocker.state(), B: b.blocker.state(), unblockedAnalytics: (a.unblockedAnalytics?.() ?? 0) + (b.unblockedAnalytics?.() ?? 0) }
    authEffects.refreshObserved = d.authObservations?.().refreshObserved ?? 'UNKNOWN'
    authEffects.tokenRotationObserved = d.authObservations?.().tokenRotationObserved ?? 'UNKNOWN'
    if (!budget.ok) throw new Stop(`budget:${budget.problems[0]}`)
    if (!analytics.A.armedBeforeNavigation || !analytics.B.armedBeforeNavigation) throw new Stop('analytics_not_armed_before_navigation')
    if (analytics.unblockedAnalytics !== 0) throw new Stop('analytics_leaked')
    done.push('verify')
    return finish('completed')
  } catch (e) {
    if (owned.length && !analytics) analytics = Object.fromEntries(owned.map((c) => [c.account, c.blocker.state()]))
    return finish('stopped', e instanceof Stop ? e.reason : 'unexpected_error')
  }
}
