// .vfc-runs/execution-control/reading-goal-live-qa/preparation/lib/flow.mjs
//
// 한 번만 도는 실행 흐름(T-0384) — 드라이버 주입(lib/driver.mjs 실제 브라우저 또는 합성 대역). 여기서는 네트워크를 열지 않는다.
//   A: 탐색 전 분석 차단 → 새 로그인 1회 → 세션 여유 확인 → 기존 C-RD1 목표 있으면 쓰기 전 STOP → 만들기 → 다시 읽기 → 멈추기 → 다시 시작 → 다시 읽기/기록
//   B: 별도 컨텍스트 · 새 로그인 1회 → 자기 목표 읽기 + A 요청 키 상태 읽기 → A 데이터 없음(빈 B 가 아니라 A 부재) · 화면에 A 내용 없음
//   어떤 단계든 저장 결과가 확정 저장(appended)이 아니면 그 자리에서 멈춘다 — 다시 보내기 · 새 키 · 재무장 없음.
//   카운터: attempted(브라우저가 실제로 보낸 append 수 — 결과 불명 포함) 와 confirmed(서버가 appended 로 확인) 를 따로 센다.
//   모든 종료 경로는 정리(컨텍스트 · 브라우저 close)를 **기다린 뒤** 위생 처리된 phase · result · 시각 · 카운터를 남긴다.
//   Root F01: 원본 고정 뒤 · 첫 쓰기 전 서버 증명(영수증 · 포트 소유 · 서빙 원본 · 이름 액션 id). F02: 첫 Auth 가능 호출 전 소비 표식(wx) —
//   이미 있으면 그 자리 STOP(재시도 없음), 만든 뒤의 모든 종료는 그 종료 기록을 따로 남긴다(실패 상태 보존 · 덮어쓰지 않음).
import { BUDGET, CONTRACT, checkBudget, checkScope, checkSourcePin, sanitizeTerminal } from './guards.mjs'

const SAVED = new Set(['appended'])

class Stop extends Error {
  constructor(reason) {
    super(reason)
    this.reason = reason
  }
}

/**
 * @param {object} d   드라이버
 * @param {object} cfg { manifest, approvedScope, runScope, now: () => string, approvalBound, minSessionMarginMinutes?, maxRunMinutes? }
 */
export async function runFlow(d, cfg) {
  const t0 = cfg.now()
  const margin = cfg.minSessionMarginMinutes ?? 30
  const maxRun = cfg.maxRunMinutes ?? 10
  const counters = {
    attempted: { create: 0, pause: 0, resume: 0 },
    confirmed: { create: 0, pause: 0, resume: 0 },
    uncertain: 0,
    logins: { A: 0, B: 0 },
    ledgerBefore: null,
    ledgerAfter: null,
  }
  const done = []
  let phase = 'preflight'
  const owned = []
  const authEffects = { freshLogins: counters.logins, sessionMarginMinutes: {}, refreshObserved: null, tokenRotationObserved: null, refreshGrantRequests: null, serverSideAuditEffects: 'UNKNOWN_NOT_OBSERVABLE' }
  let analytics = null
  let budget = null
  let consumed = false
  const step = (p) => {
    phase = p
  }
  const finish = async (result, stopReason) => {
    const cleanup = []
    try {
      await d.endAuth?.()
      const obs = d.authObservations?.() ?? {}
      authEffects.refreshObserved = obs.refreshObserved ?? 'UNKNOWN'
      authEffects.tokenRotationObserved = obs.tokenRotationObserved ?? 'UNKNOWN'
      authEffects.refreshGrantRequests = obs.refreshGrantRequests ?? null
    } catch {
      cleanup.push('auth_observe_failed')
    }
    for (const c of owned.reverse()) {
      try {
        await c.close()
        cleanup.push('context_closed')
      } catch {
        cleanup.push('context_close_failed')
      }
    }
    try {
      await d.dispose?.()
      if (d.dispose) cleanup.push('browser_closed')
    } catch {
      cleanup.push('browser_close_failed')
    }
    const rec = sanitizeTerminal({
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
      unknowns: ['server_side_auth_audit', 'middleware_cookie_refresh_db_effect', 'applied_db_catalog_beyond_migration'],
      phasesCompleted: [...done],
      pass: result === 'completed',
      cleanup,
    })
    if (consumed) {
      try {
        await d.recordTerminal(rec)
      } catch {
        rec.cleanup.push('terminal_record_failed')
      }
    }
    return rec
  }
  const snapAnalytics = () => {
    if (!owned.length) return
    const per = Object.fromEntries(owned.map((c) => [c.account, c.blocker.state()]))
    analytics = { ...per, unblockedAnalytics: owned.reduce((n, c) => n + (c.unblockedAnalytics?.() ?? 0), 0), externalBlocked: owned.reduce((n, c) => n + (c.externalBlocked?.() ?? 0), 0) }
  }
  try {
    if (!cfg.approvalBound) throw new Stop('approval_not_bound')
    const sc = checkScope(cfg.approvedScope, cfg.runScope)
    if (!sc.ok) throw new Stop(sc.problems[0])
    done.push('preflight')

    step('source_pin')
    const pin = checkSourcePin(cfg.manifest, await d.sourceActual())
    if (!pin.ok) throw new Stop(`source:${pin.problems[0]}`)
    done.push('source_pin')

    step('server_proof')
    const sp = await d.serverProof()
    counters.preAuthProbe = sp?.probe ? { requests: sp.probe.requests, status: sp.probe.status, setCookies: sp.probe.setCookies } : null
    if (!sp?.ok) throw new Stop(`server:${sp?.problems?.[0] ?? 'unproven'}`)
    if (!d.setActionIds(sp.actionIds)) throw new Stop('server:ACTION_BINDING_UNRESOLVED')
    done.push('server_proof')

    step('analytics_block')
    const a = await d.newContext('A')
    owned.push(a)
    if (!a.blocker.state().armed) a.blocker.arm()
    done.push('analytics_block')

    step('attempt_marker')
    // 첫 Auth 가능 호출 바로 전 — 배타 생성(wx). 이미 있으면 이 승인은 소비됐다: 다시 시도하지 않는다
    if (!(await d.consumeAttempt())) throw new Stop('attempt_already_consumed')
    consumed = true
    done.push('attempt_marker')

    step('login_a')
    counters.logins.A++
    if (!(await a.freshLogin())) throw new Stop('login_a_failed')
    await a.navigate(d.pagePath)
    const mA = await a.sessionMarginMinutes?.()
    authEffects.sessionMarginMinutes.A = mA ?? 'UNKNOWN'
    if (typeof mA !== 'number' || mA < margin) throw new Stop('session_margin_insufficient_a')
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
      counters.attempted[kind] = r.sends
      if (r.outcome === 'appended' && r.sends === 1) counters.confirmed[kind] = 1
      else if (r.sends > 0) counters.uncertain += r.sends - (r.outcome === 'appended' ? 1 : 0)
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
    const mine = r2.history.filter((x) => x.goalId === created.goalId).map((x) => x.action)
    if (!g2 || g2.lifecycle !== 'active' || g2.revision !== 3 || mine.join(',') !== 'create,pause,resume') throw new Stop('history_mismatch')
    done.push('reload_history')

    step('login_b')
    const b = await d.newContext('B')
    owned.push(b)
    if (!b.blocker.state().armed) b.blocker.arm()
    counters.logins.B++
    if (!(await b.freshLogin())) throw new Stop('login_b_failed')
    await b.navigate(d.pagePath)
    const mB = await b.sessionMarginMinutes?.()
    authEffects.sessionMarginMinutes.B = mB ?? 'UNKNOWN'
    if (typeof mB !== 'number' || mB < margin) throw new Stop('session_margin_insufficient_b')
    done.push('login_b')

    step('b_isolation')
    const bl = await b.load()
    if (bl.state !== 'own') throw new Stop(`b_load_${bl.state}`)
    if (bl.goals.some((g) => g.goalId === created.goalId) || bl.history.some((x) => x.goalId === created.goalId)) throw new Stop('b_sees_a_goal')
    const ks = await b.statusByRequestKey(created.requestKey)
    // A 부재 단언: 상태 읽기가 「absent」를 확정해야 한다(unavailable · 액션 미해결을 부재로 접지 않는다)
    if (ks.status !== 'absent') throw new Stop(`b_key_status_${ks.status}`)
    if (await b.displayContainsForeign(created.goalId)) throw new Stop('b_display_shows_a')
    done.push('b_isolation')

    step('verify')
    const after = await d.ledgerCounts()
    counters.ledgerBefore.B = bl.history.length
    counters.ledgerAfter = { A: after.A, B: after.B }
    budget = checkBudget(counters.ledgerBefore, counters.ledgerAfter, BUDGET.A_NEW_LEDGER_ROWS)
    snapAnalytics()
    if (!budget.ok) throw new Stop(`budget:${budget.problems[0]}`)
    if (!analytics.A.armedBeforeNavigation || !analytics.B.armedBeforeNavigation) throw new Stop('analytics_not_armed_before_navigation')
    if (analytics.unblockedAnalytics !== 0) throw new Stop('analytics_leaked')
    if ((Date.parse(cfg.now()) - Date.parse(t0)) / 60_000 > maxRun) throw new Stop('run_window_exceeded')
    done.push('verify')
    return await finish('completed')
  } catch (e) {
    if (!analytics) snapAnalytics()
    return await finish('stopped', e instanceof Stop ? e.reason : 'unexpected_error')
  }
}
