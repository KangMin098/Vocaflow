// apps/web/src/lib/csat/map/v62/exposure-ledger.ts
//
// 학습자 노출 원장 reader(읽기 전용 · 서버). assessment-exposure.ts 의 판정 입력을 만든다.
// 원장 7개를 모두 읽는다 — G2 시도 · G2 세션(삭제 포함) · 함정 훈련 · 문제지 풀이 · 복습 큐 · 진단 응답(#281 E01: 앞의 둘만 세면 trap 노출이 빠진다)
//   · P6 learning_exposures(정답 직접 · 결정적 단서 — K6-b: 이것을 안 읽으면 판단 장면에서 정답을 연 문항이 unseen 으로 남는다). 표가 없거나 못 읽으면 error(정상 0건과 구별).
// 원장 하나라도 실패하거나 창(LIMIT)을 채우면 status=error — 일부만 읽은 결과를 「미노출」 근거로 쓰지 않는다.
// 지문 식별은 정규화(소문자 · 공백 하나) 해시 — 같은 지문을 공유한 다른 문항도 노출로 본다.
import 'server-only'
import { createHash } from 'node:crypto'

import type { SupabaseClient } from '@supabase/supabase-js'

import { canonicalJson } from './canonical-json'
import type { ExposureEvent, ExposureLedger, ExposureSource, FqReader } from './assessment-exposure'

const LIMIT = 2000
/**
 * 교재 뷰어(task_key 'textbook:…')의 행은 읽지 않는다 — 교재 문장(item_ref 'tb:…')은 기출 문항이 아니라서 후보도, 같은 지문도 될 수 없다.
 * 한 단원에 수십 행씩 쌓이므로 함께 읽으면 한 번 읽기 상한에 걸려 원장 전체가 error 가 되고 연습 문항이 모두 예약으로 막힌다.
 * task_key 가 NULL 인 옛 행은 남긴다(NOT LIKE 는 NULL 을 떨어뜨리므로 따로 적는다).
 */
const NOT_TEXTBOOK = 'task_key.is.null,task_key.not.like.textbook:%'

type Row = Record<string, unknown>

const ev = (itemRef: string, source: ExposureSource, o: Partial<ExposureEvent> = {}): ExposureEvent => ({
  itemRef, source, taskKey: null, activity: null, phase: null, helpLevel: null, sessionId: null, contentHash: null, deleted: false, ...o,
})

const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null)

/** 정규화 지문 키 — 빈 지문은 키가 없다(식별 불가 → unknown) */
export function normalizedPassageKey(passage: unknown): string | null {
  if (passage === null || passage === undefined) return null
  // Normalize source strings BEFORE JSON encoding turns newlines/tabs into
  // escape sequences. Object ordering is still canonical and deterministic.
  const normalize = (v: unknown): unknown => typeof v === 'string' ? v.toLowerCase().replace(/\s+/g, ' ').trim() : Array.isArray(v) ? v.map(normalize) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, normalize(x)])) : v
  const value = canonicalJson(normalize(passage))
  if (value === '""' || value === '[]' || value === '{}' || value === 'null') return null
  return createHash('sha256').update(value).digest('hex')
}

export async function loadExposureLedger(db: SupabaseClient, userId: string, candidates: readonly string[], historical?: { sessionId: string; takenAt: string }): Promise<ExposureLedger> {
  const [att, sess, trap, paper, queue, dx, dxs, p6] = await Promise.all([
    db.from('learning_task_attempts').select('item_ref, task_key, activity, phase, help_level, session_id, content_hash' + (historical ? ', answered_at' : ''), { count: 'exact' }).eq('user_id', userId).not('item_ref', 'is', null).or(NOT_TEXTBOOK).limit(LIMIT),
    db.from('learning_sessions').select('id, item_ref, activity, phase, task_key, deleted_at' + (historical ? ', started_at, created_at' : ''), { count: 'exact' }).eq('user_id', userId).not('item_ref', 'is', null).or(NOT_TEXTBOOK).limit(LIMIT),
    db.from('csat_trap_attempts').select('item_id' + (historical ? ', answered_at' : ''), { count: 'exact' }).eq('user_id', userId).limit(LIMIT),
    db.from('csat_session_attempts').select('item_id' + (historical ? ', answered_at' : ''), { count: 'exact' }).eq('user_id', userId).limit(LIMIT),
    db.from('csat_review_queue').select('item_id', { count: 'exact' }).eq('user_id', userId).limit(LIMIT),
    db.from('csat_dx_response').select(historical ? 'item_id, session_id, csat_dx_session!inner(user_id, taken_at)' : 'item_id, csat_dx_session!inner(user_id)', { count: 'exact' }).eq('csat_dx_session.user_id', userId).not('item_id', 'is', null).limit(LIMIT),
    // 응시 회차 — 응답 item_id 가 NULL 이어도 그 시험을 본 것(시험 전체 노출). 후보 중 그 시험 문항을 노출로 넣는다
    db.from('csat_dx_session').select(historical ? 'id, exam_id, taken_at' : 'exam_id', { count: 'exact' }).eq('user_id', userId).limit(LIMIT),
    // K6-b — P6 노출 원장(본인 행). 순서 판정은 서버 수신 시각(received_at)
    db.from('learning_exposures').select('item_ref' + (historical ? ', received_at' : ''), { count: 'exact' }).eq('user_id', userId).limit(LIMIT),
  ])
  const results: [ExposureSource, { data: unknown; error: unknown; count: number | null }][] = [['g2_attempt', att], ['g2_session', sess], ['trap', trap], ['paper', paper], ['review_queue', queue], ['dx_response', dx], ['dx_response', dxs], ['p6', p6]]
  // 해설 열람(P6)은 시험 한 회를 기록하면 수십 행씩 늘어 API 한 번 읽기 상한(1,000행)을 넘기 쉽다. 오류 없이 잘렸을 때만 나머지 쪽을 이어 읽는다
  // (2026-11-14 화면 확인: 1,012행 계정에서 원장 전체가 error 가 됐다). 이어 읽기가 실패하면 그대로 두어 아래의 잘림 판정이 error 를 낸다.
  if (!p6.error && Array.isArray(p6.data) && typeof p6.count === 'number' && p6.count > p6.data.length && p6.count < LIMIT) {
    try {
      // 첫 읽기는 정렬이 없어 이어 붙이면 겹치거나 빠질 수 있다 — 고유 키(id) 커서로 처음부터 다시 채운다(OFFSET 페이징 아님)
      const ordered: unknown[] = []
      let cursor: number | null = null
      while (ordered.length < p6.count) {
        const q = db.from('learning_exposures').select('id, item_ref' + (historical ? ', received_at' : '')).eq('user_id', userId).order('id', { ascending: true }).limit(1000)
        const page: { data: unknown; error: unknown } = await (cursor === null ? q : q.gt('id', cursor))
        if (page.error || !Array.isArray(page.data) || page.data.length === 0) break
        ordered.push(...(page.data as unknown[]))
        const last: number = Number((page.data.at(-1) as { id: unknown }).id)
        if (!Number.isFinite(last)) break
        cursor = last
      }
      if (ordered.length === p6.count) (p6 as { data: unknown }).data = ordered
    } catch {
      // 이어 읽기 실패 — 잘린 채로 두면 아래에서 error
    }
  }
  // PostgREST can cap rows below LIMIT. A missing count is not zero.
  const failed = results.filter(([, r]) => r.error || !Array.isArray(r.data) || r.count !== r.data.length || r.data.length >= LIMIT).map(([s]) => s)
  if (failed.length) return { status: 'error', failed }
  const events: ExposureEvent[] = []
  const uncertain: string[] = []
  const add = (e: ExposureEvent, at: unknown, dateOnly = false) => {
    if (!historical) { events.push(e); return }
    if (typeof at !== 'string' || !Number.isFinite(Date.parse(at))) { uncertain.push(e.itemRef); return }
    const start = Date.parse(`${historical.takenAt}T00:00:00+09:00`), end = start + 86400000
    const t = dateOnly ? Date.parse(`${at}T00:00:00+09:00`) : Date.parse(at)
    if (t < start) events.push(e)
    else if (t < end) uncertain.push(e.itemRef) // The exam itself has only a calendar date, not an ordered start time.
  }
  for (const r of att.data as unknown as Row[]) {
    const item = str(r.item_ref)
    if (item) add(ev(item, 'g2_attempt', { taskKey: str(r.task_key), activity: str(r.activity), phase: str(r.phase), helpLevel: str(r.help_level), sessionId: str(r.session_id), contentHash: str(r.content_hash) }), r.answered_at)
  }
  for (const r of sess.data as unknown as Row[]) {
    const item = str(r.item_ref)
    if (item) add(ev(item, 'g2_session', { taskKey: str(r.task_key), activity: str(r.activity), phase: str(r.phase), sessionId: str(r.id), deleted: r.deleted_at !== null && r.deleted_at !== undefined }), r.started_at ?? r.created_at)
  }
  for (const [source, res] of [['trap', trap], ['paper', paper], ['review_queue', queue], ['dx_response', dx]] as const) {
    for (const r of res.data as Row[]) {
      if (historical && source === 'dx_response' && r.session_id === historical.sessionId) continue
      const item = str(r.item_id)
      const parent = Array.isArray(r.csat_dx_session) ? r.csat_dx_session[0] : r.csat_dx_session
      if (item) add(ev(item, source), source === 'dx_response' ? (parent as Row | null)?.taken_at : r.answered_at, source === 'dx_response')
    }
  }
  for (const r of p6.data as unknown as Row[]) {
    const item = str(r.item_ref)
    if (item) add(ev(item, 'p6'), r.received_at)
  }
  for (const r of dxs.data as unknown as Row[]) {
    if (historical && r.id === historical.sessionId) continue
    for (const c of candidates) if (r.exam_id === c.split('#')[0]) add(ev(c, 'dx_response'), r.taken_at, true)
  }
  const refs = [...new Set([...candidates, ...events.map((e) => e.itemRef), ...uncertain])]
  const exams = [...new Set(refs.map((x) => x.split('#')[0]).filter(Boolean))]
  const passageKeys: Record<string, string> = {}
  for (let i = 0; i < exams.length; i += 10) {
    const { data, error } = await db.from('csat_items').select('exam_id, no, passage').in('exam_id', exams.slice(i, i + 10))
    if (error || !Array.isArray(data)) return { status: 'error', failed: ['g2_attempt'] }
    for (const row of data as { exam_id: string; no: number; passage: unknown }[]) {
      const k = normalizedPassageKey(row.passage)
      if (k) passageKeys[`${row.exam_id}#${row.no}`] = k
    }
  }
  const candidatePassages = new Set(candidates.map(c => passageKeys[c]).filter(Boolean))
  const timingUnknown = uncertain.some(ref => candidates.includes(ref) || !passageKeys[ref] || candidatePassages.has(passageKeys[ref]))
  return { status: 'ok', events, passageKeys, ...(timingUnknown ? { passageUnknown: true as const } : {}) }
}

/** 원장 한 행(필요한 칸만) — DB-1 content_qualification */
export interface FqRow {
  id: string
  artifact_kind: string
  artifact_ref: string
  artifact_revision: string
  source_revision: string | null
  source_hash: string | null
  gold_revision: string | null
  gold_hash: string | null
  task_id: string
  role: string
  axes: Record<string, { state?: string } | undefined>
  annotation_ref: string | null
  annotation_hash: string | null
  supersedes: string | null
}
export interface FqApprovalRow { id: string; qualification_id: string; scope: string }

export type FqRejection = 'superseded' | 'task' | 'role_axes' | 'source_unbound' | 'gold_unbound' | 'approval_public' | 'approval_assessment' | 'revision_stale' | 'annotation_unbound'

const ASSESS = new Set(['independent_check', 'transfer', 'delayed_check'])
const TEACH = new Set(['source_analysis', 'model_explanation', 'guided_practice'])
const pass = (r: FqRow, k: string) => r.axes?.[k]?.state === 'pass'

/**
 * 원장 행 하나를 지금 공급해도 되는가 — DB fq_role_ok 와 같은 축 규칙 + 결속(원천 · Gold · 현재 revision · 현재 주석 해시) + 철회 안 된 승인.
 * 하나라도 모르면 거절(fail-closed). 학습자 노출(G)은 여기서 보지 않는다 — 공급 시점(unexposedForAssessment).
 * 주석 결속은 I2 정본 칸(content_qualification.annotation_ref · annotation_hash — `20261018120000_workspace_supply_c_annotation_binding.sql`)으로만 인정한다.
 * 그 칸이 아직 없으면(I2 미적용) 정본 결속을 확인할 수 없으므로 적격 0건이다.
 */
export function fqRowVerdict(
  r: FqRow,
  ctx: { tasks: ReadonlySet<string>; supersededIds: ReadonlySet<string>; approvals: readonly FqApprovalRow[]; revoked: ReadonlySet<string>; currentRevision: string | null; currentAnnotation: { ref: string; hash: string } | null; registryMatch?: boolean },
): { ok: true } | { ok: false; reason: FqRejection } {
  if (ctx.supersededIds.has(r.id)) return { ok: false, reason: 'superseded' }
  if (!ctx.tasks.has(r.task_id)) return { ok: false, reason: 'task' }
  const axesOk = ['A', 'B', 'C', 'F', 'H'].every((k) => pass(r, k)) && (!TEACH.has(r.role) || pass(r, 'D')) && (!ASSESS.has(r.role) || pass(r, 'E'))
  if (!axesOk) return { ok: false, reason: 'role_axes' }
  if (!r.source_revision || !r.source_hash) return { ok: false, reason: 'source_unbound' }
  if (ASSESS.has(r.role) && (!r.gold_revision || !r.gold_hash)) return { ok: false, reason: 'gold_unbound' }
  const live = ctx.approvals.filter((a) => a.qualification_id === r.id && !ctx.revoked.has(a.id))
  if (!live.some((a) => a.scope === 'public')) return { ok: false, reason: 'approval_public' }
  if (ASSESS.has(r.role) && !live.some((a) => a.scope === 'assessment')) return { ok: false, reason: 'approval_assessment' }
  if (!ctx.currentRevision || ctx.currentRevision !== r.artifact_revision) return { ok: false, reason: 'revision_stale' }
  if (!ctx.currentAnnotation || r.annotation_ref !== ctx.currentAnnotation.ref || r.annotation_hash !== ctx.currentAnnotation.hash) return { ok: false, reason: 'annotation_unbound' }
  // I2 배포 등록부 일치(supply_annotation_matches — 납품 SQL 과 같은 정본 판정). 일치가 확인되지 않으면 공급할 수 없다
  if (ctx.registryMatch !== undefined && ctx.registryMatch !== true) return { ok: false, reason: 'annotation_unbound' }
  return { ok: true }
}

/**
 * 정식 자격(I1 content_qualification) reader. 표가 없으면 not_installed(정상 0건과 구별), 다른 오류는 error.
 * 원장은 관리자 전용 RLS 라 학습자 세션으로는 0행이 보인다 — 적격 판정은 서버 전용 클라이언트(`admin`)로만 읽는다.
 * 후보가 있는데 `admin` 이 없거나 원장 · 대체 · 승인 · 철회 중 하나라도 못 읽거나 잘리면 error — 행이 있다고 적격으로 올리지 않는다.
 * 현재 revision 은 DB 정본 함수 supply_artifact_revision(csat_item) 으로, 현재 주석 해시는 `currentAnnotation` 으로 대 본다.
 */
export async function loadFqReader(
  db: SupabaseClient,
  opts: { admin?: SupabaseClient | null; refs?: readonly string[]; tasks?: readonly string[]; currentAnnotation?: (task: string, ref: string) => Promise<{ ref: string; hash: string } | null> } = {},
): Promise<FqReader> {
  const { data, error, count } = await db.from('content_qualification').select('id', { count: 'exact' }).limit(1)
  if (error) {
    const code = (error as { code?: string }).code
    return code === '42P01' || code === 'PGRST205' ? { status: 'not_installed' } : { status: 'error' }
  }
  if (!Array.isArray(data) || typeof count !== 'number' || count < 0) return { status: 'error' }
  const refs = [...new Set(opts.refs ?? [])]
  const tasks = new Set(opts.tasks ?? [])
  if (refs.length === 0 || tasks.size === 0) return { status: 'installed', eligible: [] }
  // 후보가 있는데 판정 의존성(서버 클라이언트 · 주석 조회)이 없으면 조회 장애 — 정상 0건과 구별한다
  if (!opts.admin || !opts.currentAnnotation) return { status: 'error' }
  const admin = opts.admin
  const q = await admin.from('content_qualification')
    .select('id, artifact_kind, artifact_ref, artifact_revision, source_revision, source_hash, gold_revision, gold_hash, task_id, role, axes, annotation_ref, annotation_hash, supersedes', { count: 'exact' })
    .eq('artifact_kind', 'csat_item').in('artifact_ref', refs).limit(LIMIT)
  // I2 칸이 없으면(42703 · PGRST204) 정본 주석 결속을 확인할 수 없다 — 오류가 아니라 적격 0건
  const qcode = (q.error as { code?: string } | null)?.code
  if (qcode === '42703' || qcode === 'PGRST204') return { status: 'installed', eligible: [] }
  // 반환 상한 · 잘림 — exact count 와 반환량이 다르거나 창을 채우면 부분 원장이다
  const partial = (r: { data: unknown; count?: number | null }) => !Array.isArray(r.data) || r.count !== r.data.length || r.data.length >= LIMIT
  if (q.error || partial(q)) return { status: 'error' }
  const rows = q.data as unknown as FqRow[]
  if (rows.length === 0) return { status: 'installed', eligible: [] }
  // 대체된 행 — 같은 정체성의 다른 행이 supersedes 로 가리키는 행. 대체 행이 다른 문항에 있어도 표 전체에서 찾는다
  const ids = rows.map((r) => r.id)
  const sup = await admin.from('content_qualification').select('supersedes', { count: 'exact' }).in('supersedes', ids).limit(LIMIT)
  const ap = await admin.from('content_release_approval').select('id, qualification_id, scope', { count: 'exact' }).in('qualification_id', ids).limit(LIMIT)
  if (sup.error || ap.error || partial(sup) || partial(ap)) return { status: 'error' }
  const approvals = ap.data as unknown as FqApprovalRow[]
  const rv = approvals.length ? await admin.from('content_release_revocation').select('approval_id', { count: 'exact' }).in('approval_id', approvals.map((a) => a.id)).limit(LIMIT) : { data: [], error: null, count: 0 }
  if (rv.error || partial(rv)) return { status: 'error' }
  const supersededIds = new Set((sup.data as Row[]).map((x) => String(x.supersedes)))
  const revoked = new Set((rv.data as Row[]).map((x) => String(x.approval_id)))
  const eligible: { ref: string; task: string; role: string; qualificationId: string }[] = []
  for (const r of rows) {
    const rev = await admin.rpc('supply_artifact_revision', { p_kind: 'csat_item', p_ref: r.artifact_ref })
    if (rev.error) return { status: 'error' }
    const annotation = await opts.currentAnnotation(r.task_id, r.artifact_ref)
    // 등록부 표는 service_role 도 못 읽는다(I2 가 회수) — 정의자 함수로만 일치를 묻는다. 함수가 없으면(I2 미적용) 적격 0건
    const m = await admin.rpc('supply_annotation_matches', { p_qualification: r.id })
    const mcode = (m.error as { code?: string } | null)?.code
    if (mcode === 'PGRST202' || mcode === '42883') return { status: 'installed', eligible: [] }
    if (m.error || typeof m.data !== 'boolean') return { status: 'error' }
    const v = fqRowVerdict(r, { tasks, supersededIds, approvals, revoked, currentRevision: typeof rev.data === 'string' ? rev.data : null, currentAnnotation: annotation, registryMatch: m.data })
    if (v.ok) eligible.push({ ref: r.artifact_ref, task: r.task_id, role: r.role, qualificationId: r.id })
  }
  return { status: 'installed', eligible }
}
