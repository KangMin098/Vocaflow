// apps/web/src/lib/csat/map/load.ts
//
// 내 진단 「학습 지도」 데이터 로더 — 서버가 service role 로 읽어 모델(model.ts)을 조립한다.
// 읽는 것: 지도 정적 데이터(노드 · 연결선 · 과제 · 출처) · 본인 목표 · 과제 완료 · 기준 시험(최근 적격 N회)의 배점 · 오답률 · 연결표 · 최신 스냅샷.
// 지도 테이블이 없거나 시드 전이면 null(화면은 「준비 중」). 그 밖의 오류는 던진다 — 오류를 빈 지도로 삼키지 않는다.

import 'server-only'
import { readLearnerCatalog, type ManagedMapRead } from './management/server'
import { createHash } from 'node:crypto'
import { canonicalJson } from './v62/canonical-json'

import type { SupabaseClient } from '@supabase/supabase-js'

import { selectByChunks, selectSmall } from '../diagnosis/fetch'
import { isDiagnosable, recordQuality } from '../diagnosis/engine/record-quality'
import { dropReadingOnly, loadReadingOnlySessionIds } from '../diagnosis/reading-only'
import { computeSnapshotNow, loadLatestProfile } from '../diagnosis/server'
import { loadSnapshots } from '../diagnosis/snapshot'
import { embargoedExamIds, itemRevealDecision, userHeldSessionDecision } from '../embargo-gate'

import { NO_DATA_ATTRIBUTES } from './core'
import { lineItemKeys } from './memberships'
import { staleMapEvidence } from './stale'
import { loadPracticePool, practiceHrefsBeyond } from '../../knowledge/practice-server'
import { anchorGate, isTransferRole, loadMapPracticeLinks, parseItemTaskRef, type MapPracticeLink } from '../../knowledge/product-server'
import { toItemSlug } from '../item-slug'
import type { AsIsSession } from './v4/as-is'
import { loadOtherModuleEffort, type OtherModuleEffort } from './v4/effort-load'
import type { PastItemAnswer, PastItemTarget } from './v4/past-item-evidence'
import { loadPastItems, loadPastItemTargets, setMapServerPool, type MapServerPool, type PastItemsRead } from './v4/past-item-load'
import { loadSavedPlansOrUnavailable, type SavedPlans } from './v4/plan-store'
import { mapChangesOf, type MapChanges } from './changes'
import { scopeCandidates, type GoalVersion, type ScopeCandidate, type ScopeStatus, type GoalExam } from './v62/target-goal'
import { examScopeOf, outcomeCandidateOf } from './v62/goal-outcome'
import type { ActivityRow } from './lifecycle-evidence'
import { loadSourceRepairReceipts, receiptActivity, receiptTargets } from './source-repair-receipt'
import { findOutcome, type FindAttemptRow } from '../../knowledge/find-outcome'
import { decideStep } from '../../knowledge/learning-decision'
import { recordDecisions, type DecisionLogEntry } from '../../knowledge/decision-log-server'
import { PRACTICE_SLUG, PRACTICE_TASK, SKELETON_TASK, isSyntheticEmail } from '../../knowledge/practice'
import { createAdminClient } from '@/lib/supabase/admin'
import { ALL_STEPS } from './learner-path'

import { crossSessionHelp, type CrossSession, type CrossVerdict } from '@/lib/knowledge/prior-help'
import { instrumentHashesFor } from './v62/instrument-hashes'
import { practiceResultsFor, transferKeysOf, type AttemptRow, type FirstAttemptRow, type PracticeResult, type ReviewRow } from './practice-results'
import { buildMapModel, type MapEdgeRow, type MapModel, type MapNodeRow, type MapRaw, type MapSettings, type MapTaskRow, type SnapshotInput } from './model'
import { selectReferenceExams, type ExamCandidate, type RefItem } from './target'
import type { SupplyLedger } from './v62/supply-ledger'
import { compactLedger, executableTransferTargets, unexposedForAssessment, type ExposureLedger, type FqReader } from './v62/assessment-exposure'
import { currentItemTask } from '@/lib/knowledge/item-tasks'
import { loadExposureLedger } from './v62/exposure-ledger'
import type { FinalBindingRead } from './v62/final-assessment'
import { loadFinalAssessment } from './v62/final-assessment-store'
import { authoredKeysOf } from '@/lib/knowledge/authored/tasks'
import { isAuthoredRef } from '@/lib/knowledge/authored/authored-items'
import { applyAuthoredBindings } from '@/lib/csat/authored/evidence'
import RESEARCH_V14 from './v62/research-v14.data.json'

/** 지도 기출 목록에 오를 수 있는 연구 합의 사례(studyItemsFor 와 같은 조건) */
const STUDY_CANDIDATES: readonly string[] = [...new Set(RESEARCH_V14.links.filter((l) => l.agree && (l.first === 'direct' || l.first === 'indirect')).map((l) => l.item))]

type Db = SupabaseClient

export interface MapSourceRow {
  id: string
  citation: string
  supports: string
  status: 'verified' | 'needs_review'
  url: string | null
}

export interface MapPageData {
  /** Public-only catalog projection; private reviews and definitions stay on the server. */
  managedMap?: ManagedMapRead
  /** 서버가 이 화면을 계산한 시각(ISO) — 화면의 기한 판정은 이 값으로만(시계를 직접 읽지 않는다) */
  now?: string
  /** 관찰값 보류 사유 — none · held(보류 시험 기록) · failed(판정 실패 = 오류). 없으면 none 으로 읽는다 */
  heldGate?: 'none' | 'held' | 'failed'
  model: MapModel
  nodes: MapNodeRow[]
  edges: MapEdgeRow[]
  tasks: MapTaskRow[]
  sources: MapSourceRow[]
  /** 노드 코드 → 출처 id */
  nodeSources: Record<string, string[]>
  /** 연결선 id → 출처 id */
  edgeSources: Record<number, string[]>
  doneTaskIds: string[]
  settings: MapSettings
  /** FIND 과제 id → 같은 실행 과제를 기출 한 문항으로 직접 해 보는 곳(학습 원리 적용 learning_map_find · 채택 사슬이 살아 있을 때만) */
  practiceLinks?: Record<string, MapPracticeLink>
  /** 확인 문항에서의 내 첫 시도(DB 뷰 learning_first_attempts · RLS 본인 행) — 확인 결과 → 확인된 학습 요구(find-outcome) */
  findAttempts?: FindAttemptRow[]
  /** 생애주기 수행 기록(바로잡기 · 적용 판정용) — 연결된 과제 키의 본인 시도 전부(첫 시도만이 아니다). 못 읽으면 undefined(「기록 없음」 으로 보이지 않게) */
  lifecycleActivity?: ActivityRow[]
  /**
   * LM-G1.4 — 문항별 현재 주석 해시(과제 키|문항 → 해시 · 현재 주석이 없으면 null). 수행 기록의 content_hash 와 비교해 현재성(STALE)을 가른다.
   * 못 구했으면 undefined(판정하지 않고 UNKNOWN).
   */
  instrumentHashes?: Record<string, string | null>
  /** FIND 과제 id → 그 실행 과제의 본인 수행 요약(결과 환류) — 연결된 과제만 */
  practiceResults?: Record<string, PracticeResult>
  /** FIND 과제 id → 「같은 원리를 다른 지문에 적용」 Practice 주소 — 실학습 풀에 그 문항 말고 다른 문항이 있을 때만 */
  practiceNext?: Record<string, string>
  /** 학습자 본인의 시험 기록(진단에 반영된 회차 · 오래된 것부터) — 「현재 위치」는 이것만 근거로 쓴다 */
  records: LearnerRecord[]
  /**
   * rev4 As-Is · To-Be · Workspace 계산 재료(lib/csat/map/v4) — 계산은 화면이 같은 순수 함수로(목표를 바꾸면 바로 다시 계산).
   * 없으면(옛 응답) 화면은 rev4 섹션을 그리지 않는다.
   */
  v4?: MapV4Input
}

export interface MapV4Input {
  /** 본인의 모든 시험 기록(기록 테이블 직접) — 시행일 · 입력일 · 입력 신뢰도 · 시험 진단 준비 여부 */
  sessions: AsIsSession[]
  /** 축 관찰(스냅샷)이 반영한 세션 id — 여기 없는 기록은 「반영 중」(스냅샷 계산 전) */
  proxyCovers: string[]
  /** 기출 풀이 근거(2026-11-14 승인) — 문항 화면의 독립 첫 풀이 + 입력한 시험 답안의 문항 정오. 보류 기록 학습자 · 조회 실패면 없다 */
  pastItems?: PastItemAnswer[]
  /** 기출 풀이 근거 조회 결과 — error 면 화면이 「불러오지 못했어요」를 말한다(풀지 않음으로 보이지 않게). held = 보류 시험 기록 때문에 싣지 않음 */
  pastItemsRead?: 'ok' | 'error' | 'held'
  /** 항목 id → 아직 안 본 기출 문항(「다음 행동」용 · 평가원 공개 문항만). 조회 실패 · 보류 기록 학습자면 없다 */
  pastItemTargets?: Record<string, PastItemTarget[]>
  /** 다른 모듈의 수행량(단어 복습 횟수 · 구문 연습 기록 수) — 판정 근거가 아니다. 조회 실패면 없다 */
  otherEffort?: OtherModuleEffort
  /** 달라진 것 — 이전 시험 → 이번 시험 · 다시 확인 · 적용 결과를 항목별로 센 값(changes.ts · 새 판정 아님). 기출 풀이 근거를 읽었을 때만 */
  changes?: MapChanges
  /** 목표 계산 기준 시험(평가원 최근 N회)의 전 문항 — splitMust 입력 */
  refItems: RefItem[]
  /** 확인 과제 키 → 확인 묶음 밖에서 같은 과제로 적용할 수 있는 활성 문항 수 */
  transferItems: Record<string, number>
  /** 확인 과제 키 → 「다른 글에 적용」 단계 링크(5차 · 6차 일반화) — 주장과 근거는 연습 화면 전이 문항, 다른 과제는 role=transfer 로 출시된 문항의 문항 화면. 확인 묶음 밖 · 공개 관문 통과 */
  transferTargets: Record<string, { target: string; href: string; label: string; passageKey?: string | null }[]>
  /** FI-011 — 확인 과제 키 → 바로잡기 단계 자료(창작 교수 · 안내 연습 납품 · 지금 유효). 확인 링크 · 독립 첫 시도와 섞지 않는다 */
  repairTargets: Record<string, { target: string; href: string; label: string; role: 'model_explanation' | 'guided_practice' }[]>
  /** 저장된 학습계획(4차) — 저장 구조가 없으면 status 'not_installed'(화면은 이 기기 초안 모드) */
  saved: SavedPlans
  /** Legacy fixture compatibility only; the learner loader no longer queries or emits supply diagnostics. */
  supplyLedger?: Record<string, SupplyLedger>
  /** #281 E01 — 확인 · 전이 후보의 학습자 노출(모든 원장 · 같은 지문). 못 읽으면 error — 평가 후보 0 */
  assessmentExposure?: ExposureLedger
  /** T-0159 — 실행 가능 여부로 거르기 전의 전이 예약 문항(과제 키별). 화면 기출 목록의 보호 입력 — 링크 목록(transferTargets)과 다르다 */
  transferReserved?: Record<string, string[]>
  /** T-0159 — 지도 기출 목록(연구 사례 포함) 같은 지문 보호 전용 원장. 평가 · 공급 계산에는 쓰지 않는다 */
  studyExposure?: ExposureLedger
  /** T-0186 — 기출 해부 후보 문항(ref)별 현재 분석 판본(최신 published version · 문항 화면 · 판단 결속과 같은 값). 보류 · 판정 실패 · 모름은 키 없음 */
  studyAnalysisVersions?: Record<string, number>
  /** Legacy fixture compatibility only; qualification diagnostics stay in the server-side execution/admin tools. */
  fqReader?: FqReader
  /** LM-G1.3a — 계산에 쓴 저장 목표(최신 이력 행 · 없으면 null)와 목표 시험 범위 · 지원 상태 · 실제 기준 시험 */
  target?: { goal: GoalVersion | null; scope: { exam: GoalExam | null; status: ScopeStatus; reason: string | null; exams: { id: string; label: string }[] } }
  /** Existing profile hours are an input hint, never an implicitly saved goal budget. */
  profileWeeklyMinutes?: number | null
  /** Learner-declared final assessment of the current goal version (not installed · read error stay distinct from unbound). */
  finalAssessment?: FinalBindingRead
  /** 이 화면을 보는 학습자 — 이 기기 초안을 학습자별로 나눠 두는 열쇠(다른 학습자의 초안이 섞이지 않게) */
  viewer: string
}

/** 화면의 「시험상 위치」 — 실제 기록 한 회. 등급은 기록에 저장된 값(없으면 null — 화면이 원점수 구간으로 표시) */
export interface LearnerRecord {
  label: string
  takenAt: string
  raw: number | null
  grade: number | null
}

export const DEFAULT_MAP_SETTINGS: MapSettings = {
  default_goal: 100,
  reference_exams: 6,
  status: { near: 0.9 },
  min_coverage: 0.5,
  goal_presets: [100, 90, 80, 70, 60],
  core: { weak: 0.6, watch: 0.8 },
}

const MISSING_TABLE = new Set(['42P01', 'PGRST205'])
const num = (v: unknown, d: number, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : d)

/** 활성 지도 설정 — 모르는 값 · 범위 밖 값은 기본값으로(잘못된 설정이 화면을 깨지 않게) */
export function parseMapSettings(json: unknown): MapSettings {
  const j = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>
  const status = (j.status && typeof j.status === 'object' ? j.status : {}) as Record<string, unknown>
  const presets = Array.isArray(j.goal_presets) ? j.goal_presets.filter((x): x is number => typeof x === 'number' && x >= 0 && x <= 100) : []
  return {
    default_goal: Math.round(num(j.default_goal, DEFAULT_MAP_SETTINGS.default_goal, 0, 100)),
    reference_exams: Math.round(num(j.reference_exams, DEFAULT_MAP_SETTINGS.reference_exams, 1, 30)),
    status: { near: num(status.near, DEFAULT_MAP_SETTINGS.status.near, 0, 1) },
    min_coverage: num(j.min_coverage, DEFAULT_MAP_SETTINGS.min_coverage, 0, 1),
    goal_presets: presets.length > 0 ? presets : DEFAULT_MAP_SETTINGS.goal_presets,
    core: parseCore(j.core),
  }
}

/** 핵심 지도 관찰 후보 기준 — 0~1 범위, weak ≤ watch 순서가 아니면 기본값(잘못된 설정이 판정을 뒤집지 않게) */
function parseCore(v: unknown): MapSettings['core'] {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const weak = num(o.weak, DEFAULT_MAP_SETTINGS.core.weak, 0, 1)
  const watch = num(o.watch, DEFAULT_MAP_SETTINGS.core.watch, 0, 1)
  return weak <= watch ? { weak, watch } : { ...DEFAULT_MAP_SETTINGS.core }
}

function group<T, K extends string | number>(rows: T[], key: (r: T) => K, val: (r: T) => string): Record<K, string[]> {
  const out = {} as Record<K, string[]>
  for (const r of rows) (out[key(r)] ??= []).push(val(r))
  return out
}

/**
 * 세션을 건너온 도움(새로고침 · 다른 기기 · 해설 극장 공개)을 첫 시도 줄마다 판정한다 — 읽을 때 M8 규칙(prior-help).
 * 못 읽으면 보수적으로 「시각 불확실」 — 독립이라고 단정하지 않는다.
 */
async function loadCrossVerdicts(db: Db, userId: string, rows: { attempt_id?: unknown; session_id?: unknown; item_ref?: unknown; answered_at?: unknown }[]): Promise<Map<number, CrossVerdict>> {
  const out = new Map<number, CrossVerdict>()
  const ids = rows.map((r) => Number(r.attempt_id)).filter((x) => Number.isFinite(x))
  const items = [...new Set(rows.map((r) => String(r.item_ref ?? '')).filter(Boolean))]
  if (ids.length === 0) return out
  const [att, sess] = await Promise.all([
    db.from('learning_task_attempts').select('id, received_at').eq('user_id', userId).in('id', ids),
    db.from('learning_sessions').select('id, item_ref, help_received_at, explanation_viewed_at, help_server_at, explanation_server_at, help_clock_suspect').eq('user_id', userId).in('item_ref', items).limit(1000),
  ])
  if (att.error || sess.error) {
    for (const id of ids) out.set(id, 'uncertain')
    return out
  }
  const received = new Map(((att.data ?? []) as { id: number; received_at: string | null }[]).map((a) => [a.id, a.received_at]))
  for (const r of rows) {
    const id = Number(r.attempt_id)
    if (!Number.isFinite(id)) continue
    out.set(id, crossSessionHelp({ sessionId: (r.session_id as string | null) ?? null, itemId: String(r.item_ref ?? ''), answeredAt: String(r.answered_at), receivedAt: received.get(id) ?? null }, (sess.data ?? []) as CrossSession[]))
  }
  return out
}

/** Preserve exact integer identities without rounding a PostgreSQL bigint. */
function attemptIdentity(value: unknown): string | undefined {
  if (typeof value === 'number') return Number.isSafeInteger(value) && value > 0 ? String(value) : undefined
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) ? value : undefined
}

/** 확인 문항에서의 내 첫 시도 — 학습자 RLS 클라이언트로 본인 행만. 문항이 없으면 묻지 않는다 */
export async function loadFindAttempts(db: Db, userId: string, items: string[]): Promise<FindAttemptRow[]> {
  if (items.length === 0) return []
  const { data, error } = await db.from('learning_first_attempts').select('*').eq('user_id', userId).in('item_ref', [...new Set(items)])
  if (error) throw new Error(`확인 결과 조회 실패: ${error.message}`)
  const cross = await loadCrossVerdicts(db, userId, (data ?? []) as Record<string, unknown>[])
  // 세부 채점(response.grade = { claim, support, relation } 등) — 「어디서 막혔나」 추적용(find-policy.v2) + 수행 결속(세션 · 주석 해시).
  //   조회 오류는 던진다(T-0078) — 「결속 없음」으로 접으면 모든 확인 수행이 sessionId · contentHash null 로 evidence-claims 「보류」가 되는데
  //   evidenceReadOf 는 ok 로 남아 계획 저장 · 자료 공급이 확인 0건 기준으로 다시 계산된다. 정상 0행만 결속 없음이다
  const ids = ((data ?? []) as Record<string, unknown>[]).map((r) => Number(r.attempt_id)).filter(Number.isFinite)
  const partsById = new Map<number, Record<string, boolean>>()
  const originalById = new Map<string, Record<string, unknown>>()
  if (ids.length) {
    const { data: rows, error: bindErr } = await db.from('learning_task_attempts').select('id,response,session_id,content_hash,task_key,item_ref').eq('user_id', userId).in('id', ids)
    if (bindErr) throw new Error(`수행 결속 조회 실패: ${bindErr.message}`)
    for (const row of (rows ?? []) as Record<string, unknown>[]) originalById.set(String(row.id), row)
    for (const row of (rows ?? []) as { id: number; response: { grade?: Record<string, unknown> } | null }[]) {
      const g = row.response?.grade
      if (g && typeof g === 'object') partsById.set(Number(row.id), Object.fromEntries(Object.entries(g).filter(([, v]) => typeof v === 'boolean')) as Record<string, boolean>)
    }
  }
  const first: FindAttemptRow[] = ((data ?? []) as Record<string, unknown>[]).map((r) => {
    const v = cross.get(Number(r.attempt_id)) ?? 'independent'
    const original = originalById.get(String(r.attempt_id))
    const task = typeof r.item_ref === 'string' ? currentItemTask(r.item_ref) : null
    const bound = original?.item_ref === r.item_ref && original?.task_key === r.task_key && original?.session_id === r.session_id
    return {
    sessionId: bound && typeof r.session_id === 'string' ? r.session_id : null,
    contentHash: bound && typeof original?.content_hash === 'string' ? original.content_hash : null,
    expectedContentHash: task && task.def.key === r.task_key ? task.def.hash(task.ann) : null,
    userId: String(r.user_id),
    attemptId: attemptIdentity(r.attempt_id),
    itemRef: String(r.item_ref),
    taskKey: String(r.task_key ?? ''),
    phase: String(r.phase) as FindAttemptRow['phase'],
    isCorrect: typeof r.is_correct === 'boolean' ? r.is_correct : null,
    synthetic: r.synthetic === true,
    // 다른 세션에서 앞서 도움 · 해설을 봤으면 도움받은 판단 · 순서가 불확실하면 보류
    helpLevel: v === 'helped' ? 'viewed_first' : (r.help_level as string | null) ?? null,
    afterViewedFirst: v === 'helped' || r.after_viewed_first === true,
    afterExplanation: r.after_explanation === true,
    timingUncertain: v === 'uncertain' || r.timing_uncertain === true,
    answeredAt: typeof r.answered_at === 'string' ? r.answered_at : null,
    parts: partsById.get(Number(r.attempt_id)) ?? null,
    // 확인 과제(theater) · 연습 화면(practice) 구분 — 연습 기록은 확인 근거가 아니다(find-policy.v3)
    activity: typeof r.activity === 'string' ? r.activity : null,
  }
  })
  // 연습 화면 기록은 원장에서 따로(확인 문항 밖 지문의 방법 연습 포함 — 과제 키로 고른다) — 첫 시도 뷰는 문항마다 하나라, 확인한 뒤 같은 문항을 연습한 기록이 빠져 재확인 순환이 멈춘다(Codex P2).
  //   정오는 넣지 않는다(isCorrect null) — 연습 기록은 확인 근거가 아니고 「연습한 지문 · 마지막 연습 시각」에만 쓴다
  const { data: prac, error: pe } = await db.from('learning_task_attempts').select('item_ref,task_key,answered_at,phase,synthetic').eq('user_id', userId).eq('activity', 'practice').in('task_key', [PRACTICE_TASK, SKELETON_TASK]).order('answered_at', { ascending: false }).limit(500)
  if (pe) throw new Error(`연습 기록 조회 실패: ${pe.message}`)
  const practice: FindAttemptRow[] = ((prac ?? []) as Record<string, unknown>[]).map((r) => ({
    userId, itemRef: String(r.item_ref), taskKey: String(r.task_key ?? ''), phase: String(r.phase) as FindAttemptRow['phase'], isCorrect: null,
    synthetic: r.synthetic === true, helpLevel: null, afterViewedFirst: false, afterExplanation: false,
    answeredAt: typeof r.answered_at === 'string' ? r.answered_at : null, parts: null, activity: 'practice',
  }))
  return [...first, ...practice]
}

/** 생애주기 수행 기록 — 연결된 과제 키의 본인 시도(문항 · 단계 · 정오 · 판단 시각). ID 커서로 전 페이지를 읽는다 — 최근 반복 시도가 많아도 이번 회차 성공 · 전이 근거를 잘라내지 않는다. 보류 문항은 뺀다(Reveal Gate) */
async function loadLifecycleActivity(db: Db, userId: string, taskKeys: string[], gate: { held: Set<string>; failed: boolean }): Promise<ActivityRow[]> {
  if (taskKeys.length === 0 || gate.failed) return []
  const data: Record<string, unknown>[] = []
  let cursor: string | null = null
  for (;;) {
    let query = db.from('learning_task_attempts').select('id, session_id, item_ref, task_key, phase, is_correct, answered_at, content_hash, activity, help_level, synthetic, received_at')
      .eq('user_id', userId).in('task_key', [...new Set(taskKeys.flatMap(transferKeysOf))]).order('id', { ascending: false }).limit(1000)
    if (cursor !== null) query = query.lt('id', cursor)
    const page = await query
    if (page.error) throw new Error(`수행 기록 조회 실패: ${page.error.message}`)
    const rows = page.data ?? []
    data.push(...rows)
    if (rows.length < 1000) break
    const last = rows[rows.length - 1].id
    if ((typeof last === 'number' && !Number.isSafeInteger(last)) || !/^\d+$/.test(String(last)) || String(last) === cursor) throw new Error('Invalid lifecycle cursor')
    cursor = String(last)
  }
  type Row = { id: unknown; session_id: string | null; item_ref: string | null; task_key: string; phase: string; is_correct: boolean | null; answered_at: string | null; content_hash: string | null; activity: string | null; help_level: string | null; synthetic: boolean | null; received_at: string | null }
  return (data as Row[])
    .filter((r) => !r.item_ref || !gate.held.has(r.item_ref))
    .map((r) => ({ attemptId: attemptIdentity(r.id), sessionId: r.session_id, itemRef: r.item_ref, taskKey: r.task_key, phase: r.phase, isCorrect: r.is_correct, answeredAt: r.answered_at, contentHash: r.content_hash, activity: r.activity, helpLevel: r.help_level, synthetic: r.synthetic, receivedAt: r.received_at }))
}

interface AuthoredConfirm { task: string; confirm: MapPracticeLink['confirm'][number] }
interface AuthoredTransfer { key: string; target: string; href: string; label: string }

/**
 * 납품받은 창작 평가 자료 — **지금 유효한** 납품만(권리 · Gold · 승인 철회 · 자격 대체 뒤에는 빠진다 · FI-007).
 * 혼자 확인 · 다른 날 확인 = 확인 링크, 전이 = 적용 링크(FI-011). 표가 없으면(창작 공급 SQL 미적용) 빈 목록.
 */
export async function loadAuthoredDeliveries(db: Db, userId: string, roles: readonly string[] = ['independent_check', 'delayed_check', 'transfer']): Promise<{ id: string; artifact_ref: string; task_id: string; role: string }[]> {
  const { data, error } = await db.from('workspace_content_delivery').select('id, artifact_ref, task_id, role')
    .eq('user_id', userId).eq('artifact_kind', 'authored_item').in('role', [...roles])
  if (error) { if (error.code && MISSING_TABLE.has(error.code)) return []; throw new Error(`창작 납품 조회 실패: ${error.message}`) }
  const rows = (data ?? []) as { id: string; artifact_ref: string; task_id: string; role: string }[]
  // 학습자 세션: supply_delivery_valid 는 service_role 전용 → 본인 납품 유효성 RPC workspace_delivery_current(FI-007, auth.uid() 결속).
  // service_role(/csat 홈): auth.uid() 가 없어 위 RPC 가 null → supply_delivery_valid 로(행은 이미 user_id 로 걸렀다). 실패 · null = 비유효(fail-closed)
  // T0078-P1-1 — 성공한 명시적 boolean 만 판정으로 받는다(본인 RPC false = 비유효 · 대체 RPC true/false = 그 판정). 둘 다 오류 · null 이면 비유효로 접지 않고 던진다 → 납품 조회 실패(원장 미확인)
  const validOf = async (id: string) => {
    const mine = await db.rpc('workspace_delivery_current', { p_delivery: id })
    if (!mine.error && typeof mine.data === 'boolean') return mine.data
    const svc = await db.rpc('supply_delivery_valid', { p_delivery: id })
    if (!svc.error && typeof svc.data === 'boolean') return svc.data
    throw new Error(`창작 납품 유효성 확인 실패: ${svc.error?.message ?? mine.error?.message ?? 'no verdict'}`)
  }
  const valid = await Promise.all(rows.map((r) => validOf(r.id)))
  return rows.filter((_, i) => valid[i])
}

async function loadAuthoredConfirms(db: Db, userId: string, rows?: { id: string; artifact_ref: string; task_id: string; role: string }[]): Promise<AuthoredConfirm[]> {
  const all = rows ?? await loadAuthoredDeliveries(db, userId)
  return all.filter((r) => r.role !== 'transfer').flatMap((r) => authoredKeysOf(r.task_id).map((taskKey) => ({
    task: r.task_id,
    confirm: { taskKey, target: r.artifact_ref, href: `/csat/learn/${r.artifact_ref.slice('authored:'.length)}?d=${r.id}`, label: r.role === 'delayed_check' ? '받은 자료 · 다른 날 확인' : '받은 자료 · 혼자 확인' },
  })))
}

/** 창작 자료 첫 시도 — DB 결속 원장이 근거로 센 시도만 독립 자격(규칙은 authored/evidence.ts). 조회 실패 = 비근거 */
export async function gateAuthoredFirsts(db: Db, userId: string, rows: FindAttemptRow[]): Promise<FindAttemptRow[]> {
  const ids = rows.filter((r) => isAuthoredRef(r.itemRef) && r.attemptId).map((r) => r.attemptId!)
  if (ids.length === 0) return rows
  const { data, error } = await db.from('workspace_delivery_attempt').select('attempt_id, evidence, annotation_hash, session_id').eq('user_id', userId).in('attempt_id', ids)
  // T-0078 — 결속 조회 오류는 「결속 없음」(정상 0행)이 아니다 → 던져서 첫 시도 원장 전체를 읽지 못함(undefined)으로
  if (error) throw new Error(`창작 결속 조회 실패: ${error.message}`)
  return applyAuthoredBindings(rows, ((data ?? []) as { attempt_id: number | string; evidence: boolean; annotation_hash: string; session_id: string }[])
    .map((b) => ({ attemptId: String(b.attempt_id), evidence: b.evidence, annotationHash: b.annotation_hash, sessionId: b.session_id })))
}

/**
 * FI-011 — 안내 연습 수행의 정확한 계보. 시도(attempt_id)가 이 학습자의 **지금 유효한 guided_practice 납품**(repairRows)에 결속됐고,
 * 그 납품 자료가 시도 문항과 같을 때만 repairRole 을 단다. 조회 실패 · 결속 없음 = 표시 안 함(바로잡기 성공 근거가 아니다 · fail-closed)
 */
export async function markGuidedRepairs(db: Db, userId: string, rows: ActivityRow[], repairRows: readonly { id: string; artifact_ref: string; role: string }[]): Promise<void> {
  const guided = new Map(repairRows.filter((r) => r.role === 'guided_practice').map((r) => [r.id, r.artifact_ref]))
  if (guided.size === 0) return
  const { data, error } = await db.from('workspace_delivery_attempt').select('attempt_id, delivery_id').eq('user_id', userId).in('delivery_id', [...guided.keys()])
  if (error) throw new Error(`안내 연습 결속 조회 실패: ${error.message}`)
  const refOf = new Map(((data ?? []) as { attempt_id: number | string; delivery_id: string }[]).map((b) => [String(b.attempt_id), guided.get(b.delivery_id)]))
  for (const a of rows) if (a.attemptId && a.itemRef && refOf.get(a.attemptId) === a.itemRef) a.repairRole = 'guided_practice'
}

export async function loadMapPage(db: Db, userId: string, now: Date): Promise<MapPageData | null> {
  // 게이트 — 테이블 없음(미설치)과 시드 전을 가른다
  const probe = await db.from('csat_map_node').select('code').limit(1)
  if (probe.error) {
    if (probe.error.code && MISSING_TABLE.has(probe.error.code)) return null
    throw new Error(`지도 조회 실패: ${probe.error.message}`)
  }
  if ((probe.data ?? []).length === 0) return null

  const [nodes, edges, tasks, sources, nodeSrc, edgeSrc, links, mapSettingsRows, dxSettingsRows] = await Promise.all([
    selectSmall<MapNodeRow>(() => db.from('csat_map_node').select('code, kind, name, axis, track, summary, why, signal, evidence_status, sort').order('sort'), 'csat_map_node'),
    selectSmall<MapEdgeRow>(() => db.from('csat_map_edge').select('id, from_code, to_code, kind, basis'), 'csat_map_edge'),
    selectSmall<MapTaskRow>(() => db.from('csat_map_task').select('id, line_code, ord, title, how, cadence, done_when, material, method_line').order('ord'), 'csat_map_task'),
    selectSmall<MapSourceRow>(() => db.from('csat_map_source').select('id, citation, supports, status, url'), 'csat_map_source'),
    selectSmall<{ node_code: string; source_id: string }>(() => db.from('csat_map_node_source').select('node_code, source_id'), 'csat_map_node_source'),
    selectSmall<{ edge_id: number; source_id: string }>(() => db.from('csat_map_edge_source').select('edge_id, source_id'), 'csat_map_edge_source'),
    selectSmall<{ line_code: string; link_kind: string; ref: string }>(() => db.from('csat_map_line_link').select('line_code, link_kind, ref').in('link_kind', ['type', 'item_no', 'habit']), 'csat_map_line_link'),
    selectSmall<{ settings: unknown }>(() => db.from('csat_map_settings').select('settings').eq('active', true), 'csat_map_settings'),
    selectSmall<{ settings: unknown }>(() => db.from('csat_dx_settings').select('settings').eq('active', true), 'csat_dx_settings'),
  ])
  const settings = parseMapSettings(mapSettingsRows[0]?.settings)

  // 본인 상태
  const goalRes = await db.from('csat_map_goal').select('target_score').eq('user_id', userId).maybeSingle()
  if (goalRes.error) throw new Error(`목표 조회 실패: ${goalRes.error.message}`)
  const doneRows = await selectSmall<{ task_id: string }>(() => db.from('csat_map_task_done').select('task_id').eq('user_id', userId), 'csat_map_task_done')

  // LM-G1.3a — 저장된 목표(점수 · 등급 · 시험 · 목표일) 최신 이력. 목표 시험이 기준 시험 범위를 정한다(미지정 = 기존 평가원 기본)
  // 읽기 실패는 saved.error 로 모은다 — 계획 · 일정 구간만 「읽기 실패 + 다시 불러오기」, 나머지 지도는 그대로(미설치 null 은 loadSavedPlans 가 구분)
  const saved: SavedPlans = await loadSavedPlansOrUnavailable(db, userId, (e) => console.error('[csat-map saved plans]', e))
  const goalVersion = saved.goal ?? null
  const profile = await loadLatestProfile(db, userId)
  const profileWeeklyMinutes = profile?.weekly_hours === null || profile?.weekly_hours === undefined ? null : profile.weekly_hours * 60
  const goalExam = goalVersion?.exam ?? null
  const finalAssessment = await loadFinalAssessment(db, userId, goalVersion?.id ?? null)
  // 기준 시험 — 정답표(45문항 · 배점 합 100)가 갖춰진 시험 중 목표 시험 범위의 최근 N회. 학평 목표일 때만 교육청 회차도 읽는다
  type ExamRow = { id: string; label: string; kind: string; month: number | null; exam_year: number | null; organizer: string }
  const examRows: ExamRow[] = [
    ...(await selectSmall<ExamRow>(() => db.from('csat_exams').select('id, label, kind, month, exam_year, organizer').eq('organizer', 'kice'), 'csat_exams')),
    ...(goalExam === 'hakpyeong' ? await selectSmall<ExamRow>(() => db.from('csat_exams').select('id, label, kind, month, exam_year, organizer').eq('organizer', 'edu_office'), 'csat_exams') : []),
  ]
  const keyRows = await selectByChunks<{ exam_id: string; no: number; points: number }>(
    examRows.map((e) => e.id),
    20,
    (chunk) => db.from('csat_dx_answer_key').select('exam_id, no, points').in('exam_id', chunk),
    'csat_dx_answer_key',
  )
  const keyByExam: Record<string, { no: number; points: number }[]> = {}
  for (const k of keyRows) (keyByExam[k.exam_id] ??= []).push({ no: k.no, points: k.points })
  // Reveal Gate — 보류 시험(오답 원인 Pilot 수집 중)은 기준 시험 후보에서 뺀다(문항별 함정 계열 연결이 지도에 실리지 않게 · 판정 실패면 전부 빠져 지도는 준비 중)
  const heldExams = await embargoedExamIds(examRows.map((e) => e.id))
  // 오답률 관측이 있는 회차(교육청 회차를 읽을 때만 묻는다 — 평가원은 기존 경로가 오답률을 따로 읽는다)
  const officeIds = examRows.filter((e) => e.organizer === 'edu_office').map((e) => e.id)
  const ratedOffice = new Set<string>()
  if (officeIds.length) {
    const rated = await selectByChunks<{ exam_id: string }>(officeIds, 20, (chunk) => db.from('csat_map_item_rate').select('exam_id').in('exam_id', chunk).limit(1000), 'csat_map_item_rate')
    for (const x of rated) ratedOffice.add(x.exam_id)
  }
  const scoped: ScopeCandidate[] = examRows.filter((e) => !heldExams.has(e.id)).map((e) => ({
    id: e.id,
    label: e.label,
    held: (e.exam_year ?? 0) * 100 + (e.month ?? 0),
    itemCount: keyByExam[e.id]?.length ?? 0,
    pointsTotal: (keyByExam[e.id] ?? []).reduce((s, k) => s + k.points, 0),
    organizer: e.organizer,
    kind: e.kind,
    month: e.month,
    hasRates: e.organizer === 'kice' || ratedOffice.has(e.id),
  }))
  const scope = scopeCandidates(goalExam, scoped)
  const candidates: ExamCandidate[] = scope.candidates
  const selection = selectReferenceExams(candidates, settings.reference_exams)
  const examIds = selection.exams.map((e) => e.id)
  const examLabels = Object.fromEntries(examRows.map((e) => [e.id, e.label]))

  // 오답률(관측 원장) — 없는 문항은 미관측(null)
  const rateRows = await selectByChunks<{ exam_id: string; no: number; error_rate: number | string }>(
    examIds,
    5,
    (chunk) => db.from('csat_map_item_rate').select('exam_id, no, error_rate').in('exam_id', chunk),
    'csat_map_item_rate',
  )
  const rate = new Map(rateRows.map((r) => [`${r.exam_id}#${r.no}`, Number(r.error_rate)]))
  const itemsByExam: Record<string, RefItem[]> = {}
  for (const id of examIds) {
    itemsByExam[id] = (keyByExam[id] ?? []).map((k) => ({ examId: id, no: k.no, points: k.points, errorRate: rate.get(`${id}#${k.no}`) ?? null }))
  }

  // 문항 ↔ 라인 연결 재료
  const csatItems = await selectByChunks<{ id: string; exam_id: string; no: number; type_id: string | null }>(
    examIds,
    20,
    (chunk) => db.from('csat_items').select('id, exam_id, no, type_id').in('exam_id', chunk),
    'csat_items',
  )
  const itemIds = csatItems.map((i) => i.id)
  const attrRows = await selectByChunks<{ item_id: string; attribute_code: string; weight: number }>(
    itemIds,
    100,
    (chunk) => db.from('csat_dx_item_attribute').select('item_id, attribute_code, weight').in('item_id', chunk),
    'csat_dx_item_attribute',
  )
  const trapRows = await selectByChunks<{ item_id: string; trap_key: string }>(
    itemIds,
    100,
    (chunk) => db.from('csat_dx_option_trap').select('item_id, trap_key').in('item_id', chunk),
    'csat_dx_option_trap',
  )
  const familyRows = await selectSmall<{ trap_key: string; family: string | null }>(() => db.from('csat_dx_trap_family').select('trap_key, family'), 'csat_dx_trap_family')
  const familyOf = new Map(familyRows.map((f) => [f.trap_key, f.family]))

  const dx = (dxSettingsRows[0]?.settings ?? {}) as { listening?: { attribute?: string; weight?: number }; habits?: { listening?: { to_no?: number } } }
  const lineCodes = new Set(nodes.filter((n) => n.kind === 'line').map((n) => n.code))
  const lineItems = lineItemKeys({
    lineCodes,
    exams: examIds.map((id) => ({ id, items: itemsByExam[id] })),
    metaByKey: Object.fromEntries(csatItems.map((i) => [`${i.exam_id}#${i.no}`, { itemId: i.id, typeId: i.type_id }])),
    attributesByItem: group(attrRows.filter((a) => a.weight > 0), (a) => a.item_id, (a) => a.attribute_code),
    trapFamiliesByItem: group(
      trapRows.filter((t) => familyOf.get(t.trap_key)),
      (t) => t.item_id,
      (t) => familyOf.get(t.trap_key) as string,
    ),
    byType: Object.fromEntries(links.filter((l) => l.link_kind === 'type').map((l) => [l.ref, l.line_code])),
    byNo: Object.fromEntries(links.filter((l) => l.link_kind === 'item_no').map((l) => [l.ref, l.line_code])),
    listening: { attribute: dx.listening?.attribute ?? 'A7', weight: dx.listening?.weight ?? 0, toNo: dx.habits?.listening?.to_no ?? 17 },
  })

  // 최신 스냅샷 → 현재 관찰값. 저장된 지도 지표를 그대로 믿을 수 없으면 저장 없이 지금 입력으로 다시 계산한다:
  //   옛 엔진 버전(예: Record Quality Layer 전 rule-v1) · 지도 계산이 꺼졌거나 실패한 채 저장(mapStatus ≠ ok — 시드 전 기록 등) ·
  //   순위 축소 추정의 분모(den)가 없는 2026-10-08 이전 지표(없으면 k=8 보정을 건너뛰어 행동이 달라진다)
  // Reveal Gate — 보류 시험(오답 원인 Pilot 수집 중) 기록이 있는 학습자는 관찰값(정오 · 점수 파생)을 싣지 않는다(embargo-gate · 판정 실패면 보류)
  const heldDecision = await userHeldSessionDecision(userId)
  const heldUser = heldDecision.held || heldDecision.failed
  const [stored] = heldUser ? [] : await loadSnapshots(db, userId, 1)
  let snap = stored
  if (stored && staleMapEvidence(stored)) {
    const fresh = await computeSnapshotNow(db, userId, now)
    snap = { ...stored, engineVersion: fresh.result.engineVersion, rawScore: fresh.result.rawScore, habitFlags: fresh.result.habitFlags, evidence: fresh.evidence as typeof stored.evidence }
  }
  const ev = snap?.evidence
  const trendRaw = [...(ev?.trend ?? [])].reverse().find((t) => t.raw !== null)?.raw ?? null
  // 현재 위치의 근거 — 스냅샷 점수 흐름의 세션 중 **입력 신뢰도를 통과한 것만**(엔진이 진단 집계에 쓰는 같은 판정 — 점수 흐름 자체는
  // 모든 기록을 담는다). 일괄 입력 같은 의심 기록이 「최근 점수 · 이전↔최근 · 목표까지」에 섞이지 않게(Codex P1 · 2026-10-08)
  // 본인 시험 기록 — 한 번만 읽는다(GAP-15: 점수 흐름용 · rev4 As-Is 용으로 같은 세션의 응답을 두 번 읽던 것을 합쳤다).
  //   「현재 위치」(records)는 이 중 스냅샷 점수 흐름에 든 · 입력 신뢰도를 통과한 세션만(Codex P1 · 2026-10-08 규칙 그대로).
  //   rev4 As-Is 는 기록 테이블에서 직접(기록 직후 스냅샷이 없을 때 「기록 없음」으로 보이던 경합 · 2차 E2E) — 입력 신뢰도 · 시험 준비 여부는 칸으로.
  //   보류 시험 기록이 있는 학습자는 관찰값과 같이 아무것도 싣지 않는다(Reveal Gate — 이 경우 스냅샷이 없어 점수 흐름도 비어 있다).
  const trend = ev?.trend ?? []
  const learnerSessions = heldUser ? [] : await loadLearnerSessions(db, userId, trend.map((t) => t.sessionId))
  const sessionById = new Map(learnerSessions.filter((r) => r.diagnosable).map((r) => [r.id, r]))
  const trendRawById = new Map(trend.map((t) => [t.sessionId, t.raw]))
  const v4Sessions: AsIsSession[] = learnerSessions.map((r) => ({
    id: r.id, examId: r.exam_id, examLabel: r.label, takenAt: r.taken_at, enteredAt: r.created_at,
    raw: trendRawById.get(r.id) ?? r.raw_score, grade: r.grade, diagnosable: r.diagnosable, examReady: r.ready, examScope: r.examScope, mode: r.mode ?? null,
  }))
  // 기출 풀이 근거 · 항목별 안 본 문항 — 여기서 시작해 두고 아래의 다른 조회와 함께 돈다(끝에서 기다린다). 보류 기록 학습자는 관찰값과 같은 이유로 읽지 않는다(Reveal Gate)
  const pastPromise: Promise<{ read: PastItemsRead; targets: Record<string, PastItemTarget[]> | null; pool: MapServerPool | null }> = heldUser
    ? Promise.resolve({ read: { status: 'ok', items: [] }, targets: null, pool: null })
    : loadPastItems(db as SupabaseClient, userId, v4Sessions, { passageKeys: (refs) => loadPassageKeys(db, refs) })
      .then(async (read) => {
        const t = read.status === 'ok' ? await loadPastItemTargets(db as SupabaseClient, userId, v4Sessions, read.items) : null
        return { read, targets: t?.targets ?? null, pool: t && read.status === 'ok' && read.answers ? { ...t.pool, answers: read.answers } : null }
      })
  // 아래 조회가 먼저 던져도 처리되지 않은 거부로 남지 않게
  pastPromise.catch(() => undefined)
  const effortPromise = loadOtherModuleEffort(db as SupabaseClient, userId)
  const outcomeCandidate = goalVersion ? outcomeCandidateOf(goalVersion, v4Sessions.map(s => ({ ...s, examScope: s.examScope ?? null })), now.toISOString()) : null
  // The bound final assessment is judged on its own date; a later record must not leave its exposure unchecked.
  const bound = goalVersion && finalAssessment.status === 'ok' && finalAssessment.binding ? finalAssessment.binding.date : null
  const finalCandidate = goalVersion && bound ? outcomeCandidateOf(goalVersion, v4Sessions.filter(s => s.takenAt <= bound).map(s => ({ ...s, examScope: s.examScope ?? null })), now.toISOString()) : null
  for (const candidate of new Map([outcomeCandidate, finalCandidate].flatMap(c => c ? [[c.id, c] as const] : [])).values()) {
    if (!(candidate.mode === 'live' && candidate.examReady && candidate.diagnosable)) continue
    const refs = Array.from({ length: 45 }, (_, i) => `${candidate.examId}#${i + 1}`)
    const ledger = await loadExposureLedger(db, userId, refs, { sessionId: candidate.id, takenAt: candidate.takenAt }).catch((): ExposureLedger => ({ status: 'error', failed: ['dx_response'] }))
    const exposure = unexposedForAssessment(refs, ledger)
    const s = v4Sessions.find(s => s.id === candidate.id)!
    s.firstExposure = exposure.exposed.length ? 'exposed' : exposure.unknown.length ? 'unknown' : 'unseen'
  }
  const records: LearnerRecord[] = trend.flatMap((t) => {
    const r = sessionById.get(t.sessionId)
    return r ? [{ label: r.label, takenAt: r.taken_at, raw: t.raw ?? r.raw_score, grade: r.grade }] : []
  }).sort((a, b) => a.takenAt.localeCompare(b.takenAt))
  const snapshot: SnapshotInput | null = snap
    ? {
        // 데이터 없음으로 고정한 역량(A7)은 모델을 만들기 전에 입력에서 뺀다 — 영역 집계 · 근거량 · coverage 에도 남지 않게
        attributePoints: Object.fromEntries(Object.entries(ev?.attributePoints ?? {}).filter(([code]) => !NO_DATA_ATTRIBUTES.includes(code))),
        lineAccuracy: ev?.lineAccuracy ?? {},
        vOverlap: ev?.vOverlap ?? null,
        trapAvoidance: ev?.trapAvoidance ?? {},
        habitCodes: (snap.habitFlags ?? []).map((h) => h.code),
        habitEvaluable: ev?.habitEvaluable,
        currentScore: trendRaw ?? snap.rawScore,
        examSessions: ev?.examSessions ?? 0,
        responses: ev?.responses ?? 0,
      }
    : null

  const raw: MapRaw = {
    nodes,
    edges,
    tasks,
    settings,
    // One immutable goal snapshot supplies score, scope and PLAN basis. The legacy
    // latest-score table is only used when no versioned goal exists.
    goal: goalVersion?.score ?? goalRes.data?.target_score ?? null,
    doneTaskIds: new Set(doneRows.map((d) => d.task_id)),
    selection,
    itemsByExam,
    lineItems,
    habitLine: Object.fromEntries(links.filter((l) => l.link_kind === 'habit').map((l) => [l.ref, l.line_code])),
    snapshot,
    noData: NO_DATA_ATTRIBUTES,
  }

  // 연결 조회가 실패해도 지도는 그린다 — 연결만 빠진다
  let linksRead = true
  const allLinks = await loadMapPracticeLinks().catch((e) => { linksRead = false; console.error('[csat-map practice links]', e); return {} as Record<string, MapPracticeLink> })
  // Reveal Gate — 보류 시험 문항은 확인 링크 · 확인 결과(정오) · 수행 요약에서 뺀다. 판정 실패면 전부 뺀다(fail-closed · Codex P1)
  const gate = await itemRevealDecision(Object.values(allLinks).flatMap((l) => l.confirm.map((c) => c.target)))
  if (gate.failed) throw new Error('확인 문항의 공개 적격성을 확인하지 못했어요')
  const practiceLinks = withoutHeld(allLinks, gate)
  // FINAL §8 — 이 학습자에게 납품된 창작 평가 자료(혼자 확인 · 다른 날 확인)를 그 TASK 의 확인 대상에 더한다. 납품 안 된 창작 기록은 대상이 아니다
  // T-0078 — 납품 조회 오류는 「받은 자료 없음」이 아니다. 확인 대상 · 바로잡기 자료가 빠진 채 계산하지 않도록 원장 신호(undefined)에 잇는다(미설치 표는 loadAuthoredDeliveries 가 정상 [])
  let deliveriesRead = true
  const authoredRows = await loadAuthoredDeliveries(db, userId).catch((e) => { deliveriesRead = false; console.error('[csat-map authored deliveries]', e); return [] as { id: string; artifact_ref: string; task_id: string; role: string }[] })
  // FI-011 — 바로잡기 자료(교수 · 안내 연습). 평가 자료(혼자 확인 · 전이 · 다른 날 확인)는 바로잡기로 다시 쓰지 않는다(workspace.ts repairable)
  const repairRows = await loadAuthoredDeliveries(db, userId, ['model_explanation', 'guided_practice']).catch((e) => { deliveriesRead = false; console.error('[csat-map authored repair]', e); return [] as { id: string; artifact_ref: string; task_id: string; role: string }[] })
  const repairTargets: Record<string, { target: string; href: string; label: string; role: 'model_explanation' | 'guided_practice' }[]> = {}
  for (const r of repairRows) for (const key of authoredKeysOf(r.task_id)) {
    (repairTargets[key] ??= []).push({ target: r.artifact_ref, href: `/csat/learn/${r.artifact_ref.slice('authored:'.length)}?d=${r.id}`, label: r.role === 'guided_practice' ? '바로잡기 · 안내 연습' : '바로잡기 · 원리 설명 보기', role: r.role as 'model_explanation' | 'guided_practice' })
  }
  const authoredTransfers: AuthoredTransfer[] = authoredRows.filter((r) => r.role === 'transfer').flatMap((r) => authoredKeysOf(r.task_id).map((key) => ({
    key, target: r.artifact_ref, href: `/csat/learn/${r.artifact_ref.slice('authored:'.length)}?d=${r.id}`, label: '받은 자료 · 다른 글에 적용',
  })))
  for (const c of await loadAuthoredConfirms(db, userId, authoredRows).catch((e) => { deliveriesRead = false; console.error('[csat-map authored confirms]', e); return [] as AuthoredConfirm[] })) {
    const l = practiceLinks[c.task]
    if (l && !l.confirm.some((x) => x.target === c.confirm.target)) practiceLinks[c.task] = { ...l, confirm: [...l.confirm, c.confirm] }
    // 정본 연습 연결이 없는 TASK(문맥 어휘 · 어법 등 content_needed) — 창작 납품이 그 TASK 의 유일한 확인 자료다. 버리면 Workspace 가 영영 「자료 준비 중」에 남는다.
    //   원리 사슬 · 적용(chain · application)은 붙이지 않는다 — 지식 적용 원장에 없는 자료를 적용으로 기록하지 않는다
    else if (!l) practiceLinks[c.task] = { href: c.confirm.href, label: c.confirm.label, itemId: c.confirm.target.slice('authored:'.length), target: c.confirm.target, taskKey: c.confirm.taskKey, confirm: [c.confirm] }
  }
  const findAttempts = linksRead && deliveriesRead ? await loadFindAttempts(db, userId, Object.values(practiceLinks).flatMap((l) => l.confirm.map((c) => c.target))).then((rows) => gateAuthoredFirsts(db, userId, rows)).catch((e) => {
    // 빈 배열로 바꾸면 이미 확인한 학습자에게 「아직 확인 안 함」을 보인다 — undefined 로 넘겨 판정을 보류한다
    console.error('[csat-map find attempts]', e)
    return undefined
  }) : undefined
  const practiceResults = linksRead ? await loadPracticeResults(db, userId, practiceLinks, now).catch((e) => { console.error('[csat-map practice results]', e); return undefined }) : undefined
  let lifecycleActivity = linksRead && deliveriesRead ? await loadLifecycleActivity(db, userId, [...new Set([...Object.values(practiceLinks).map((l) => l.taskKey), ...Object.keys(practiceLinks).flatMap(authoredKeysOf)])], gate).catch((e) => { console.error('[csat-map lifecycle activity]', e); return undefined }) : undefined
  // T-0078 — a failed binding read must not become zero completed guided repairs.
  if (lifecycleActivity) await markGuidedRepairs(db, userId, lifecycleActivity, repairRows).catch((e) => { console.error('[csat-map guided bindings]', e); lifecycleActivity = undefined })
  // 2D/2E — 원문 안내 연습 수행 사실(서버 영수증 · 검증된 userId · 같은 목표 · asOf=now). 미설치 = 없음 · 권한/DB 오류 · 모양 불일치 = 던진다
  //   (끝낸 바로잡기가 조용히 사라져 repair 로 되돌아가는 것보다 지도 오류가 낫다)
  const receipts = await loadSourceRepairReceipts(db, userId, now)
  if (lifecycleActivity && receipts.length) lifecycleActivity.push(...receiptActivity(receipts, authoredKeysOf, now))
  for (const [key, list] of Object.entries(receiptTargets(receipts, authoredKeysOf))) (repairTargets[key] ??= []).push(...list)
  // 원리 기반 결정 기록 — 화면과 같은 함수로 서버가 다시 계산해 근거와 함께 남긴다(learning_decisions). 실패해도 지도는 그린다
  if (findAttempts) {
    await logMapDecisions(userId, practiceLinks, findAttempts).catch((e) => console.error('[csat-map decision log]', e))
  }
  // 결과 환류의 다음 칸 — 같은 원리를 다른 지문에 적용(Practice). 실학습 풀에 그 문항 말고 다른 문항이 있을 때만
  // 링크를 보일 수 있는 칸(마친 확인 · 전이 없음)이 있을 때만, 풀은 한 번만 계산한다
  const needNext = Object.entries(practiceLinks).filter(([taskId, link]) => link.taskKey === 'claim-support' && practiceResults?.[taskId]?.next === 'move_on' && !practiceResults[taskId].transfer)
  const hrefs = needNext.length ? await practiceHrefsBeyond(needNext.map(([, l]) => l.itemId), userId).catch((e) => { console.error('[csat-map practice next]', e); return {} as Record<string, string | null> }) : {}
  const practiceNext: Record<string, string> = {}
  for (const [taskId, link] of needNext) if (hrefs[link.itemId]) practiceNext[taskId] = hrefs[link.itemId] as string

  // rev4 — 확인 과제 키별 「확인 묶음 밖」 적용 문항 수(실제로 있는 만큼만). 조회 오류는 오류 경로로 보낸다(정상 조회의 실제 0과 구분)
  const { counts: transferItems, targets: transferTargets } = await loadTransferItems(db, practiceLinks)
  // FI-011 — 납품된 창작 전이 자료를 그 TASK 의 창작 키 적용 링크로(지문 정체성은 아래 loadPassageKeys 가 DB 본문 해시로)
  for (const t of authoredTransfers) (transferTargets[t.key] ??= []).push({ target: t.target, href: t.href, label: t.label })
  // Read existing source only: exact passage JSON binds progress and candidate availability.
  const passageKeys = await loadPassageKeys(db, [...(lifecycleActivity ?? []).map(a => a.itemRef), ...Object.values(transferTargets).flatMap(xs => xs.map(x => x.target)), ...Object.values(practiceLinks).flatMap(l => l.confirm.map(c => c.target))].filter((x): x is string => !!x))
  for (const a of lifecycleActivity ?? []) a.passageKey = a.itemRef ? passageKeys[a.itemRef] ?? null : null
  // T-0096 — 확인 문항의 지문 정체(서로 다른 지문 도달 조건). 모르면 null — 그 조건이 있는 TASK 에서는 그 문항을 세지 않는다(문항을 지문으로 대신하지 않는다)
  for (const l of Object.values(practiceLinks)) l.confirm = l.confirm.map(c => ({ ...c, passageKey: passageKeys[c.target] ?? null }))
  // LM-G1.4 — 수행 기록 · 첫 시도 문항의 현재 주석 해시(기존 과제 레지스트리 · 판정 아님). 못 구하면 undefined → 현재성 UNKNOWN
  let instrumentHashes: Record<string, string | null> | undefined
  try {
    const pairs = [...(lifecycleActivity ?? []).map((x) => [x.taskKey, x.itemRef] as const), ...(findAttempts ?? []).map((x) => [x.taskKey, x.itemRef] as const)]
    instrumentHashes = linksRead ? await instrumentHashesFor(pairs, item => anchorGate(item, db), undefined, (key, error) => console.error('[csat-map instrument hash]', key, error)) : undefined
  } catch (e) {
    console.error('[csat-map instrument hashes]', e)
    instrumentHashes = undefined
  }
  for (const [key, list] of Object.entries(transferTargets)) {
    if (list.some(l => !passageKeys[l.target])) throw new Error('적용 후보의 지문 식별 자료를 확인하지 못했어요')
    transferTargets[key] = list.filter(l => !!passageKeys[l.target]).map(l => ({ ...l, passageKey: passageKeys[l.target] }))
    transferItems[key] = new Set(transferTargets[key].map(l => passageKeys[l.target])).size
  }

  // 저장된 운영량은 단계 판정의 입력이다. 실제 조회 실패는 기본량으로 대체하지 않고 오류 경계로 보낸다.
  const assessCandidates = [...new Set([...Object.values(practiceLinks).flatMap((l) => l.confirm.map((c) => c.target)), ...Object.values(transferTargets).flatMap((xs) => xs.map((x) => x.target))])]
  // T-0159 — 지도 기출 목록 보호 전용 원장(평가 원장과 분리 — 후보에 따라 이벤트가 달라지므로 섞으면 평가 · 전이 공급 결과가 바뀐다).
  //   후보 = 확인 · 전이 후보 + 연구 합의 사례. 화면 기출 목록만 읽는다
  const studyCandidates = [...new Set([...assessCandidates, ...STUDY_CANDIDATES])]
  const [assessLedger, studyLedger] = await Promise.all([
    loadExposureLedger(db, userId, assessCandidates).catch((e): ExposureLedger => { console.error('[csat-map exposure ledger]', e); return { status: 'error', failed: [] } }),
    loadExposureLedger(db, userId, studyCandidates).catch((e): ExposureLedger => { console.error('[csat-map study exposure ledger]', e); return { status: 'error', failed: [] } }),
  ])
  const assessmentExposure = compactLedger(assessLedger, assessCandidates)
  // T-0186 — 기출 해부 링크에 실을 현재 분석 판본(판본 번호만 · 보류 문항 제외 · 한 번에 읽기)
  const studyAnalysisVersions = await loadStudyAnalysisVersions(db, studyCandidates).catch((e): Record<string, number> => { console.error('[csat-map study analysis versions]', e); return {} })
  const studyExposure = compactLedger(studyLedger, studyCandidates)
  const transferReserved = Object.fromEntries(Object.entries(transferTargets).map(([key, xs]) => [key, xs.map((x) => x.target)]))
  for (const [key, targets] of Object.entries(transferTargets)) {
    transferTargets[key] = executableTransferTargets(targets, assessmentExposure)
    transferItems[key] = new Set(transferTargets[key].map(l => l.passageKey)).size
  }

  const { read: pastItemsRead, targets: pastItemTargets, pool: serverPool } = await pastPromise
  const otherEffort = await effortPromise

  const managedMap = await readLearnerCatalog(db as SupabaseClient).catch(() => ({ status: 'error' as const, catalog: null }))
  const out: MapPageData = {
    managedMap,
    now: now.toISOString(),
    // 관찰값을 싣지 않은 이유 — 보류 시험 기록(held) · 판정 실패(failed). 화면이 「기록 없음」 으로 오해하지 않게(v3 M1)
    heldGate: heldDecision.failed ? 'failed' : heldDecision.held ? 'held' : 'none',
    v4: {
      sessions: v4Sessions,
      ...(pastItemsRead.status === 'ok' && !heldUser ? { pastItems: pastItemsRead.items } : {}),
      pastItemsRead: heldUser ? 'held' : pastItemsRead.status,
      ...(pastItemTargets ? { pastItemTargets } : {}),
      ...(otherEffort ? { otherEffort } : {}),
      ...(pastItemsRead.status === 'ok' && !heldUser ? { changes: mapChangesOf({ sessions: v4Sessions, items: pastItemsRead.items, answers: pastItemsRead.answers ?? [] }) } : {}),
      proxyCovers: snap ? (ev?.trend ?? []).map((t) => t.sessionId) : [],
      refItems: examIds.flatMap((id) => itemsByExam[id]),
      transferItems,
      transferTargets,
      repairTargets,
      saved,
      assessmentExposure,
      transferReserved,
      studyExposure,
      studyAnalysisVersions,
      // LM-G1.3a — 계산에 쓴 목표(저장 이력 그대로) · 목표 시험 범위와 지원 상태(미지원은 다른 시험으로 대신하지 않는다)
      target: { goal: goalVersion, scope: { exam: scope.exam, status: scope.status, reason: scope.reason, exams: selection.exams.map((e) => ({ id: e.id, label: e.label })) } },
      profileWeeklyMinutes,
      finalAssessment,
      viewer: userId,
    },
    model: buildMapModel(raw, examLabels),
    nodes,
    edges,
    tasks,
    sources,
    nodeSources: group(nodeSrc, (r) => r.node_code, (r) => r.source_id),
    edgeSources: group(edgeSrc, (r) => r.edge_id, (r) => r.source_id),
    doneTaskIds: [...raw.doneTaskIds],
    settings,
    practiceLinks,
    findAttempts,
    lifecycleActivity,
    instrumentHashes,
    practiceResults,
    practiceNext,
    records,
  }
  // 같은 요청의 다른 서버 조회가 다시 읽지 않게(화면으로는 가지 않는다)
  if (serverPool) setMapServerPool(out, serverPool)
  return out
}

type SessionRow = { id: string; exam_id: string; taken_at: string; created_at: string; raw_score: number | null; grade: number | null; mode?: AsIsSession['mode'] }
export interface LearnerSessionRow extends SessionRow {
  /** 목표 시험 종류(examScopeOf) — 회차 정보가 없으면 null */
  examScope: GoalExam | null
  label: string
  /** 시험의 진단 반영 여부(csat_exams.diagnosis_ready) */
  ready: boolean
  /** 입력 신뢰도(record-quality) 통과 */
  diagnosable: boolean
}

/** 지도 진입 한 번의 본인 기록 조회 범위 — 최근 V4_SESSION_LIMIT 회 + 그 밖의 점수 흐름 세션(현재 위치가 빠지지 않게) */
export const V4_SESSION_LIMIT = 200

/**
 * 본인 시험 기록 · 시험 이름 · 진단 반영 여부 · 입력 신뢰도 — 세션 · 시험 · 응답을 한 번씩만 읽는다(GAP-15).
 * 응답은 20세션 묶음(20 × 45 = 900행 · 1,000행 상한 아래 — 기존 진단 로더와 같은 단위 · Codex P1).
 */
export async function loadLearnerSessions(db: Db, userId: string, trendIds: readonly string[]): Promise<LearnerSessionRow[]> {
  const { data, error } = await db.from('csat_dx_session').select('id, exam_id, taken_at, created_at, raw_score, grade, mode').eq('user_id', userId).order('taken_at', { ascending: false }).limit(V4_SESSION_LIMIT)
  if (error) throw new Error(`시험 기록 조회 실패: ${error.message}`)
  const fetched = (data ?? []) as SessionRow[]
  const have = new Set(fetched.map((r) => r.id))
  const missing = trendIds.filter((id) => !have.has(id))
  if (missing.length) fetched.push(...await selectByChunks<SessionRow>(missing, 100, (chunk) => db.from('csat_dx_session').select('id, exam_id, taken_at, created_at, raw_score, grade, mode').eq('user_id', userId).in('id', chunk), 'csat_dx_session'))
  if (fetched.length === 0) return []
  // 독해만 넣은 응답지(v5 입력 · scope = reading)는 v4 입력에서 뺀다 — 듣기를 다 틀린 시험으로 읽지 않게(S8 §1-4). 범위 표시가 없는 기존 기록은 그대로다
  const rows = dropReadingOnly(fetched, await loadReadingOnlySessionIds(db, userId))
  if (rows.length === 0) return []
  const examIds = [...new Set(rows.map((r) => r.exam_id))]
  const [exams, responses] = await Promise.all([
    selectByChunks<{ id: string; label: string; diagnosis_ready: boolean | null; organizer: string | null; kind: string | null; month: number | null }>(examIds, 100, (chunk) => db.from('csat_exams').select('id, label, diagnosis_ready, organizer, kind, month').in('id', chunk), 'csat_exams'),
    selectByChunks<{ session_id: string; item_no: number; chosen_option: number | null }>(rows.map((r) => r.id), 20, (chunk) => db.from('csat_dx_response').select('session_id, item_no, chosen_option').in('session_id', chunk), 'csat_dx_response'),
  ])
  const examById = new Map(exams.map((e) => [e.id, e]))
  const answers = new Map<string, { no: number; chosen: number | null }[]>()
  for (const r of responses) {
    const list = answers.get(r.session_id) ?? []
    list.push({ no: r.item_no, chosen: r.chosen_option })
    answers.set(r.session_id, list)
  }
  return rows.map((r) => ({
    ...r, label: examById.get(r.exam_id)?.label ?? r.exam_id, ready: examById.get(r.exam_id)?.diagnosis_ready === true,
    // GOAL-ACHIEVEMENT 3차 — 목표 시험과 같은 종류인지(목표 대비 판정 · 다른 시험은 직접 비교 불가). 회차 정보가 없으면 null
    examScope: (() => { const e = examById.get(r.exam_id); return e ? examScopeOf(e) : null })(),
    diagnosable: isDiagnosable(recordQuality(answers.get(r.id) ?? [])),
  }))
}

/**
 * rev4 Workspace 「다른 글에 적용」 학습량 — 확인 과제 키마다 확인 묶음 밖의 실제 적용 문항 수.
 *   claim-support: 실학습 Practice 풀(practice-server) · 그 밖: 활성 문항 과제 적용(knowledge_applications csat_item_task · 상태 active).
 * 보류 문항 판정(itemRevealDecision)을 거친다 — 실패는 오류 경로로 전달한다(실제 자료0과 구별).
 */
async function loadTransferItems(db: Db, links: Record<string, MapPracticeLink>): Promise<{ counts: Record<string, number>; targets: Record<string, { target: string; href: string; label: string; passageKey?: string | null }[]> }> {
  const confirmOf = new Map<string, Set<string>>()
  for (const l of Object.values(links)) for (const c of l.confirm) {
    const s = confirmOf.get(c.taskKey) ?? new Set<string>()
    s.add(c.target)
    confirmOf.set(c.taskKey, s)
  }
  if (confirmOf.size === 0) return { counts: {}, targets: {} }
  const [pool, apps] = await Promise.all([
    confirmOf.has(PRACTICE_SLUG) ? loadPracticePool({ preview: false }) : Promise.resolve([]),
    selectSmall<{ surface_ref: string; audience: unknown }>(() => db.from('knowledge_applications').select('surface_ref, audience').eq('surface', 'csat_item_task').eq('status', 'active').or([...confirmOf.keys()].map((k) => `surface_ref.like.${k}:*`).join(',')), 'knowledge_applications'),
  ])
  const byKey = new Map<string, Set<string>>()
  const add = (key: string, item: string) => { if (!confirmOf.get(key)?.has(item)) byKey.set(key, (byKey.get(key) ?? new Set()).add(item)) }
  for (const p of pool) add(PRACTICE_SLUG, p.itemId)
  // 「다른 글에 적용」 링크 = 연습 풀의 전이 유형(주제 · 제목) 문항 — 연습 화면이 이 문항을 phase 'transfer' 로 기록한다
  const transferPhase = new Set(pool.filter((p) => p.phase === 'transfer' && !confirmOf.get(PRACTICE_SLUG)?.has(p.itemId)).map((p) => p.itemId))
  // 다른 과제의 「다른 글에 적용」 = role=transfer 로 출시된 문항(문항 화면에서 풀면 phase 'transfer' 로 기록된다 · 6차)
  const roleTransfer = new Map<string, Set<string>>()
  for (const a of apps) {
    const r = parseItemTaskRef(a.surface_ref)
    if (!r || !confirmOf.has(r.taskKey)) continue
    add(r.taskKey, r.itemId)
    if (r.taskKey !== PRACTICE_SLUG && isTransferRole(a.audience) && !confirmOf.get(r.taskKey)?.has(r.itemId)) roleTransfer.set(r.taskKey, (roleTransfer.get(r.taskKey) ?? new Set()).add(r.itemId))
  }
  const candidates = [...new Set([...byKey.values()].flatMap((s) => [...s]))]
  const gate = await itemRevealDecision(candidates)
  if (gate.failed) throw new Error('적용 문항의 공개 적격성을 확인하지 못했어요')
  const counts = Object.fromEntries([...confirmOf.keys()].map((k) => [k, [...(byKey.get(k) ?? [])].filter((i) => !gate.held.has(i)).length]))
  const targets: Record<string, { target: string; href: string; label: string }[]> = {}
  if (confirmOf.has(PRACTICE_SLUG)) targets[PRACTICE_SLUG] = [...transferPhase].filter((i) => !gate.held.has(i)).map((i) => ({ target: i, href: `/csat/practice/${PRACTICE_SLUG}?item=${encodeURIComponent(i)}`, label: '다른 글에 적용' }))
  for (const [k, ids] of roleTransfer) targets[k] = [...ids].filter((i) => !gate.held.has(i)).map((i) => ({ target: i, href: `/csat/item/${toItemSlug(i)}?check=1#principle`, label: '다른 글에 적용' }))
  return { counts, targets }
}

/** 보류 문항을 확인 링크에서 뺀다 — 확인 문항이 하나도 안 남으면 그 과제 링크를 뺀다. 판정 실패면 링크 없음 */
export function withoutHeld(links: Record<string, MapPracticeLink>, gate: { held: Set<string>; failed: boolean }): Record<string, MapPracticeLink> {
  if (gate.failed) return {}
  const out: Record<string, MapPracticeLink> = {}
  for (const [taskId, link] of Object.entries(links)) {
    const confirm = link.confirm.filter((c) => !gate.held.has(c.target))
    if (confirm.length === 0) continue
    out[taskId] = gate.held.has(link.target) ? { ...link, ...confirm[0], itemId: confirm[0].target, confirm } : { ...link, confirm }
  }
  return out
}

/**
 * 결과 환류 — 연결된 실행 과제의 본인 수행 기록과 첫 시도. 이 db 는 서버 키라서 user_id 로 직접 좁힌다.
 * 네 조회(연습 · 전이 · 첫 시도 뷰 · 복습 예약) 중 하나라도 실패하면 던진다 — 호출부가 practiceResults 를 undefined(읽기 실패)로 둔다.
 *   예전에는 전이 · 첫 시도 · 예약 실패를 빈 배열로 접어 summarizePractice 가 transfer null · reviewAt null · next 'move_on' 을
 *   확정했고, StepSheet 는 복습이 도래했는데 「이 확인은 마쳤어요」, 이미 전이했는데 「다른 지문으로 한 번 더」, 첫 시도 경고 소실을 그렸다.
 */
export async function loadPracticeResults(db: Db, userId: string, links: Record<string, MapPracticeLink>, now: Date): Promise<Record<string, PracticeResult>> {
  // 확인 문항 전부 — 첫 문항만 읽으면 다른 확인 문항의 수행 · 복습 예약이 빠진다
  const items = [...new Set(Object.values(links).flatMap((l) => (l.confirm?.length ? l.confirm.map((c) => c.target) : [l.itemId])))]
  const keys = [...new Set(Object.values(links).flatMap((l) => (l.confirm?.length ? l.confirm.map((c) => c.taskKey) : [l.taskKey])))]
  if (items.length === 0) return {}
  const LIMIT = 500
  // 연습(연결 문항)과 전이(같은 과제 키 · 다른 문항)를 따로 읽는다 — 한쪽이 많아도 다른 쪽이 창에서 밀려나지 않게. 최근부터
  const [prac, tran, first, rev] = await Promise.all([
    db.from('learning_task_attempts').select('task_key, item_ref, is_correct, answered_at, phase').eq('user_id', userId).in('task_key', keys).in('item_ref', items).neq('phase', 'transfer').order('answered_at', { ascending: false }).limit(LIMIT),
    db.from('learning_task_attempts').select('task_key, item_ref, is_correct, answered_at, phase').eq('user_id', userId).in('task_key', keys.flatMap(transferKeysOf)).not('item_ref', 'in', `(${items.map((i) => `"${i}"`).join(',')})`).order('answered_at', { ascending: false }).limit(LIMIT),
    db.from('learning_first_attempts').select('attempt_id, session_id, task_key, item_ref, is_correct, help_level, after_explanation, timing_uncertain, answered_at, phase').eq('user_id', userId).in('item_ref', items).order('answered_at'),
    db.from('learning_sessions').select('item_ref, review_at, deleted_at').eq('user_id', userId).in('item_ref', items).not('review_at', 'is', null),
  ])
  if (prac.error) throw new Error(`수행 기록 조회 실패: ${prac.error.message}`)
  // 전이 · 첫 시도 · 예약도 접지 않는다 — 빈 배열은 「전이 없음 · 도움 모름 · 예약 없음」이라는 확정 판정이 돼 다음 행동이 틀린다
  if (tran.error) throw new Error(`전이 기록 조회 실패: ${tran.error.message}`)
  if (first.error) throw new Error(`첫 시도 조회 실패: ${first.error.message}`)
  if (rev.error) throw new Error(`복습 예약 조회 실패: ${rev.error.message}`)
  const tranRows = tran.data ?? []
  const firstsRaw = (first.data ?? []) as (FirstAttemptRow & { attempt_id?: number; session_id?: string | null })[]
  // 세션을 건너온 도움을 첫 시도 요약에 반영(읽을 때 판정)
  const cross = await loadCrossVerdicts(db, userId, firstsRaw)
  const firsts: FirstAttemptRow[] = firstsRaw.map((f) => {
    const v = cross.get(Number(f.attempt_id)) ?? 'independent'
    return v === 'helped' ? { ...f, help_level: 'viewed_first' } : v === 'uncertain' ? { ...f, timing_uncertain: true } : f
  })
  const reviews = (rev.data ?? []) as ReviewRow[]
  const out = practiceResultsFor(links, [...(prac.data ?? []), ...tranRows] as AttemptRow[], firsts, reviews, now)
  // 창을 채운 학습자 — 횟수만 정확히 다시 센다(연결 수만큼 head 요청)
  const exact = async (q: PromiseLike<{ count: number | null; error: { message: string } | null }>, what: string) => {
    const { count, error } = await q
    if (error || count === null) throw new Error(`${what} 조회 실패: ${error?.message ?? 'count=null'}`)
    return count
  }
  for (const [taskId, link] of Object.entries(links)) {
    // 확인 문항 전부 — 집계(practiceResultsFor)와 같은 범위로 다시 센다
    const targets = link.confirm?.length ? link.confirm.map((c) => c.target) : [link.itemId]
    const inList = `(${targets.map((i) => `"${i}"`).join(',')})`
    if ((prac.data ?? []).length >= LIMIT) {
      out[taskId] = { ...out[taskId], attempts: await exact(db.from('learning_task_attempts').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('task_key', link.taskKey).in('item_ref', targets).neq('phase', 'transfer'), '수행 횟수') }
    }
    if (tranRows.length >= LIMIT && out[taskId].transfer) {
      const n = await exact(db.from('learning_task_attempts').select('id', { count: 'exact', head: true }).eq('user_id', userId).in('task_key', transferKeysOf(link.taskKey)).not('item_ref', 'in', inList), '전이 횟수')
      out[taskId] = { ...out[taskId], transfer: { ...out[taskId].transfer!, attempts: n } }
    }
  }
  return out
}

/** 단계마다 화면과 같은 결정을 서버에서 다시 계산해 기록한다 — 지도 과제 id(B6-3)의 줄 코드가 속한 학습 단계로 묶는다 */
async function logMapDecisions(userId: string, links: Record<string, MapPracticeLink>, attempts: FindAttemptRow[]): Promise<void> {
  const entries: DecisionLogEntry[] = []
  for (const [taskId, link] of Object.entries(links)) {
    if (!link.chain) continue
    const step = ALL_STEPS.find((s) => s.lines.includes(taskId.split('-')[0]))
    if (!step) continue
    const targets = link.confirm.map((c) => ({ itemRef: c.target, taskKey: c.taskKey }))
    const outcome = findOutcome(targets, attempts)
    const decision = decideStep({
      stepKey: step.key,
      findTaskId: taskId,
      outcome,
      chain: link.chain,
      confirm: link.confirm.map((c) => ({ itemRef: c.target, href: c.href, label: c.label })),
      triedItems: [...new Set(attempts.filter((a) => a.phase === 'practice' && a.activity !== 'practice' && link.confirm.some((c) => c.target === a.itemRef && c.taskKey === a.taskKey)).map((a) => a.itemRef))],
      practiceHref: link.taskKey === PRACTICE_SLUG ? `/csat/practice/${PRACTICE_SLUG}` : null,
    })
    entries.push({ decision, application: link.application ?? null })
  }
  if (entries.length === 0) return
  // 합성 여부 — 기록이 아니라 **계정**으로 판정한다(기록이 아직 없는 합성 계정의 첫 추천이 실제로 섞이던 결함 · Codex P2).
  //   기록 쪽 synthetic 과 같은 기준(SYNTHETIC_EMAIL_DOMAINS)
  const { data: who } = await (createAdminClient() as unknown as SupabaseClient).auth.admin.getUserById(userId)
  const synthetic = isSyntheticEmail(who?.user?.email ?? null)
  await recordDecisions(userId, synthetic, entries)
}

/** No schema change: exact canonical source JSON; unknown/empty passages cannot prove distinct progress. */
/**
 * T-0186 — 기출 해부 후보 문항별 「현재 분석 판본」. 문항 화면(loadCsatItemExplain · lib/csat/learner.ts 의 csat_item_analyses
 *   published 최신 version)과 판단 결속(bound-item 의 expectedVersion)이 쓰는 같은 값이다 — 새 규칙이 아니다.
 * Reveal Gate: itemRevealDecision 으로 보류 문항을 먼저 빼고(판정 실패면 전부 모름) 남은 문항의 version 만 읽는다.
 *   정답 · 해설 컬럼은 읽지 않는다. 조회 1회(.in) — 문항 수와 무관(N+1 없음). 형식 밖 값(1 이상 9자리 정수 아님)은 싣지 않는다.
 */
export async function loadStudyAnalysisVersions(db: Db, refs: readonly string[], gate: (ids: readonly string[]) => Promise<{ held: Set<string>; failed: boolean }> = (ids) => itemRevealDecision(ids)): Promise<Record<string, number>> {
  const ids = [...new Set(refs.filter(Boolean))]
  if (ids.length === 0) return {}
  const g = await gate(ids)
  if (g.failed) return {}
  const open = ids.filter((id) => !g.held.has(id))
  if (open.length === 0) return {}
  const { data, error } = await db.from('csat_item_analyses').select('item_id,version').eq('status', 'published').in('item_id', open)
  // 응답 1,000행 벽에 닿으면 잘렸을 수 있다 — 최신 판을 놓친 값을 싣느니 모름으로 둔다
  if (error || !data || data.length >= 1000) return {}
  const out: Record<string, number> = {}
  for (const r of data as { item_id: string; version: number | null }[]) {
    const v = r.version
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 999_999_999 || !open.includes(r.item_id)) continue
    if (!(out[r.item_id] >= v)) out[r.item_id] = v
  }
  return out
}

export async function loadPassageKeys(db: Db, refs: readonly string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  // FI-011 — 창작 자료의 지문 정체성 = DB 가 계산한 정규화 본문 해시(passage_key). 클라이언트 ref · 그룹 이름을 지문으로 보지 않는다
  const authored = [...new Set(refs.filter((r) => isAuthoredRef(r)))]
  if (authored.length) {
    const { data, error } = await db.from('authored_item').select('ref, passage_key').in('ref', authored)
    if (error && !(error.code && MISSING_TABLE.has(error.code))) throw new Error(`창작 지문 정체성 조회 실패: ${error.message}`)
    for (const r of (data ?? []) as { ref: string; passage_key: string }[]) out[r.ref] = `authored:${r.passage_key}`
  }
  const legacy = refs.filter((r) => !isAuthoredRef(r))
  const wanted = new Set(legacy)
  const exams = [...new Set(legacy.map(x => x.split('#')[0]).filter(Boolean))]
  if (!exams.length) return out
  const rows = await selectByChunks<{ exam_id: string; no: number; passage: unknown }>(exams, 10,
    chunk => db.from('csat_items').select('exam_id, no, passage').in('exam_id', chunk), 'passage identity')
  for (const row of rows) {
    const ref = row.exam_id + '#' + row.no
    if (!wanted.has(ref) || row.passage === null || row.passage === undefined) continue
    const value = canonicalJson(row.passage)
    if (value === '""' || value === '[]' || value === '{}') continue
    out[ref] = createHash('sha256').update(value).digest('hex')
  }
  return out
}
