// apps/web/src/lib/csat/map/v4/plan-auto-server.ts
//
// 계획 자동 확정(서버 전용 · 2026-11-14 지시 #7). 지도 · 첫 화면이 지도 데이터를 읽은 직후 한 번 부른다.
// 판단은 plan-auto.ts(순수), 저장은 기존 경로 그대로(buildCommitPayload → commitPlan = learner_workspace_plan_commit).
// 실패는 화면을 막지 않는다 — 어떤 오류도 던지지 않고 기록만 한다. 그때 화면은 예전처럼 「학습계획 확정하기」를 보인다.
// 같은 제안을 두 요청이 동시에 확정해도 한 버전만 생긴다: 요청 키가 (학습자 · 묶음 · 기대 버전 · 내용)에서 정해지고, 저장 함수가 같은 키를 한 번만 저장한다.

import 'server-only'

import { createHash } from 'node:crypto'

import type { SupabaseClient } from '@supabase/supabase-js'

import type { MapPageData } from '../load'
import { evidenceReadOf } from '../v62/evidence-read'
import { workspaceRows } from '../v62/workspace-list'
import { composeV4 } from './compose'
import { autoPlanDecision } from './plan-auto'
import { buildCommitPayload, requestSignature } from './plan-commit'
import { commitPlan, loadSavedPlansOrUnavailable, type CommitResult, type SavedPlans } from './plan-store'

type Db = SupabaseClient

/** 같은 논리적 자동 확정은 같은 키 — sha256 앞 32자를 UUID 모양(버전 8 · 변형 a)으로 */
export function autoClientKey(userId: string, signature: string): string {
  const h = createHash('sha256').update(`plan-auto|${userId}|${signature}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}

export interface AutoConfirmDeps {
  commit: typeof commitPlan
  reload: (db: Db, userId: string) => Promise<SavedPlans>
  log: (message: string, detail?: unknown) => void
}

const DEPS: AutoConfirmDeps = {
  commit: commitPlan,
  reload: (db, userId) => loadSavedPlansOrUnavailable(db, userId, (e) => console.error('[csat-map plan auto reload]', e)),
  log: (message, detail) => console.error(`[csat-map plan auto] ${message}`, detail ?? ''),
}

export interface AutoConfirmResult {
  /** 새로 확정한 학습 묶음 */
  committed: string[]
  /** 확정하려 했으나 실패한 학습 묶음(화면은 그대로 열린다) */
  failed: string[]
}

/**
 * 제안 계획을 자동 확정하고, 확정한 것이 있으면 data.v4.saved 를 새로 읽은 저장본으로 바꾼다(같은 객체 · 화면이 확정된 상태로 그려진다).
 * 하지 않는 경우: 저장 구조 없음 · 저장본 읽기 실패 · 수행 기록 읽기 실패 · 지도 계산 불가. 던지지 않는다.
 */
export async function autoConfirmPlans(db: Db, userId: string, data: MapPageData | null, deps: AutoConfirmDeps = DEPS): Promise<AutoConfirmResult> {
  const out: AutoConfirmResult = { committed: [], failed: [] }
  try {
    const saved = data?.v4?.saved
    if (!data?.v4 || !saved || saved.status !== 'installed' || saved.error) return out
    if (evidenceReadOf(data) !== 'ok') return out
    const view = composeV4(data, { score: data.model.goal, set: data.model.goalSet })
    if (!view) return out
    const goalVersionId = saved.goalVersionId ?? null
    // 화면에 보이는 묶음에만(지시 #8-4) — 학습 묶음 목록이 「자료 준비 중」으로 접는 묶음은 확정하지 않는다. 이미 생긴 행은 그대로 둔다
    const visible = new Set(workspaceRows(view, data.v4.pastItemTargets).filter((r) => r.kind !== 'preparing').map((r) => r.id))
    for (const ws of Object.keys(view.plans)) {
      if (!visible.has(ws)) continue
      const plan = view.plans[ws]
      const decision = autoPlanDecision(plan, saved.byTemplate[ws]?.latest ?? null, goalVersionId)
      if (!decision.commit) continue
      const req = { ...decision.request, clientKey: autoClientKey(userId, requestSignature(decision.request)) }
      try {
        const built = buildCommitPayload(req, plan, view.asIs.asOf)
        if (!built.ok) {
          out.failed.push(ws)
          deps.log(`${ws}: ${built.code}`, built.detail)
          continue
        }
        const res: CommitResult = await deps.commit(db, {
          userId, template: req.template, templateTasks: built.templateTasks, canon: built.canon, plan: built.plan, reason: req.reason, note: req.note ?? null,
          asOf: built.asOf, goalVersionId, expectedVersion: req.expectedVersion, clientKey: req.clientKey, restoreOf: null,
        })
        if (res.ok) out.committed.push(ws)
        else {
          // 409 = 그사이 다른 요청(다른 탭 · 학습자의 직접 확정)이 먼저 저장했다 — 그 저장본을 따른다(덮지 않는다)
          out.failed.push(ws)
          if (res.status !== 409) deps.log(`${ws}: ${res.code}`, res.detail)
        }
      } catch (e) {
        out.failed.push(ws)
        deps.log(`${ws}: 저장 실패`, e)
      }
    }
    if (out.committed.length || out.failed.length) {
      const fresh = await deps.reload(db, userId)
      // 다시 읽기에 실패했으면 읽어 둔 저장본을 그대로 둔다(계획 구간을 오류로 바꾸지 않는다 — 다음 진입에서 확정된 상태로 보인다)
      if (!fresh.error && fresh.status === 'installed' && fresh.goalVersionId === goalVersionId) data.v4.saved = fresh
    }
  } catch (e) {
    deps.log('자동 확정 중단', e)
  }
  return out
}
