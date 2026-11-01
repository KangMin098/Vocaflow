// apps/web/src/lib/learner/r0-single-mc-runtime.ts
//
// R0 단일 객관식 — 개발 전용 요청 범위 조립(T-0375, R0-OWNED-MC-DELIVERY-20261101 v1 A + C1).
//   기존 부품만 잇는다: 목록(lookupR0McManifest · r0McPublicDescriptor) · 서버(submitR0SingleMc · readR0SingleMcStatus) ·
//   저장소(createR0McStore → g2Writer atomic) · 봉투(ownRowCapture · toR0McEnvelope) · 사전 접촉(resolvePriorArticleContact).
//   새 표 · 토큰 · 마이그레이션 · 평가 엔진 없음.
//
// 관문 순서(어느 단계든 막히면 그 뒤 의존성을 부르지 않는다):
//   ① R0_SINGLE_MC_DEV === '1' 이고 NODE_ENV !== 'production' — 아니면 off(인증 · 저장소 호출 0)
//   ② 스칼라 매개변수: 목록에 있는 material · 소문자 uuid attempt(없으면 준비 상태 — 여기서 uuid 를 만들지 않는다)
//   ③ 새로 읽은 쿠키 결속 getUser — 주인은 이것뿐. 액션의 expectedOwnerId 는 **비교만** 한다(조회 · 저장 주인으로 쓰지 않음)
//   ④ 같은 시도의 자기 상태 먼저(세션 · RLS 클라이언트, user_id 명시 필터) → stored 면 목록 개정 · 자격 개정 · 저장 해시를 정확히 대조
//   ⑤ 자격 qualified + 이 사람 자격 eligible 일 때만 ready. 현재 목록은 HOLD · 자격 정책은 eligible 을 내지 않는다
//   ⑥ 쓰기용 서비스 클라이언트는 submit 이 ⑤를 통과한 뒤 loadStore 에서만 만든다 — 현재 목록 · 정책으로는 0 회
//
// 직렬화(C1): stored = 최소 검증 봉투 + 주인 · 시도 · 키 없는 결속/해시뿐(지문 · 선택지 · 서술 없음). ready 만 서술을 싣는다.
//   정답 키 · 저장 행 원문 · mutation id · 인증 원자료는 어떤 결과에도 없다.
import 'server-only'

import { createClient as createServiceClient, type SupabaseClient } from '@supabase/supabase-js'

import { isSyntheticAccount } from '@/lib/knowledge/practice'

import { resolvePriorArticleContact } from './r0-prior-article-contact'
import { parseR0McSubmit, r0McItemRef, readR0SingleMcStatus, submitR0SingleMc, type R0McDeps, type R0McEligibility, type R0McReceipt } from './r0-single-mc-server'
import {
  R0_MC_MATERIAL_IDS,
  lookupR0McManifest,
  ownRowCapture,
  r0McPublicDescriptor,
  r0McSourceArticleRef,
  toR0McEnvelope,
  type R0McEnvelope,
  type R0McManifestEntryShape,
  type R0McPublicDescriptor,
} from './r0-single-mc-material'
import { createR0McStore, type R0McStore, type StoredAttemptRow } from './r0-single-mc-store'

// ── 공개 타입(UI 는 import type 만) ─────────────────────────────────

/** 키 없는 결속 · 해시 — 저장 영수증이 어느 자료 개정에 묶였는지 */
export interface R0McStoredBinding {
  materialId: string
  draftId: string
  sourceId: string
  excerptId: string
  promptVersion: string
  rubricRevision: string
  qualificationRevision: string
  contentHash: string
}

/** 저장된 자기 영수증의 최소 봉투 — 서버가 목록 · 저장 해시와 대조를 마친 것만 */
export interface R0McStoredEnvelope {
  status: 'stored'
  receipt: R0McReceipt
  contentHash: string
}

export type R0McLoadResult =
  | { state: 'off' }
  | { state: 'invalid' }
  | { state: 'signed_out' }
  | { state: 'unavailable'; ownerId: string | null; attemptId: string | null; materialId: string | null }
  | { state: 'hold'; ownerId: string; attemptId: string | null; materialId: string }
  | { state: 'unknown'; ownerId: string; attemptId: string | null; materialId: string }
  | { state: 'mismatched'; ownerId: string; attemptId: string; materialId: string }
  | { state: 'ready'; ownerId: string; attemptId: string | null; materialId: string; descriptor: R0McPublicDescriptor }
  | { state: 'stored'; ownerId: string; attemptId: string; materialId: string; envelope: R0McStoredEnvelope; binding: R0McStoredBinding }

/** 액션이 받는 기존 상태 · 제출 DTO(T-0367 그대로) */
export interface R0McStatusDto {
  attemptSessionId: string
}
export interface R0McSubmitDto {
  attemptSessionId: string
  materialId: string
  revisions: { draft: string; source: string; excerpt: string; prompt: string; rubric: string }
  choice: number
}

/** 액션 결과 — 기존 봉투 그대로(stored 는 최소 봉투, 나머지는 상태만) */
export type R0McActionResult = R0McEnvelope | { status: 'off' }

// ── 의존성 ───────────────────────────────────────────────────────

export interface R0McVerifiedUser {
  id: string
  email?: string | null
  app_metadata?: unknown
}

export interface R0McRuntimeDeps {
  env: Readonly<Record<string, string | undefined>>
  /** 새로 읽은 쿠키 결속 auth.getUser — 없음 null, 실패는 예외 */
  getUser: () => Promise<R0McVerifiedUser | null>
  /** 세션(RLS) 클라이언트 — 자기 행 읽기 · 사전 접촉 읽기 */
  sessionDb: () => SupabaseClient | Promise<SupabaseClient>
  /** 서비스 쓰기 클라이언트 — 모든 관문을 지난 submit 의 loadStore 에서만 */
  serviceDb: () => SupabaseClient
  lookupManifest: (materialId: string) => Promise<R0McManifestEntryShape | null>
  descriptor: (materialId: string) => R0McPublicDescriptor | null
  /** 이 사람 · 이 자료의 현재 자격 — 기본은 보수 정책(eligible 을 내지 않는다) */
  eligibility: (a: { userId: string; materialId: string; db: SupabaseClient; current: { clientMutationId: string; clientSessionId: string } | null }) => Promise<R0McEligibility>
  now: () => string
}

const UUID_LOWER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function isR0McRuntimeEnabled(env: Readonly<Record<string, string | undefined>>): boolean {
  return env['R0_SINGLE_MC_DEV'] === '1' && env['NODE_ENV'] !== 'production'
}

/** 보수 자격 — 사전 접촉 근거가 있으면 ineligible, 그 밖(근거 없음 · 오류 · 잘림)은 unknown. eligible 은 내지 않는다 */
export async function conservativeEligibility(a: {
  userId: string
  materialId: string
  db: SupabaseClient
  getUser: () => Promise<R0McVerifiedUser | null>
}): Promise<R0McEligibility> {
  const ref = r0McSourceArticleRef(a.materialId)
  if (!ref) return 'unknown'
  const r = await resolvePriorArticleContact(
    { articleId: ref.articleId, linkedItemIds: [], exposureRefs: [], r0TaskRefs: [r0McItemRef(a.materialId)] },
    { verifiedUserId: async () => (await a.getUser())?.id ?? null, client: a.db },
  )
  return r.status === 'not_cleared' ? 'ineligible' : 'unknown'
}

/** 실제 요청 범위 의존성 — 만드는 것은 함수뿐, 클라이언트는 부를 때 만든다 */
export function realR0McDeps(): R0McRuntimeDeps {
  // 순환 없이 늦게 불러온다 — 관문이 꺼져 있으면 모듈 평가 외에 아무것도 하지 않는다
  let session: Promise<SupabaseClient> | null = null
  const sessionDb = () => {
    session ??= import('@/lib/supabase/server').then((m) => m.createClient() as unknown as Promise<SupabaseClient>)
    return session
  }
  const deps: R0McRuntimeDeps = {
    env: process.env,
    getUser: async () => {
      const db = await sessionDb()
      const { data, error } = await db.auth.getUser()
      if (error) throw new Error('auth')
      return data.user ? { id: data.user.id, email: data.user.email ?? null, app_metadata: data.user.app_metadata } : null
    },
    sessionDb,
    serviceDb: () => {
      // 목적 한정 서비스 클라이언트(analytics 라우트와 같은 구성) — learning_attempt_submit 은 service_role 만 실행한다
      const url = process.env['NEXT_PUBLIC_SUPABASE_URL']
      const key = process.env['SUPABASE_SERVICE_ROLE_KEY']
      if (!url || !key) throw new Error('store config')
      return createServiceClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    },
    lookupManifest: lookupR0McManifest,
    descriptor: r0McPublicDescriptor,
    eligibility: (a) => conservativeEligibility({ ...a, getUser: deps.getUser }),
    now: () => new Date().toISOString(),
  }
  return deps
}

// ── 내부 조립 ────────────────────────────────────────────────────

type Fresh = { ok: true; user: R0McVerifiedUser } | { ok: false; status: 'signed_out' | 'unavailable' }

async function freshUser(deps: R0McRuntimeDeps): Promise<Fresh> {
  try {
    const u = await deps.getUser()
    if (!u || typeof u.id !== 'string' || !UUID_LOWER.test(u.id)) return { ok: false, status: 'signed_out' }
    return { ok: true, user: u }
  } catch {
    return { ok: false, status: 'unavailable' }
  }
}

/** 세션 클라이언트 위 읽기 전용 저장소 — submit 은 막힌다(읽기에서 RPC · 직접 쓰기 없음) */
function readOnlyStore(db: SupabaseClient): R0McStore {
  const s = createR0McStore(db)
  return {
    submit: async () => {
      throw new Error('read-only store')
    },
    readOwn: s.readOwn,
    listOwn: s.listOwn,
  }
}

/** 쓰기 저장소 — 읽기는 세션(RLS), 원자 제출만 서비스 클라이언트. 서비스 클라이언트는 이 함수가 불릴 때 만든다 */
function writeStore(session: SupabaseClient, deps: R0McRuntimeDeps): R0McStore {
  const read = createR0McStore(session)
  const write = createR0McStore(deps.serviceDb())
  return { submit: write.submit, readOwn: read.readOwn, listOwn: read.listOwn }
}

const REV_KEYS = ['draft', 'source', 'excerpt', 'prompt', 'rubric'] as const

/** stored 봉투가 지금 요청 · 신뢰 목록과 정확히 맞는가(자료 · 시도 · 개정 다섯 · 자격 개정 · 저장 해시) */
function storedMatches(env: R0McStoredEnvelope, materialId: string, attemptId: string, entry: R0McManifestEntryShape): boolean {
  const r = env.receipt
  return (
    r.materialId === materialId &&
    r.attemptSessionId === attemptId &&
    REV_KEYS.every((k) => r.revisions[k] === entry.revisions[k]) &&
    r.qualificationRevision === entry.qualification.revision &&
    env.contentHash === entry.contentHash
  )
}

function bindingOf(env: R0McStoredEnvelope): R0McStoredBinding {
  const r = env.receipt
  return {
    materialId: r.materialId,
    draftId: r.revisions.draft,
    sourceId: r.revisions.source,
    excerptId: r.revisions.excerpt,
    promptVersion: r.revisions.prompt,
    rubricRevision: r.revisions.rubric,
    qualificationRevision: r.qualificationRevision,
    contentHash: env.contentHash,
  }
}

/** 요청마다 새 캡처로 자기 상태를 읽고 봉투로 */
async function ownStatus(db: SupabaseClient, userId: string, attemptId: string): Promise<R0McEnvelope> {
  const cap = ownRowCapture(readOnlyStore(db))
  const res = await readR0SingleMcStatus({ attemptSessionId: attemptId }, { verifiedUserId: async () => userId, loadStore: () => cap.store })
  return toR0McEnvelope(res, cap.rows())
}

function scalar(v: unknown): string | null {
  return typeof v === 'string' ? v : null
}

// ── 진입점 ───────────────────────────────────────────────────────

/** 개발 화면 로드 — 쓰기 없음. 매개변수는 searchParams 원값(배열이면 invalid) */
export async function loadR0SingleMc(params: { material?: unknown; attempt?: unknown }, deps: R0McRuntimeDeps): Promise<R0McLoadResult> {
  if (!isR0McRuntimeEnabled(deps.env)) return { state: 'off' }
  const materialId = scalar(params.material)
  if (!materialId || !R0_MC_MATERIAL_IDS.includes(materialId)) return { state: 'invalid' }
  let attemptId: string | null = null
  if (params.attempt !== undefined) {
    attemptId = scalar(params.attempt)
    if (!attemptId || !UUID_LOWER.test(attemptId)) return { state: 'invalid' }
  }

  const f = await freshUser(deps)
  if (!f.ok) return f.status === 'signed_out' ? { state: 'signed_out' } : { state: 'unavailable', ownerId: null, attemptId, materialId }
  const ownerId = f.user.id

  let entry: R0McManifestEntryShape | null
  let db: SupabaseClient
  try {
    entry = await deps.lookupManifest(materialId)
    db = await deps.sessionDb()
  } catch {
    return { state: 'unavailable', ownerId, attemptId, materialId }
  }
  if (!entry) return { state: 'invalid' }

  if (attemptId) {
    const env = await ownStatus(db, ownerId, attemptId)
    if (env.status === 'stored') {
      return storedMatches(env, materialId, attemptId, entry)
        ? { state: 'stored', ownerId, attemptId, materialId, envelope: env, binding: bindingOf(env) }
        : { state: 'mismatched', ownerId, attemptId, materialId }
    }
    if (env.status === 'mismatched') return { state: 'mismatched', ownerId, attemptId, materialId }
    if (env.status === 'signed_out') return { state: 'signed_out' }
    if (env.status === 'invalid') return { state: 'invalid' }
    if (env.status !== 'empty') return { state: 'unavailable', ownerId, attemptId, materialId }
  }

  if (entry.qualification.status !== 'qualified') return { state: 'hold', ownerId, attemptId, materialId }
  let el: R0McEligibility
  try {
    el = await deps.eligibility({ userId: ownerId, materialId, db, current: null })
  } catch {
    el = 'unknown'
  }
  if (el === 'ineligible') return { state: 'hold', ownerId, attemptId, materialId }
  if (el !== 'eligible') return { state: 'unknown', ownerId, attemptId, materialId }
  const descriptor = deps.descriptor(materialId)
  if (!descriptor) return { state: 'invalid' }
  return { state: 'ready', ownerId, attemptId, materialId, descriptor }
}

/**
 * 주인 확인 — 관문 → 기대 주인 형식 → **정확한 DTO 사전 검증**(dtoOk) → 새 getUser → 비교.
 * 잘못된 DTO 는 인증을 포함한 어떤 의존성도 부르지 않는다. 새 getUser 와 기대 주인이 다르면 읽기 · 쓰기 0
 */
async function guardOwner(
  expectedOwnerId: unknown,
  dtoOk: boolean,
  deps: R0McRuntimeDeps,
): Promise<{ ok: true; user: R0McVerifiedUser } | { ok: false; result: R0McActionResult }> {
  if (!isR0McRuntimeEnabled(deps.env)) return { ok: false, result: { status: 'off' } }
  if (typeof expectedOwnerId !== 'string' || !UUID_LOWER.test(expectedOwnerId)) return { ok: false, result: { status: 'invalid' } }
  if (!dtoOk) return { ok: false, result: { status: 'invalid' } }
  const f = await freshUser(deps)
  if (!f.ok) return { ok: false, result: { status: f.status } }
  // 화면을 그린 계정과 지금 계정이 다르면 아무것도 읽거나 쓰지 않는다(계정 전환 뒤 남은 액션)
  if (f.user.id !== expectedOwnerId) return { ok: false, result: { status: 'signed_out' } }
  return { ok: true, user: f.user }
}

/** 같은 시도의 자기 상태 읽기(읽기 전용) */
function parseStatusDto(dto: unknown): R0McStatusDto | null {
  const d = dto as Record<string, unknown> | null
  if (!d || typeof d !== 'object' || Array.isArray(d) || Object.keys(d).length !== 1) return null
  return typeof d.attemptSessionId === 'string' && UUID_LOWER.test(d.attemptSessionId) ? { attemptSessionId: d.attemptSessionId } : null
}

export async function readR0McStatusAction(expectedOwnerId: unknown, dto: unknown, deps: R0McRuntimeDeps): Promise<R0McActionResult> {
  const d = parseStatusDto(dto)
  const g = await guardOwner(expectedOwnerId, d !== null, deps)
  if (!g.ok || !d) return g.ok ? { status: 'invalid' } : g.result
  let db: SupabaseClient
  try {
    db = await deps.sessionDb()
  } catch {
    return { status: 'unavailable' }
  }
  return ownStatus(db, g.user.id, d.attemptSessionId)
}

/** 첫 응답 제출 — 닫힌 네 키 요청을 그대로 T-0367 서버로. 불확실한 결과는 상태 읽기만(자동 재기록 없음) */
export async function submitR0McAction(expectedOwnerId: unknown, dto: unknown, deps: R0McRuntimeDeps): Promise<R0McActionResult> {
  // 기존 T-0367 파서로 닫힌 네 키를 인증 전에 확인한다(새 파서 없음). 시도 uuid 는 소문자만
  const parsed = parseR0McSubmit(dto)
  const g = await guardOwner(expectedOwnerId, parsed !== null && UUID_LOWER.test(parsed.attemptSessionId), deps)
  if (!g.ok) return g.result
  const user = g.user
  let db: SupabaseClient
  try {
    db = await deps.sessionDb()
  } catch {
    return { status: 'unavailable' }
  }
  let captured: () => readonly StoredAttemptRow[] = () => []
  const serverDeps: R0McDeps = {
    verifiedUserId: async () => user.id,
    lookupManifest: deps.lookupManifest,
    currentEligibility: ({ userId, materialId }) => deps.eligibility({ userId, materialId, db, current: null }),
    isSyntheticUser: async (uid) => uid === user.id && isSyntheticAccount(user),
    loadStore: () => {
      const cap = ownRowCapture(writeStore(db, deps))
      captured = cap.rows
      return cap.store
    },
    now: deps.now,
  }
  const res = await submitR0SingleMc(dto, serverDeps)
  return toR0McEnvelope(res, captured())
}
