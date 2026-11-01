// apps/web/src/lib/learner/r0-prior-article-contact.ts
//
// R0 사전 기사 접촉 판독기(T-0369) — **보수적 음성 관문**이다. 「안 봤다 · 자격 있음」을 판정하지 않는다.
//   계약: EXECUTION_BACKLOG「R0-PRIOR-CONTACT-READ-RESOLVER-20261101 v1」. 라우트 · 쓰기 · 스키마 없음(읽기만).
//
// 결과는 셋 중 하나뿐이다(로그인 문제 제외):
//   not_cleared — 자기 기록에 접촉 근거가 하나라도 있다(다른 조회가 실패해도 — coverage 'partial' 로 밝힌다).
//   unknown     — 근거가 없다 · 조회 실패 · 잘림 · 응답 모양 이상. **근거 없음은 미노출 증거가 아니다.**
//   (eligible · unseen · none_verified 는 이 모듈에 없다.)
//
// 근거(모두 검증된 본인 user_id 를 명시 필터 + RLS, 세션 범위 클라이언트 — 서비스 키 없음):
//   ① texts: source_url = 'article:<articleUUID>'(lib/articles/start-learning.ts) — 자료를 받을 기회였다는 뜻이지 다 읽었다는 뜻이 아니다
//   ② csat_item_attempts: text_id = articleUUID(grade_dcp_item 이 기사 ref_id 를 넣는다 — 개인 texts.id 아님) · dcp_item_id ∈ 신뢰 연결 문항
//   ③ learning_exposures: item_ref ∈ 신뢰 노출 ref(정확 일치)
//   ④ learning_task_attempts · learning_sessions: item_ref ∈ 신뢰 R0 ref(T-0367 이름공간 r0.single-mc:<id>)
//      현재 시도는 서버가 정한 mutation id · 세션 id 로만 뺀다. client_mutation_id 가 NULL 인 옛 행은 접촉으로 남는다.
//      삭제 표시(deleted_at)된 세션도 접촉이다 — 지웠다고 노출이 사라지지 않는다.
// 빈 ref 목록은 조회하지 않는다(넓은 조회 금지). 문항별 N+1 없음 — 채널마다 한 번, 병렬. 정답을 돌려주는 RPC 를 부르지 않는다.
// 결과 · 로그에 키 · 본문 · 답 · 원시 id 를 담지 않는다(닫힌 사유 열거만).
import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

export type PriorContactReason =
  | 'prior_material_available'
  | 'prior_article_item_attempt'
  | 'prior_exposure_record'
  | 'prior_r0_attempt'
  | 'prior_r0_session'

export type PriorContactUnknownCause = 'invalid_input' | 'query_error' | 'truncated' | 'malformed_response' | 'no_positive_evidence'

export type PriorContactResult =
  | { status: 'signed_out' }
  | { status: 'unavailable' }
  | { status: 'not_cleared'; reasons: PriorContactReason[]; coverage: 'complete' | 'partial' }
  | { status: 'unknown'; causes: PriorContactUnknownCause[] }

/** 신뢰 서버 목록에서만 온다 — 호출자 userId 를 받을 자리가 없다 */
export interface PriorContactInput {
  articleId: string
  linkedItemIds: readonly string[]
  exposureRefs: readonly string[]
  r0TaskRefs: readonly string[]
  /** 서버가 정한 현재 시도(T-0367 mutation id · 시도 세션 id). 첫 제출 전이면 없음 */
  current?: { clientMutationId: string; clientSessionId: string }
}

export interface PriorContactDeps {
  /** 검증된 auth.getUser — 없음 null, 실패는 예외 */
  verifiedUserId: () => Promise<string | null>
  /** 세션 범위(RLS) 클라이언트 */
  client: SupabaseClient
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const REF_RE = /^[A-Za-z0-9._:-]{1,120}$/
const R0_REF_RE = /^r0\.single-mc:[a-z0-9][a-z0-9-]{0,79}$/
const MAX_REFS = 50
/** 현재 시도 · 세션을 빼고 볼 때 한 번에 읽는 행 수 — 다 차면 잘림(unknown) */
const EXCLUDE_WINDOW = 5

/** positive 의 malformed = 같은 채널에 잘못된 원소도 있었다(근거는 유지 · coverage partial) */
type Channel =
  | { kind: 'positive'; reason: PriorContactReason; malformed?: true }
  | { kind: 'none' }
  | { kind: 'unknown'; cause: PriorContactUnknownCause }

function validList(v: readonly string[], re: RegExp): string[] | null {
  if (!Array.isArray(v) || v.length > MAX_REFS) return null
  const out: string[] = []
  for (const x of v) {
    if (typeof x !== 'string' || !re.test(x)) return null
    if (!out.includes(x)) out.push(x)
  }
  return out
}

export function validatePriorContactInput(i: PriorContactInput): {
  articleId: string
  items: string[]
  exposures: string[]
  r0: string[]
  current: { clientMutationId: string; clientSessionId: string } | null
} | null {
  if (!i || typeof i.articleId !== 'string' || !UUID_RE.test(i.articleId)) return null
  const items = validList(i.linkedItemIds, UUID_RE)
  const exposures = validList(i.exposureRefs, REF_RE)
  const r0 = validList(i.r0TaskRefs, R0_REF_RE)
  if (!items || !exposures || !r0) return null
  let current: { clientMutationId: string; clientSessionId: string } | null = null
  if (i.current !== undefined) {
    const c = i.current
    if (!c || typeof c.clientMutationId !== 'string' || !UUID_RE.test(c.clientMutationId)) return null
    if (typeof c.clientSessionId !== 'string' || !UUID_RE.test(c.clientSessionId)) return null
    current = { clientMutationId: c.clientMutationId, clientSessionId: c.clientSessionId }
  }
  return { articleId: i.articleId, items, exposures, r0, current }
}

type Rows = { data: unknown; error: unknown }

const isUuid = (v: unknown) => typeof v === 'string' && UUID_RE.test(v)
/** bigint 열 — PostgREST 는 숫자 또는 숫자 문자열로 돌려준다 */
const isBigintId = (v: unknown) =>
  (typeof v === 'number' && Number.isSafeInteger(v) && v > 0) || (typeof v === 'string' && /^[1-9][0-9]{0,18}$/.test(v))

function isRow(r: unknown): r is Record<string, unknown> {
  return typeof r === 'object' && r !== null && !Array.isArray(r)
}

/** 존재만 본다 — 오류 · 배열 아님 · 고른 id 가 유효하지 않은 행([null] · [{}] 등)은 unknown, 유효한 행이 있으면 근거 */
function existence(res: Rows, reason: PriorContactReason, validId: (v: unknown) => boolean): Channel {
  if (res.error) return { kind: 'unknown', cause: 'query_error' }
  if (!Array.isArray(res.data)) return { kind: 'unknown', cause: 'malformed_response' }
  const valid = res.data.filter((r) => isRow(r) && validId(r.id)).length
  const malformed = valid < res.data.length
  if (valid > 0) return malformed ? { kind: 'positive', reason, malformed: true } : { kind: 'positive', reason }
  return malformed ? { kind: 'unknown', cause: 'malformed_response' } : { kind: 'none' }
}

/**
 * 현재 행을 뺀 존재 — 남은 행이 하나라도 있으면 근거, 창이 현재 행으로만 가득 찼으면 잘림.
 * 고른 값은 유효한 uuid 이거나(allowNull 이면) 명시적 NULL(옛 행)만 받는다 — undefined · 객체는 malformed(unknown)
 */
function existenceExcluding(res: Rows, field: string, current: string | null, reason: PriorContactReason, allowNull: boolean): Channel {
  if (res.error) return { kind: 'unknown', cause: 'query_error' }
  if (!Array.isArray(res.data)) return { kind: 'unknown', cause: 'malformed_response' }
  // 한 행씩 검증 — 유효한 행의 근거는 잘못된 행이 섞여도 버리지 않는다
  const valid: Array<Record<string, unknown>> = []
  let malformed = false
  for (const r of res.data as unknown[]) {
    if (isRow(r) && field in r && (isUuid(r[field]) || (allowNull && r[field] === null))) valid.push(r)
    else malformed = true
  }
  const c = excludeValid(valid, field, current, reason, res.data.length)
  if (c.kind === 'positive') return malformed ? { ...c, malformed: true } : c
  return malformed ? { kind: 'unknown', cause: 'malformed_response' } : c
}

function excludeValid(rows: Array<Record<string, unknown>>, field: string, current: string | null, reason: PriorContactReason, returned: number): Channel {
  // NULL(옛 행) 또는 현재와 다른 값은 접촉이다
  if (rows.some((r) => current === null || r[field] !== current)) return { kind: 'positive', reason }
  if (returned >= EXCLUDE_WINDOW) return { kind: 'unknown', cause: 'truncated' }
  return { kind: 'none' }
}

async function settle(p: PromiseLike<Rows>): Promise<Rows> {
  try {
    return await p
  } catch {
    return { data: null, error: 'thrown' }
  }
}

export async function resolvePriorArticleContact(input: PriorContactInput, deps: PriorContactDeps): Promise<PriorContactResult> {
  const v = validatePriorContactInput(input)
  if (!v) return { status: 'unknown', causes: ['invalid_input'] }

  let userId: string | null
  try {
    userId = await deps.verifiedUserId()
  } catch {
    return { status: 'unavailable' }
  }
  if (!userId) return { status: 'signed_out' }

  const db = deps.client
  const tasks: Array<Promise<Channel>> = [
    settle(db.from('texts').select('id').eq('user_id', userId).eq('source_url', `article:${v.articleId}`).limit(1)).then((r) =>
      existence(r, 'prior_material_available', isUuid),
    ),
    settle(db.from('csat_item_attempts').select('id').eq('user_id', userId).eq('text_id', v.articleId).limit(1)).then((r) =>
      existence(r, 'prior_article_item_attempt', isUuid),
    ),
  ]
  if (v.items.length > 0) {
    tasks.push(
      settle(db.from('csat_item_attempts').select('id').eq('user_id', userId).in('dcp_item_id', v.items).limit(1)).then((r) =>
        existence(r, 'prior_article_item_attempt', isUuid),
      ),
    )
  }
  if (v.exposures.length > 0) {
    tasks.push(
      settle(db.from('learning_exposures').select('id').eq('user_id', userId).in('item_ref', v.exposures).limit(1)).then((r) =>
        existence(r, 'prior_exposure_record', isBigintId),
      ),
    )
  }
  if (v.r0.length > 0) {
    tasks.push(
      settle(
        db.from('learning_task_attempts').select('client_mutation_id').eq('user_id', userId).in('item_ref', v.r0).limit(EXCLUDE_WINDOW),
      ).then((r) => existenceExcluding(r, 'client_mutation_id', v.current?.clientMutationId ?? null, 'prior_r0_attempt', true)),
      // deleted_at 으로 거르지 않는다 — 삭제 표시 세션도 접촉
      settle(
        db.from('learning_sessions').select('client_session_id').eq('user_id', userId).in('item_ref', v.r0).limit(EXCLUDE_WINDOW),
      ).then((r) => existenceExcluding(r, 'client_session_id', v.current?.clientSessionId ?? null, 'prior_r0_session', false)),
    )
  }

  const channels = await Promise.all(tasks)
  const reasons: PriorContactReason[] = []
  const causes: PriorContactUnknownCause[] = []
  for (const c of channels) {
    if (c.kind === 'positive' && !reasons.includes(c.reason)) reasons.push(c.reason)
    if (c.kind === 'positive' && c.malformed && !causes.includes('malformed_response')) causes.push('malformed_response')
    if (c.kind === 'unknown' && !causes.includes(c.cause)) causes.push(c.cause)
  }
  if (reasons.length > 0) return { status: 'not_cleared', reasons, coverage: causes.length > 0 ? 'partial' : 'complete' }
  return { status: 'unknown', causes: causes.length > 0 ? causes : ['no_positive_evidence'] }
}
