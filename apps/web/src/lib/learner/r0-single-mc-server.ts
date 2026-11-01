// apps/web/src/lib/learner/r0-single-mc-server.ts
//
// R0 출처 결속 단일 객관식 — 소유자 원자 영수증 서버 처리(T-0367). 라우트 · env · 실제 Auth · DB 쓰기 없음(주입만).
//   계약: EXECUTION_BACKLOG「R0-OWNED-ATOMIC-MC-RECEIPT-20261101 v1」.
//
// 검사 순서 — 앞에서 막히면 저장소를 만들지 않고 정답 키도 쓰지 않는다:
//   ① 검증된 인증(없음 → signed_out · 예외 → unavailable)  ② 닫힌 요청(attemptSessionId · materialId · revisions · choice 1..5)
//   ③ 서버 고정 자료 목록(정확한 개정 · qualified 만)  ④ 이 사람의 현재 자격(신뢰 서버 입력 · 'eligible' 만)
//   ⑤ 그다음에만 정오 계산 · loadStore()
//
// 첫 응답 불변식: mutation id = stableUuid(userId, attemptSessionId, 'r0.single-mc.first-response') — 선택 · 자료 · 시각을 키에 넣지 않는다.
//   같은 시도의 다른 선택 · 다른 자료 개정 → conflict(두 번째 기록 없음). 같은 요청 재전송 → 저장된 원래 영수증(재채점 없음).
//   원자 RPC 는 answered_at 도 비교하므로 동시 동일 요청은 conflict 가 날 수 있다 — 그때는 자기 행을 다시 읽어
//   의미가 같으면 그 행(원래 시각 · 원래 채점)을 돌려주고, 다르면 conflict. 재읽기 실패 · 모양 불일치 = unconfirmed(저장됐다고 말하지 않는다).
//   제출이 예외로 끝나면 결과를 모른다 — 상태 읽기만 하고 자동으로 다시 쓰지 않는다.
//
// 정직한 단계: phase · activity = 'practice'. 사전/사후 · 전이 · 독립 성취 증거로 표시하지 않는다. applicationId · sec = null.
// 정답 키는 주입된 서버 목록에만 있고 응답 · 영수증에 나가지 않는다. 이 모듈은 server-only 다(클라이언트 번들 금지).
import 'server-only'

import type { HelpLevel } from '@/lib/knowledge/practice'
import { stableUuid, type AttemptWrite } from '@/lib/knowledge/practice-writer'

import type { R0McStore, StoredAttemptRow } from './r0-single-mc-store'

// ── 로컬 DTO(T-0366 seam 병합 전 — 같은 모양으로 맞춘다) ──────────────
export type R0McChoice = 1 | 2 | 3 | 4 | 5

export interface R0McRevisions {
  draft: string
  source: string
  excerpt: string
  prompt: string
  rubric: string
}

export interface R0McSubmitRequest {
  attemptSessionId: string
  materialId: string
  revisions: R0McRevisions
  choice: R0McChoice
}

/** 표시 영수증 — 저장된 행에서만 만든다. 정답 키 · 근거 · user id · mutation id 없음 */
export interface R0McReceipt {
  attemptSessionId: string
  materialId: string
  revisions: R0McRevisions
  qualificationRevision: string
  choice: R0McChoice
  correct: boolean
  answeredAt: string
  phase: 'practice'
  help: HelpLevel
  stored: true
}

export type R0McBlockReason = 'unknown_material' | 'not_qualified' | 'revision_mismatch' | 'ineligible' | 'eligibility_unknown'

export type R0McSubmitResult =
  | { status: 'signed_out' }
  | { status: 'unavailable' }
  | { status: 'invalid' }
  | { status: 'blocked'; reason: R0McBlockReason }
  | { status: 'stored'; receipt: R0McReceipt; replayed: boolean }
  | { status: 'conflict' }
  | { status: 'unconfirmed' }

export type R0McStatusResult =
  | { status: 'signed_out' }
  | { status: 'unavailable' }
  | { status: 'invalid' }
  | { status: 'empty' }
  | { status: 'mismatched' }
  | { status: 'stored'; receipt: R0McReceipt }

export type R0McHistoryResult =
  | { status: 'signed_out' }
  | { status: 'unavailable' }
  | { status: 'ok'; receipts: R0McReceipt[]; malformed: number }

/** 서버 고정 자료 목록의 한 항목 — 주입된다(이 모듈은 실제 자료를 싣지 않는다) */
export interface R0McManifestEntry {
  materialId: string
  revisions: R0McRevisions
  qualification: { revision: string; status: 'qualified' | 'hold' | 'unsupported' }
  contentHash: string
  optionCount: 5
  key: R0McChoice
  /** 서버 프로토콜이 정한 도움 수준(화면이 해설을 먼저 보여 주면 viewed_first) */
  protocolHelp: HelpLevel
}

export type R0McEligibility = 'eligible' | 'ineligible' | 'unknown'

export interface R0McDeps {
  /** 검증된 세션 주체 — 없으면 null, 실패는 예외 */
  verifiedUserId: () => Promise<string | null>
  lookupManifest: (materialId: string) => Promise<R0McManifestEntry | null>
  /** 이 사람 · 이 자료의 현재 자격 — 신뢰 서버 입력. 기본 자료 · 기본 자격 없음 */
  currentEligibility: (a: { userId: string; materialId: string }) => Promise<R0McEligibility>
  /** 서버가 분류한 합성 계정 여부 */
  isSyntheticUser: (userId: string) => Promise<boolean>
  /** 위 검사가 모두 끝난 뒤에만 불린다 */
  loadStore: () => R0McStore
  now: () => string
}

export const R0_MC_TASK_KEY = 'r0.single-mc.v1'
export const R0_MC_SCHEMA = 'r0.single-mc.receipt/1'
const MUTATION_PURPOSE = 'r0.single-mc.first-response'
const HISTORY_LIMIT = 50

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const MATERIAL_RE = /^[a-z0-9][a-z0-9-]{0,79}$/
const REV_RE = /^[A-Za-z0-9._:-]{1,64}$/
const REV_KEYS = ['draft', 'source', 'excerpt', 'prompt', 'rubric'] as const

export function r0McItemRef(materialId: string): string {
  return `r0.single-mc:${materialId}`
}

export function r0McMutationId(userId: string, attemptSessionId: string): string {
  return stableUuid(userId, attemptSessionId, MUTATION_PURPOSE)
}

function onlyKeys(o: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(o).every((k) => keys.includes(k)) && keys.every((k) => k in o)
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function parseRevisions(v: unknown): R0McRevisions | null {
  if (!isObj(v) || !onlyKeys(v, REV_KEYS)) return null
  for (const k of REV_KEYS) if (typeof v[k] !== 'string' || !REV_RE.test(v[k] as string)) return null
  return v as unknown as R0McRevisions
}

/** 닫힌 요청 — 정확히 네 키. userId · 정오 · 키 · 단계 · 도움 · 합성 · 자격 · 시각은 받을 자리가 없다 */
export function parseR0McSubmit(raw: unknown): R0McSubmitRequest | null {
  if (!isObj(raw) || !onlyKeys(raw, ['attemptSessionId', 'materialId', 'revisions', 'choice'])) return null
  const { attemptSessionId, materialId, choice } = raw
  if (typeof attemptSessionId !== 'string' || !UUID_RE.test(attemptSessionId)) return null
  if (typeof materialId !== 'string' || !MATERIAL_RE.test(materialId)) return null
  if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < 1 || choice > 5) return null
  const revisions = parseRevisions(raw.revisions)
  if (!revisions) return null
  return { attemptSessionId, materialId, revisions, choice: choice as R0McChoice }
}

function sameRevisions(a: R0McRevisions, b: R0McRevisions): boolean {
  return REV_KEYS.every((k) => a[k] === b[k])
}

const HASH_RE = /^[A-Za-z0-9._:-]{1,128}$/

/** 저장된 행 → 영수증 + 저장 당시 자료 해시. 모양이 하나라도 어긋나면 null. 현재 목록으로 재채점하지 않는다 */
export function parseStoredRow(row: StoredAttemptRow | null): { receipt: R0McReceipt; contentHash: string } | null {
  if (!row || typeof row.content_hash !== 'string' || !HASH_RE.test(row.content_hash)) return null
  const receipt = receiptFromRow(row)
  return receipt ? { receipt, contentHash: row.content_hash } : null
}

/** 저장된 행 → 영수증(해시 검증은 parseStoredRow). 모양이 하나라도 어긋나면 null(저장됐다고 말하지 않는다) */
export function receiptFromRow(row: StoredAttemptRow | null): R0McReceipt | null {
  if (!row || !isObj(row.response)) return null
  if (typeof row.content_hash !== 'string' || !HASH_RE.test(row.content_hash)) return null
  const r = row.response
  const ctx = r.r0_mc
  if (!isObj(ctx) || ctx.schema !== R0_MC_SCHEMA) return null
  const materialId = ctx.material_id
  const revisions = parseRevisions(ctx.revisions)
  if (typeof materialId !== 'string' || !MATERIAL_RE.test(materialId) || !revisions) return null
  if (typeof ctx.qualification_revision !== 'string' || !REV_RE.test(ctx.qualification_revision)) return null
  if (row.item_ref !== r0McItemRef(materialId) || row.task_key !== R0_MC_TASK_KEY) return null
  if (row.phase !== 'practice' || r.activity !== 'practice' || row.application_id !== null) return null
  const help = row.help_level ?? r.help_level
  if (help !== 'independent' && help !== 'viewed_first') return null
  const choice = r.choice
  if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < 1 || choice > 5) return null
  if (typeof row.is_correct !== 'boolean') return null
  if (typeof row.answered_at !== 'string' || Number.isNaN(Date.parse(row.answered_at))) return null
  const sessionId = r.client_session_id
  if (typeof sessionId !== 'string' || !UUID_RE.test(sessionId)) return null
  return {
    attemptSessionId: sessionId,
    materialId,
    revisions,
    qualificationRevision: ctx.qualification_revision,
    choice: choice as R0McChoice,
    correct: row.is_correct,
    answeredAt: row.answered_at,
    phase: 'practice',
    help,
    stored: true,
  }
}

/** 의미 비교 — 시각은 비교하지 않는다(동시 동일 요청의 serverNow 차이를 같은 영수증으로 정리).
 *  저장 당시 자료 해시가 현재 신뢰 목록의 해시와 정확히 같아야 한다 — 이름표가 같아도 내용이 바뀌었으면 conflict(F01) */
function sameSemantic(stored: { receipt: R0McReceipt; contentHash: string }, req: R0McSubmitRequest, entry: R0McManifestEntry): boolean {
  const rc = stored.receipt
  return (
    stored.contentHash === entry.contentHash &&
    rc.attemptSessionId === req.attemptSessionId &&
    rc.materialId === req.materialId &&
    sameRevisions(rc.revisions, req.revisions) &&
    rc.qualificationRevision === entry.qualification.revision &&
    rc.choice === req.choice &&
    rc.help === entry.protocolHelp
  )
}

async function safe<T>(f: () => Promise<T>): Promise<{ ok: true; v: T } | { ok: false }> {
  try {
    return { ok: true, v: await f() }
  } catch {
    return { ok: false }
  }
}

/** 첫 응답 제출 */
export async function submitR0SingleMc(raw: unknown, deps: R0McDeps): Promise<R0McSubmitResult> {
  const auth = await safe(deps.verifiedUserId)
  if (!auth.ok) return { status: 'unavailable' }
  const userId = auth.v
  if (!userId) return { status: 'signed_out' }

  const req = parseR0McSubmit(raw)
  if (!req) return { status: 'invalid' }

  const m = await safe(() => deps.lookupManifest(req.materialId))
  if (!m.ok) return { status: 'unavailable' }
  const entry = m.v
  if (!entry || entry.materialId !== req.materialId || entry.optionCount !== 5) return { status: 'blocked', reason: 'unknown_material' }
  if (entry.qualification.status !== 'qualified') return { status: 'blocked', reason: 'not_qualified' }
  if (!sameRevisions(entry.revisions, req.revisions)) return { status: 'blocked', reason: 'revision_mismatch' }

  const el = await safe(() => deps.currentEligibility({ userId, materialId: req.materialId }))
  if (!el.ok || el.v === 'unknown') return { status: 'blocked', reason: 'eligibility_unknown' }
  if (el.v !== 'eligible') return { status: 'blocked', reason: 'ineligible' }

  const syn = await safe(() => deps.isSyntheticUser(userId))
  if (!syn.ok) return { status: 'unavailable' }

  let store: R0McStore
  try {
    store = deps.loadStore()
  } catch {
    return { status: 'unavailable' }
  }

  const clientMutationId = r0McMutationId(userId, req.attemptSessionId)
  const readBack = async (): Promise<{ receipt: R0McReceipt; contentHash: string } | 'missing' | 'malformed' | 'error'> => {
    const r = await safe(() => store.readOwn({ userId, clientMutationId }))
    if (!r.ok) return 'error'
    if (!r.v) return 'missing'
    return parseStoredRow(r.v) ?? 'malformed'
  }

  // 이미 같은 시도가 있으면 쓰지 않는다 — 같은 의미면 원래 영수증, 다르면 conflict
  const prior = await readBack()
  if (prior === 'error') return { status: 'unavailable' }
  if (prior === 'malformed') return { status: 'conflict' }
  if (prior !== 'missing') return sameSemantic(prior, req, entry) ? { status: 'stored', receipt: prior.receipt, replayed: true } : { status: 'conflict' }

  const w: AttemptWrite = {
    userId,
    taskKey: R0_MC_TASK_KEY,
    applicationId: null,
    itemRef: r0McItemRef(req.materialId),
    contentHash: entry.contentHash,
    activity: 'practice',
    phase: 'practice',
    helpLevel: entry.protocolHelp,
    synthetic: syn.v,
    clientMutationId,
    clientSessionId: req.attemptSessionId,
    answeredAt: deps.now(),
    sec: null,
    isCorrect: req.choice === entry.key,
    answer: { choice: req.choice },
    extra: {
      r0_mc: {
        schema: R0_MC_SCHEMA,
        material_id: req.materialId,
        revisions: { ...req.revisions },
        qualification_revision: entry.qualification.revision,
      },
    },
  }

  let dispatched: 'inserted' | 'duplicate' | 'conflict' | 'unknown'
  try {
    dispatched = await store.submit(w)
  } catch {
    dispatched = 'unknown'
  }

  // 어떤 결과든 자기 행을 다시 읽어 확인한다 — conflict 에 attempt 가 있어도 재읽기 없이 성공으로 보지 않는다
  const after = await readBack()
  if (after === 'error' || after === 'missing' || after === 'malformed') {
    // 결과 모름 — 자동 재시도 없음. 쓰기를 보냈는데 conflict 였고 행도 못 읽었으면 그래도 unconfirmed
    return { status: 'unconfirmed' }
  }
  if (!sameSemantic(after, req, entry)) return { status: 'conflict' }
  return { status: 'stored', receipt: after.receipt, replayed: dispatched !== 'inserted' }
}

/** 한 시도의 상태 — 읽기만(세션 · 변경 · 노출 · 시도 0) */
export async function readR0SingleMcStatus(raw: unknown, deps: Pick<R0McDeps, 'verifiedUserId' | 'loadStore'>): Promise<R0McStatusResult> {
  const auth = await safe(deps.verifiedUserId)
  if (!auth.ok) return { status: 'unavailable' }
  if (!auth.v) return { status: 'signed_out' }
  const userId = auth.v
  if (!isObj(raw) || !onlyKeys(raw, ['attemptSessionId']) || typeof raw.attemptSessionId !== 'string' || !UUID_RE.test(raw.attemptSessionId)) {
    return { status: 'invalid' }
  }
  const attemptSessionId = raw.attemptSessionId
  let store: R0McStore
  try {
    store = deps.loadStore()
  } catch {
    return { status: 'unavailable' }
  }
  const r = await safe(() => store.readOwn({ userId, clientMutationId: r0McMutationId(userId, attemptSessionId) }))
  if (!r.ok) return { status: 'unavailable' }
  if (!r.v) return { status: 'empty' }
  const receipt = receiptFromRow(r.v)
  if (!receipt || receipt.attemptSessionId !== attemptSessionId) return { status: 'mismatched' }
  return { status: 'stored', receipt }
}

/** 자기 이력 — 이 과제 이름공간만. 합계 · 수준 · 숙달 없음. 옛 영수증은 저장된 개정 그대로 */
export async function listR0SingleMcHistory(deps: Pick<R0McDeps, 'verifiedUserId' | 'loadStore'>): Promise<R0McHistoryResult> {
  const auth = await safe(deps.verifiedUserId)
  if (!auth.ok) return { status: 'unavailable' }
  if (!auth.v) return { status: 'signed_out' }
  const userId = auth.v
  let store: R0McStore
  try {
    store = deps.loadStore()
  } catch {
    return { status: 'unavailable' }
  }
  const rows = await safe(() => store.listOwn({ userId, taskKey: R0_MC_TASK_KEY, limit: HISTORY_LIMIT }))
  if (!rows.ok) return { status: 'unavailable' }
  const receipts: R0McReceipt[] = []
  let malformed = 0
  for (const row of rows.v) {
    const rc = receiptFromRow(row)
    if (rc) receipts.push(rc)
    else malformed += 1
  }
  return { status: 'ok', receipts, malformed }
}
