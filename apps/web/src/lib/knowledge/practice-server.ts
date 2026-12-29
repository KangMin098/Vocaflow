// apps/web/src/lib/knowledge/practice-server.ts
// /csat/practice 서버 쪽 — 문항 풀 · 내 기록 · 제출(채점 → 기록 → 판정). docs/csat-learner/PRACTICE_PORT.md
//
// 문항 풀:
//   annotated = 정본 주장/근거 주석이 있고 지금 골격과 서명이 같은 문항(currentAnnotation). 학습자에게는 적용이 active 이고
//               채택 사슬이 살아 있을 때만(loadLiveApplication) — 정본 product-server 와 같은 게이트.
//   skeleton  = 골격 115문항(R-CLAIM · GIST · TOPIC · TITLE) 중 정답 근거 앵커가 있는 것. **관리자 미리보기에서만** 보인다 —
//               출처 · 권리 · 정답 · 해설 · 근거 · 난도 확인 전에는 운영 학습 · 효과 검증에 쓰지 않는다(VNEXT_MERGE §0).
// 정답 키는 기록이 저장된 뒤에만 응답으로 나간다(submitPractice 의 순서가 그 경계다).
import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { loadItemSkeleton, skeletonSiblings } from '@/lib/csat/skeleton'
import { createAdminClient } from '@/lib/supabase/admin'

import { annotatedItemIds, annotationFor, annotationHash, gradeClaimSupport, type ClaimSupportAnnotation } from './claim-support'
import { currentItemTask } from './item-tasks'
import {
  PRACTICE_SLUG,
  PRACTICE_TASK,
  SKELETON_TASK,
  TRAIN_TYPES,
  TRANSFER_TYPES,
  checkAnswerRange,
  gradePractice,
  keyFromAnnotation,
  keyFromSkeleton,
  phaseOfType,
  practiceFeedback,
  type DistractorNote,
  type HelpLevel,
  type MyAttempt,
  type PoolKind,
  type PracticeFeedback,
  type PracticeKey,
  type PracticePhase,
  type PracticeSubmission,
  type ReviewSession,
} from './practice'
import { selectWriter, stableUuid, type AttemptWriter } from './practice-writer'
import { crossSessionHelp, type CrossSession } from './prior-help'
import { kstDateOf, kstReviewDate } from './review-date'
import { CLAIM_SUPPORT_TASK, itemTaskRef, loadLiveApplication, loadMapPracticeLinks } from './product-server'
import { reservedPracticePool, type ExposureLedger } from '@/lib/csat/map/v62/assessment-exposure'
import { loadExposureLedger } from '@/lib/csat/map/v62/exposure-ledger'
import { canRevealItem, embargoedItemIds } from '@/lib/csat/embargo-gate'

/** 정본 주석이 있는 문항 — claim-support.ts 의 주석 레지스트리에서 만든다(손 목록이면 주석을 늘려도 연습 풀이 1문항에 머문다) */
export const ANNOTATED_ITEM_IDS: readonly string[] = annotatedItemIds()

export interface PoolEntry {
  itemId: string
  no: number
  examLabel: string
  typeId: string
  phase: PracticePhase
  kind: PoolKind
  /** 학습자에게 가는 막대(문장 글자 수) */
  bars: number[]
  /** 관계를 묻는 문장(주석 문항만) */
  relationSentence: number | null
}

export interface ServerEntry extends PoolEntry {
  key: PracticeKey
  contentHash: string
  applicationId: string | null
  appVersion: number | null
}

function admin(): SupabaseClient {
  return createAdminClient() as unknown as SupabaseClient
}

async function serverPool(opts: { preview: boolean }, client?: SupabaseClient): Promise<ServerEntry[]> {
  const out: ServerEntry[] = []
  const annotated = new Set<string>(ANNOTATED_ITEM_IDS)
  for (const typeId of [...TRAIN_TYPES, ...TRANSFER_TYPES]) {
    const phase = phaseOfType(typeId)!
    for (const s of skeletonSiblings(typeId)) {
      const sk = loadItemSkeleton(s.id)
      if (!sk) continue
      const bars = sk.sentences.map((x) => x.chars)
      if (annotated.has(s.id)) {
        // 정본 레지스트리(item-tasks)가 과제 종류를 일반화했다 — 이 연습은 「주장과 근거」 만 채점하므로 그 과제의 살아 있는 주석만 쓴다
        const task = currentItemTask(s.id)
        if (!task || task.def.key !== CLAIM_SUPPORT_TASK) continue
        const ann = task.ann as unknown as ClaimSupportAnnotation
        const live = await loadLiveApplication('csat_item_task', itemTaskRef(CLAIM_SUPPORT_TASK, s.id), client)
        if (!live && !opts.preview) continue
        out.push({
          itemId: s.id, no: s.no, examLabel: s.exam_label, typeId, phase, kind: 'annotated', bars,
          relationSentence: ann.relationProbe.sentence, key: keyFromAnnotation(ann), contentHash: annotationHash(ann),
          applicationId: live?.app.id ?? null, appVersion: live?.app.version ?? null,
        })
        continue
      }
      if (!opts.preview) continue
      const key = keyFromSkeleton(sk)
      if (!key) continue
      out.push({
        itemId: s.id, no: s.no, examLabel: s.exam_label, typeId, phase, kind: 'skeleton', bars, relationSentence: null, key,
        contentHash: `skeleton:${JSON.stringify(bars)}:${JSON.stringify(sk.anchors.find((a) => a.id === 'answer')?.sentences ?? [])}`,
        applicationId: null, appVersion: null,
      })
    }
  }
  // 주석 문항 먼저, 그다음 최근 회차부터
  // Reveal Gate — 보류 시험(오답 원인 Pilot 수집 중) 문항은 연습 풀에서 뺀다(판정 실패면 전부 보류 · fail-closed)
  const held = await embargoedItemIds(out.map((e) => e.itemId))
  return out.filter((e) => !held.has(e.itemId)).sort((a, b) => (a.kind === b.kind ? b.itemId.localeCompare(a.itemId) || a.no - b.no : a.kind === 'annotated' ? -1 : 1))
}

/**
 * 학습자에게 「같은 원리를 다른 지문에 적용」 을 안내해도 되나 — 실학습 풀(미리보기 아님)에 그 문항 말고 다른 문항이 있을 때만.
 * 있으면 Practice 화면 주소, 없으면 null(같은 문항뿐인데 「다른 지문」 이라고 말하지 않는다).
 */
export async function practiceHrefBeyond(itemId: string, userId: string): Promise<string | null> {
  return (await practiceHrefsBeyond([itemId], userId))[itemId] ?? null
}

/** 여러 문항을 한 번에 — 풀은 요청당 한 번만 계산한다(문항마다 다시 읽지 않는다) */
export async function practiceHrefsBeyond(itemIds: string[], userId: string): Promise<Record<string, string | null>> {
  if (itemIds.length === 0) return {}
  const pool = await serverPool({ preview: false }, admin())
  const { reserved } = await practiceReservation(userId)
  const href = `/csat/practice/${PRACTICE_SLUG}`
  return Object.fromEntries(itemIds.map((id) => [id, pool.some((e) => e.itemId !== id && !reserved.has(e.itemId)) ? href : null]))
}

/**
 * #281 E01 · 4 — 연습 ↔ 독립 확인 경계. 지도가 독립 확인 문항으로 쓰는 문항(어느 과제 키든)은, 이 학습자가 아직 어떤 경로로도
 * 보지 않은 동안 연습에서 뺀다(연습이 확인 재고를 소모해 「처음 본 문항」 판정을 거짓으로 만들지 않게).
 * 노출 원장 · 연결을 못 읽으면 확인 문항 전부를 예약으로 본다(fail-closed — 연습이 비면 화면이 대체 안내를 보인다).
 * 미노출 전이 후보도 예약한다. 같은 지문을 공유한 다른 문항 ID도 보호한다.
 */
export async function practiceReservation(userId: string, client: SupabaseClient = admin()): Promise<{ status: 'ok' | 'error'; reserved: Set<string> }> {
  const pool = await serverPool({ preview: false }, client)
  const candidates = pool.map(p => p.itemId)
  let targets: string[]
  try {
    const links = await loadMapPracticeLinks(client)
    targets = [...new Set([...Object.values(links).flatMap((l) => l.confirm.map((c) => c.target)), ...pool.filter(p => p.phase === 'transfer').map(p => p.itemId)])]
  } catch (e) {
    console.error('[csat-practice reservation links]', e)
    return { status: 'error', reserved: new Set(candidates) }
  }
  const ledger = await loadExposureLedger(client, userId, [...new Set([...targets, ...candidates])]).catch((e): ExposureLedger => { console.error('[csat-practice reservation ledger]', e); return { status: 'error', failed: [] } })
  return { status: ledger.status === 'ok' ? 'ok' : 'error', reserved: reservedPracticePool(targets, candidates, ledger) }
}

/** 화면용 풀 — 정답 키 없음 */
export async function loadPracticePool(opts: { preview: boolean }): Promise<PoolEntry[]> {
  return (await serverPool(opts, admin())).map((e) => ({
    itemId: e.itemId, no: e.no, examLabel: e.examLabel, typeId: e.typeId, phase: e.phase, kind: e.kind, bars: e.bars, relationSentence: e.relationSentence,
  }))
}

/**
 * 내 기록(학습자 RLS 클라이언트 — 본인 SELECT 만). 실학습 화면은 미리보기 아닌 기록, 미리보기 화면은 미리보기 기록만 — 섞지 않는다.
 * 판정 · 완료는 호출자가 firstAttempts 로 문항마다 첫 시도만 센다.
 */
export async function loadMyAttempts(learnerDb: SupabaseClient, userId: string, opts: { preview: boolean }): Promise<MyAttempt[]> {
  const { data, error } = await learnerDb
    .from('learning_task_attempts')
    .select('id, task_key, item_ref, phase, answered_at, activity, help_level, response, session_id, received_at')
    .eq('user_id', userId)
    .in('task_key', [PRACTICE_TASK, SKELETON_TASK])
    .order('answered_at')
    .order('id')
    .limit(1000)
  if (error) throw new Error(`내 기록 읽기 실패: ${error.message}`)
  // 정본 열(activity · help_level) 우선 — NULL(G2 전 직접 기록)일 때만 response 사본으로 호환
  type Row = { session_id?: string | null; received_at?: string | null; id: number; task_key: string; item_ref: string | null; phase: string; answered_at: string; activity: string | null; help_level: string | null; response: Record<string, unknown> | null }
  const all = (data ?? []) as Row[]
  // Reveal Gate — 보류 시험 문항의 판단(claimHit 등 정오)은 최근 기록 · 역량 판정에 싣지 않는다(판정 실패면 전부 보류 · Codex P1)
  const heldItems = await embargoedItemIds([...new Set(all.map((r) => r.item_ref).filter((x): x is string => Boolean(x)))])
  const rows = heldItems.size ? all.filter((r) => !r.item_ref || !heldItems.has(r.item_ref)) : all
  // 첫 시도는 **활동과 무관하게** (과제 · 문항 · 단계)의 가장 이른 판단이다(DB 뷰 learning_first_attempts 와 같다 — 이미 answered_at · id 순).
  // 그 첫 판단이 해설 극장(theater) 등 다른 활동이면, Practice 재풀이는 첫 시도가 아니다 — 역량 판정에서만 뺀다(Codex P2).
  // 완료 · 이력은 수행 기록을 그대로 둔다(빼면 연습을 마쳐도 새로고침 뒤 미완료로 보인다)
  const firstActivity = new Map<string, string | undefined>()
  for (const r of rows) {
    const k = `${r.task_key} ${r.item_ref ?? ''} ${r.phase}`
    if (!firstActivity.has(k)) firstActivity.set(k, (r.activity ?? r.response?.activity) as string | undefined)
  }
  // 실효 도움(M8): 첫 시도 뷰의 판단 시각 기준 도움 · 판단 뒤 해설 · 시각 불확실을 읽는다 — 저장 당시 help_level 은 늦게 도착한 도움을 모른다(Codex P2).
  // 뷰에 없는 행(첫 시도가 아님 · 뷰를 못 읽음)은 저장값으로 판단한다
  const { data: firsts, error: fErr } = await learnerDb
    .from('learning_first_attempts')
    .select('attempt_id, help_level, after_explanation, timing_uncertain')
    .eq('user_id', userId)
    .in('task_key', [PRACTICE_TASK, SKELETON_TASK])
    .limit(1000)
  if (fErr) throw new Error(`첫 시도 읽기 실패: ${fErr.message}`)
  // 뷰 help_level 이 NULL(G2 전 직접 기록 — 세션 없음 · 열 없음)이면 독립 여부는 저장값(response 호환)으로, 해설 뒤 · 시각 불확실은 그대로 적용
  const view = new Map<number, { help: string | null; blocked: boolean }>()
  for (const f of (firsts ?? []) as { attempt_id?: number; help_level?: string | null; after_explanation?: boolean | null; timing_uncertain?: boolean | null }[]) {
    if (typeof f.attempt_id === 'number') view.set(f.attempt_id, { help: f.help_level ?? null, blocked: Boolean(f.after_explanation) || Boolean(f.timing_uncertain) })
  }
  // 다른 세션(새로고침 · 재선택 · 다른 기기 · 해설 극장)의 앞선 도움 · 해설 열람 — 읽을 때 M8 규칙으로(prior-help). 못 읽으면 보수적으로 독립 아님
  const itemsSeen = [...new Set(rows.map((r) => r.item_ref).filter((x): x is string => !!x))]
  const sess = itemsSeen.length
    ? await learnerDb.from('learning_sessions').select('id, item_ref, help_received_at, explanation_viewed_at, help_server_at, explanation_server_at, help_clock_suspect').eq('user_id', userId).in('item_ref', itemsSeen).limit(1000)
    : { data: [] as CrossSession[], error: null }
  const crossOk = !sess.error
  const sessions = (sess.data ?? []) as CrossSession[]
  const crossIndependent = (r: Row) => crossOk && crossSessionHelp({ sessionId: r.session_id ?? null, itemId: r.item_ref ?? '', answeredAt: r.answered_at, receivedAt: r.received_at ?? null }, sessions) === 'independent'
  const stored = (r: Row) => (r.help_level ?? r.response?.help_level ?? 'independent') === 'independent'
  const independent = (r: Row) => {
    const v = view.get(r.id)
    if (!v) return stored(r)
    return (v.help === null ? stored(r) : v.help === 'independent') && !v.blocked
  }
  return rows
    .filter((r) => (r.activity ?? r.response?.activity) === 'practice' && (r.response?.preview === true) === opts.preview)
    .filter((r) => r.item_ref && (r.phase === 'practice' || r.phase === 'transfer'))
    .map((r) => ({
      id: r.id,
      taskKey: r.task_key,
      firstElsewhere: firstActivity.get(`${r.task_key} ${r.item_ref ?? ''} ${r.phase}`) !== 'practice',
      itemId: r.item_ref as string,
      phase: r.phase as PracticePhase,
      // hint 도 독립이 아니다 — 「지금 내 상태」 판단에서 viewed_first 와 같이 뺀다(보수적)
      helpLevel: (independent(r) && crossIndependent(r) ? 'independent' : 'viewed_first') as HelpLevel,
      claimHit: typeof (r.response?.grade as Record<string, unknown> | undefined)?.claim === 'boolean' ? ((r.response!.grade as Record<string, boolean>).claim) : null,
      answeredAt: r.answered_at,
    }))
}

export class PracticeInputError extends Error {
  constructor(message: string, readonly status: 400 | 404 | 409 = 400) {
    super(message)
  }
}

async function answerOf(db: SupabaseClient, itemId: string): Promise<number | null> {
  // 보류 시험 문항이면 정답을 읽지 않는다 — 고른 답의 정오(optionCorrect)를 내지 않는다(null)
  if (!(await canRevealItem(itemId))) return null
  const { data, error } = await db.from('csat_items_public').select('answer').eq('id', itemId).maybeSingle()
  if (error) throw new Error(`정답 읽기 실패: ${error.message}`)
  const a = (data as { answer?: unknown } | null)?.answer
  return typeof a === 'number' ? a : null
}

/**
 * 고른 오답의 피드백 — 최신 발행(published) 분석의 choice_analysis[n] 만. 우리 산문(how_to_reject)이며 원문을 읽지 않는다.
 * 보류 시험 문항은 answerOf 가 이미 null 을 내 optionCorrect 가 null 이 되므로 여기까지 오지 않는다. 그래도 관문을 한 번 더 지난다.
 */
export async function distractorOf(db: SupabaseClient, itemId: string, n: number): Promise<DistractorNote | null> {
  if (!(await canRevealItem(itemId))) return null
  const { data, error } = await db
    .from('csat_item_analyses')
    .select('choice_analysis')
    .eq('item_id', itemId)
    .eq('status', 'published')
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(`분석 읽기 실패: ${error.message}`)
  return pickDistractor((data as { choice_analysis?: unknown } | null)?.choice_analysis, n)
}

/** choice_analysis 배열에서 n 번 오답 줄을 고른다 — 정답 줄 · 빈 산문 · 모양이 틀린 값은 null */
export function pickDistractor(raw: unknown, n: number): DistractorNote | null {
  if (!Array.isArray(raw)) return null
  const row = raw.find((c) => c && typeof c === 'object' && (c as { n?: unknown }).n === n) as
    | { verdict?: unknown; trap?: unknown; how_to_reject?: unknown }
    | undefined
  if (!row || row.verdict === 'correct') return null
  const line = typeof row.how_to_reject === 'string' ? row.how_to_reject.trim() : ''
  if (!line) return null
  return { n, trap: typeof row.trap === 'string' && row.trap.trim() ? row.trap.trim() : null, line }
}

export interface SubmitDeps {
  db: SupabaseClient
  writer: AttemptWriter
  pool: (opts: { preview: boolean }) => Promise<ServerEntry[]>
  answer: (itemId: string) => Promise<number | null>
  /** J01 — 고른 오답의 발행 분석 피드백(없으면 null). 정답 판정이 false 일 때만 부른다 */
  distractor?: (itemId: string, n: number) => Promise<DistractorNote | null>
  /** #281 — 이 학습자에게 아직 독립 확인으로 예약된 문항(연습 금지). 미리보기는 묻지 않는다 */
  reserved?: (userId: string) => Promise<Set<string>>
}

/** 연습 풀에 있고, 미리보기가 아니면 예약 문항이 아닌가 — 화면을 우회한 직접 요청도 서버가 막는다 */
async function entryFor(deps: SubmitDeps, userId: string, itemId: string, preview: boolean): Promise<ServerEntry> {
  const entry = (await deps.pool({ preview })).find((p) => p.itemId === itemId)
  if (!entry) throw new PracticeInputError('이 문항에는 지금 연습 과제가 없어요', 404)
  if (!preview && deps.reserved && (await deps.reserved(userId)).has(itemId)) throw new PracticeInputError('이 문항은 먼저 확인 과제로 풀어야 해요 — 연습으로 먼저 보면 처음 보는 문항 확인에 쓸 수 없어요', 409)
  return entry
}

export function defaultSubmitDeps(): SubmitDeps {
  const db = admin()
  return { db, writer: selectWriter(db), pool: (o) => serverPool(o, db), answer: (id) => answerOf(db, id), distractor: (id, n) => distractorOf(db, id, n), reserved: async (u) => (await practiceReservation(u, db)).reserved }
}

/** 복습 예약 간격(일) — 닫힌 목록. 화면 버튼과 같다 */
export const REVIEW_DAYS = [1, 3, 7] as const

/**
 * E11 복습 예약 — 판단을 낸 Practice 세션을 마치고(finished) 다시 볼 날(review_at)을 남긴다(G2 learning_session_apply).
 * 학습 지도가 이 예약을 읽어 날짜가 되면 「다시 보기」(문항 확인 과제 = 재평가)를 띄운다.
 * 같은 세션 · 같은 날짜의 재전송은 같은 mutation(duplicate). 예약은 먼저 정한 값이 남는다(review_at = coalesce).
 * 마친 시각 finishedAt 은 화면이 첫 예약 때 정해 재전송에도 그대로 보낸다 — 같은 mutation 의 payload 가 재시도마다 같아야 duplicate(Codex P1).
 */
export async function schedulePracticeReview(
  deps: SubmitDeps,
  who: { userId: string; synthetic: boolean },
  r: { itemId: string; clientSessionId: string; days: number; finishedAt: string; preview: boolean },
): Promise<{ reviewAt: string; reviewDate: string; requestedDate: string; kept: boolean; outcome: 'applied' | 'duplicate' }> {
  if (!(REVIEW_DAYS as readonly number[]).includes(r.days)) throw new PracticeInputError('예약 간격을 다시 골라 주세요')
  const entry = await entryFor(deps, who.userId, r.itemId, r.preview)
  const at = r.finishedAt
  // 「N일 뒤」 = 한국 달력 날짜 · 저장은 그 날 KST 00:00(review-date)
  const { date: requestedDate, iso: reviewAt } = kstReviewDate(r.finishedAt, r.days)
  const { data, error } = await deps.db.rpc('learning_session_apply', {
    p_user: who.userId,
    p_mutation: stableUuid(r.clientSessionId, 'review', reviewAt),
    p_client_session_id: r.clientSessionId,
    p_activity: 'practice',
    p_phase: entry.phase,
    p_item_ref: r.itemId,
    p_stage: 'finished',
    p_step: 1,
    p_steps: 1,
    p_help_level: null,
    p_at: at,
    p_review_at: reviewAt,
    p_synthetic: who.synthetic || r.preview,
    p_task_key: entry.kind === 'annotated' ? PRACTICE_TASK : SKELETON_TASK,
    p_application_id: entry.applicationId,
  })
  if (error) throw new Error(`복습 예약 실패: ${error.message}`)
  const row = (Array.isArray(data) ? data[0] : data) as { outcome?: string } | null
  if (row?.outcome === 'conflict') throw new PracticeInputError('이미 다른 날짜로 예약했어요', 409)
  if (row?.outcome !== 'applied' && row?.outcome !== 'duplicate') throw new Error(`복습 예약 실패: ${String(row?.outcome)}`)
  // 서버가 확정한 날짜를 돌려준다 — review_at 은 먼저 정한 값이 남으므로(coalesce) 응답 유실 뒤 다른 간격으로 다시 눌러도
  // 화면이 요청한 날짜로 덮지 않고 저장된 날짜를 보인다(Codex P2). 못 읽으면 이번 요청 값
  const stored = await deps.db.from('learning_sessions').select('review_at').eq('user_id', who.userId).eq('client_session_id', r.clientSessionId).maybeSingle()
  // 저장값을 확인하지 못하면 확정 날짜를 말하지 않는다(예약은 됐을 수 있으니 재시도 = 같은 mutation)
  const saved = (stored.data as { review_at?: string | null } | null)?.review_at ?? null
  if (stored.error || !saved) throw new Error(`복습 예약 확인 실패: ${stored.error?.message ?? 'review_at 없음'}`)
  const confirmed = saved
  const reviewDate = kstDateOf(confirmed)
  return { reviewAt: new Date(Date.parse(confirmed)).toISOString(), reviewDate, requestedDate, kept: reviewDate !== requestedDate, outcome: row.outcome }
}

/**
 * 판단 **전** 해설 열람 한 건(시도가 아니다) — 세션을 viewed_first 로 공개하고 열람 시각을 남긴다(별도 mutation · B8).
 * 같은 열람의 재전송은 같은 id(세션 · 열람 시각)라 duplicate. 직접 쓰기(롤백)에서는 남길 곳이 없어 false.
 */
export async function notePracticeView(
  deps: SubmitDeps,
  who: { userId: string; synthetic: boolean },
  v: { itemId: string; clientSessionId: string; viewedAt: string; preview: boolean },
): Promise<boolean> {
  const entry = await entryFor(deps, who.userId, v.itemId, v.preview)
  return deps.writer.noteExplanationView({
    userId: who.userId,
    taskKey: entry.kind === 'annotated' ? PRACTICE_TASK : SKELETON_TASK,
    applicationId: entry.applicationId,
    itemRef: v.itemId,
    contentHash: entry.contentHash,
    activity: 'practice',
    phase: entry.phase,
    helpLevel: 'viewed_first',
    synthetic: who.synthetic || v.preview,
    clientMutationId: v.clientSessionId,
    clientSessionId: v.clientSessionId,
    answeredAt: v.viewedAt,
    sec: null,
    isCorrect: false,
    answer: {},
    extra: {},
  }, v.viewedAt, null)
}

/**
 * 제출 한 건. 순서가 계약이다: 검사 → 채점 → 세션 공개(reveal) → 시도 기록 → **그 뒤에** 정답 키를 담은 판정을 만든다.
 * preview 는 관리자 확인을 마친 라우트만 true 로 넘긴다. synthetic = 미리보기 또는 합성 계정.
 */
export async function submitPractice(
  deps: SubmitDeps,
  who: { userId: string; synthetic: boolean },
  s: PracticeSubmission,
): Promise<{ outcome: 'inserted' | 'duplicate'; feedback: PracticeFeedback }> {
  const entry = await entryFor(deps, who.userId, s.itemId, s.preview)
  const rangeErr = checkAnswerRange(entry.key, s)
  if (rangeErr) throw new PracticeInputError(rangeErr)
  const grade = gradePractice(gradeClaimSupport, entry.key, s)
  const correct = await deps.answer(s.itemId)
  const optionCorrect = s.option === null || correct === null ? null : s.option === correct
  const write = {
    userId: who.userId,
    taskKey: entry.kind === 'annotated' ? PRACTICE_TASK : SKELETON_TASK,
    applicationId: entry.applicationId,
    itemRef: s.itemId,
    contentHash: entry.contentHash,
    activity: 'practice' as const,
    phase: entry.phase,
    // 기기가 보낸 사실 그대로 기록한다 — 다른 세션의 앞선 도움은 읽을 때 가른다(prior-help · 시각 순서 문제라 쓰기 때 덮지 않는다)
    helpLevel: s.helpLevel,
    synthetic: who.synthetic || s.preview,
    clientMutationId: s.clientMutationId,
    clientSessionId: s.clientSessionId,
    answeredAt: s.answeredAt,
    sec: s.sec,
    isCorrect: grade.isCorrect,
    answer: { claim: s.claim, support: s.support, relation: s.relation, option: s.option, confidence: s.confidence },
    extra: {
      preview: s.preview,
      pool: entry.kind,
      annotation: entry.kind === 'annotated' ? annotationFor(s.itemId)?.version ?? null : null,
      appVersion: entry.appVersion,
      grade: { claim: grade.claimHit, support: grade.supportOk, relation: grade.relationOk, option: optionCorrect },
    },
  }
  const sessionId = await deps.writer.reveal(write)
  const outcome = await deps.writer.record(write, sessionId)
  // 해설 열람은 시도 payload 밖의 별도 행동 — 재전송 payload 가 첫 제출과 같게 남는다
  if (outcome !== 'conflict' && s.explanationViewedAt) await deps.writer.noteExplanationView(write, s.explanationViewedAt, sessionId)
  if (outcome === 'conflict') throw new PracticeInputError('같은 제출 id 로 다른 답이 왔어요 — 화면을 새로 고쳐 주세요', 409)
  const feedback = practiceFeedback(entry.key, grade, optionCorrect, entry.phase, s.helpLevel)
  // 오답 피드백은 기록이 저장된 뒤에만(정답 키와 같은 경계). 읽기 실패는 기록을 되돌리지 않고 피드백만 비운다
  if (optionCorrect === false && s.option !== null && deps.distractor) {
    feedback.distractor = await deps.distractor(s.itemId, s.option).catch((e) => {
      console.error('[csat-practice distractor]', e)
      return null
    })
  }
  return { outcome, feedback }
}

/** 교재 뷰어의 기록 — activity 가 같은 'practice' 라 task_key 로 가른다(textbook-viewer/registry 의 taskKeyOf 와 같은 접두사) */
const TEXTBOOK_TASK_PREFIX = 'textbook:'

/**
 * 내 복습 — 본인 Practice 세션 중 복습 예약이 있는 것(학습자 RLS 클라이언트 · 본인 SELECT 만).
 * 교재의 복습은 교재 화면이 다룬다. 500행 상한을 교재 행이 채우지 않게 DB 에서 먼저 빼고, 받은 행도 한 번 더 거른다.
 * task_key 가 NULL 인 옛 세션은 그대로 둔다(NOT LIKE 는 NULL 을 떨어뜨리므로 따로 적는다)
 */
export async function loadMyReviewSessions(learnerDb: SupabaseClient, userId: string): Promise<ReviewSession[]> {
  const { data, error } = await learnerDb
    .from('learning_sessions')
    .select('item_ref, review_at, deleted_at, task_key')
    .eq('user_id', userId)
    .eq('activity', 'practice')
    .or(`task_key.is.null,task_key.not.like.${TEXTBOOK_TASK_PREFIX}%`)
    .not('review_at', 'is', null)
    .limit(500)
  if (error) throw new Error(`내 복습 읽기 실패: ${error.message}`)
  return ((data ?? []) as (ReviewSession & { task_key: string | null })[])
    .filter((r) => !r.task_key?.startsWith(TEXTBOOK_TASK_PREFIX))
    .map((r) => ({ item_ref: r.item_ref, review_at: r.review_at, deleted_at: r.deleted_at }))
}

/** 예약 해소 근거 — 같은 문항의 판단 기록(Practice · 문항 확인 과제 모두). 학습자 RLS(본인 SELECT) */
export async function loadReviewResolvers(learnerDb: SupabaseClient, userId: string, itemIds: string[]): Promise<{ itemId: string; answeredAt: string }[]> {
  if (itemIds.length === 0) return []
  const { data, error } = await learnerDb.from('learning_task_attempts').select('item_ref, answered_at').eq('user_id', userId).in('item_ref', itemIds).limit(1000)
  if (error) throw new Error(`복습 해소 기록 읽기 실패: ${error.message}`)
  return ((data ?? []) as { item_ref: string | null; answered_at: string }[]).filter((r) => r.item_ref).map((r) => ({ itemId: r.item_ref as string, answeredAt: r.answered_at }))
}
