// apps/web/src/lib/learner/manage-overview.ts
//
// 학습 관리 overview — 회고(/dashboard) 의 "학습 관리" 섹션 + 헤더 데이터 source.
// 진단(V-Level) · 계획(Study Plan) · 실행(known-word/streak/오늘) · 최근 리포트 + 이름.
// 각 카드는 상세(/diagnostic·/plan·/reports)로 연결만 — read-only.

import { effectiveVLevel } from '@/lib/learner/v-level-diagnosed'
import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createClient } from '@/lib/supabase/server'

import { fetchStudyPlanSnapshot } from './plan-actions'

/** 학습 계획 요약 (P1 재설계 — 자료×활동). 항목 없으면 null. */
export interface PlanSummary {
  itemCount: number
  /** 선택 활동 총합(자료별 활동 개수 합) */
  activityCount: number
  /** 상위 자료명 (최대 3) */
  topMaterials: string[]
}

export interface ManageOverview {
  userName: string
  /** current_v_level — 0/null 이면 미진단 */
  vLevel: number | null
  knownWordCount: number
  currentStreak: number
  todayWords: number
  /** P1 학습 계획 요약 (담은 자료 없으면 null) */
  plan: PlanSummary | null
  /** 최근 주간 리포트 요약 (없으면 null) */
  latestReport: { week_start: string; total_words: number; empathetic_note: string | null } | null
  /**
   * T-0396 — 카드별 조회 실패. true 면 그 카드의 null 은 「없음」이 아니라 「읽지 못함」이다
   * (미진단 · 계획 없음 · 리포트 없음으로 말하지 않는다).
   */
  readFailed: { level: boolean; plan: boolean; report: boolean }
}

function kstToday(): string {
  return new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10)
}

/**
 * T-0413 — 로그인 조회 결과를 셋으로 가른다. 조회 실패(세션 없음이 아닌 오류 · 예외)는
 * 「로그인하지 않음」이 아니다 — 화면이 비로그인 문구를 띄우지 않도록 따로 돌려준다.
 */
export type ManageOverviewResult =
  | { kind: 'ok'; overview: ManageOverview }
  | { kind: 'signed_out' }
  | { kind: 'identity_unavailable' }

export async function fetchManageOverviewResult(): Promise<ManageOverviewResult> {
  const client = await createClient()
  let user: { id: string } | null = null
  try {
    const { data, error } = await client.auth.getUser()
    // 세션 없음(AuthSessionMissingError)만 확정 비로그인이다. 다른 오류는 함께 온 user 가 있어도
    // 「읽지 못함」 — user 를 믿기 전에 판정하고 다른 조회를 하지 않는다
    if (error && (error as { name?: string }).name !== 'AuthSessionMissingError') {
      return { kind: 'identity_unavailable' }
    }
    user = data?.user ?? null
  } catch {
    return { kind: 'identity_unavailable' }
  }
  if (!user) return { kind: 'signed_out' }
  return { kind: 'ok', overview: await readOverview(client, user) }
}

/** 기존 계약 — 성공이면 overview, 그 밖(비로그인 · 로그인 조회 실패)은 null */
export async function fetchManageOverview(): Promise<ManageOverview | null> {
  const r = await fetchManageOverviewResult()
  return r.kind === 'ok' ? r.overview : null
}

async function readOverview(
  client: Awaited<ReturnType<typeof createClient>>,
  user: { id: string },
): Promise<ManageOverview> {

  const lc = client as unknown as SupabaseClient
  const [{ data: profile, error: profileErr }, { data: stats }, { data: today }, { data: report, error: reportErr }, planSnap] =
    await Promise.all([
      lc.from('user_profiles').select('current_v_level, v_level_diagnosed_at, display_name').eq('user_id', user.id).maybeSingle(),
      lc.from('user_stats').select('known_word_count, current_streak').eq('user_id', user.id).maybeSingle(),
      lc.from('daily_activity').select('total_words').eq('user_id', user.id).eq('date', kstToday()).maybeSingle(),
      lc
        .from('weekly_reports')
        .select('week_start, total_words, empathetic_note')
        .eq('user_id', user.id)
        .order('week_start', { ascending: false })
        .limit(1)
        .maybeSingle(),
      // 실패 표시를 잃지 않는 facade(T-0240) — 오류 · 형식 어긋남은 「계획 없음」이 아니다
      fetchStudyPlanSnapshot(),
    ])
  const planItems = planSnap.failed ? [] : planSnap.items

  const plan: PlanSummary | null =
    planItems.length > 0
      ? {
          itemCount: planItems.length,
          activityCount: planItems.reduce((s, i) => s + i.modules.length, 0),
          topMaterials: planItems.slice(0, 3).map((i) => i.title),
        }
      : null

  return {
    userName: (profile?.display_name as string | undefined)?.trim() || '학습자',
    vLevel: effectiveVLevel(profile as { current_v_level?: number | null; v_level_diagnosed_at?: string | null } | null), // null = 미진단(V0 진단자는 0)
    knownWordCount: (stats?.known_word_count as number | undefined) ?? 0,
    currentStreak: (stats?.current_streak as number | undefined) ?? 0,
    todayWords: (today?.total_words as number | undefined) ?? 0,
    plan,
    latestReport: report
      ? {
          week_start: report.week_start as string,
          total_words: (report.total_words as number | undefined) ?? 0,
          empathetic_note: (report.empathetic_note as string | undefined) ?? null,
        }
      : null,
    readFailed: { level: Boolean(profileErr), plan: planSnap.failed, report: Boolean(reportErr) },
  }
}
