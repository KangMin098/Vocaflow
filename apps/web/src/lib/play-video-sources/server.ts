// apps/web/src/lib/play-video-sources/server.ts
//
// **Play 영상 원천 큐레이션 — 서버 저장소.**
//
// `public.play_video_sources` 를 읽고 쓴다. 판정 규칙은 `model.ts`(순수 함수)가 정본이고,
// 여기서는 그 판정을 저장 행과 결속한다:
//   · 등록·수정 때마다 권리 지문(rightsFingerprint)을 서버가 다시 계산한다(클라이언트 값을 받지 않는다).
//   · 판정 직전에 저장된 칸으로 지문을 다시 계산해 저장값과 다르면(직접 수정 등) 판정을 거부한다.
//   · 모든 쓰기는 `updated_at` 낙관적 잠금 — 다른 작업자가 먼저 고쳤으면 0행이 되고 충돌로 알린다.
//   · DB 오류를 빈 목록으로 삼키지 않는다.
// 시계는 주입한다(deps.now) — 로직 안에서 직접 읽지 않는다.

import 'server-only'

import { createAdminClient } from '@/lib/supabase/admin'

import { rightsFingerprint } from './fingerprint'
import {
  decide,
  evaluateGates,
  normalizeCandidateInput,
  statusAfterEdit,
  type CandidateAction,
  type CandidateInput,
  type CandidateStatus,
  type GateReport,
  type KidFit,
  type NormalizedInput,
  type VideoSourceCandidate,
} from './model'
import type { PlayVideoMediaKind, PlayVideoSourceId, PlayVideoUseMode } from './registry'

const TABLE = 'play_video_sources'
const COLUMNS = 'id,source_id,external_id,title,series,url,media_kind,use_mode,duration_sec,license,license_evidence_url,attribution,rights_checks,age_band,kid_fit,v_level,words,status,note,rights_sha256,created_by,reviewed_by,approved_sha256,decision_reason,created_at,updated_at'
const LIST_LIMIT = 300
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const ACTIONS: readonly CandidateAction[] = ['screen', 'approve', 'hold', 'reject', 'reopen']

/** 같은 원천 ID 중복 등록 · 다른 작업자가 먼저 고친 행(낙관적 잠금 실패). */
export class VideoSourceConflict extends Error {
  constructor(message: string) { super(message); this.name = 'VideoSourceConflict' }
}
/** 대상 후보가 없다. */
export class VideoSourceNotFound extends Error {
  constructor(message = '영상 원천 후보를 찾지 못했습니다.') { super(message); this.name = 'VideoSourceNotFound' }
}
/** 저장된 칸으로 다시 계산한 권리 지문이 저장값과 다르다 — 판정 근거를 믿을 수 없다. */
export class VideoSourceIntegrityError extends Error {
  constructor(message = '저장된 권리 지문이 현재 내용과 다릅니다. 내용을 다시 저장해 후보로 되돌린 뒤 판정하세요.') { super(message); this.name = 'VideoSourceIntegrityError' }
}
/** DB 읽기·쓰기 실패(입력 문제가 아님). */
export class VideoSourceStoreError extends Error {
  constructor(message: string) { super(message); this.name = 'VideoSourceStoreError' }
}

type Row = Record<string, unknown>
interface DbError { code?: string; message?: string }
interface DbResult<T> { data: T; error: DbError | null }
/** supabase-js 쿼리 빌더 중 이 모듈이 쓰는 부분만(테스트에서 가짜로 바꾼다). */
export interface VideoSourceQuery extends PromiseLike<DbResult<Row[] | null>> {
  select(columns: string): VideoSourceQuery
  eq(column: string, value: string): VideoSourceQuery
  order(column: string, options: { ascending: boolean }): VideoSourceQuery
  limit(count: number): VideoSourceQuery
  maybeSingle(): PromiseLike<DbResult<Row | null>>
  single(): PromiseLike<DbResult<Row | null>>
}
export interface VideoSourceDb {
  from(table: string): {
    select(columns: string): VideoSourceQuery
    insert(row: Row): VideoSourceQuery
    update(patch: Row): VideoSourceQuery
  }
}
export interface VideoSourceDeps { now?: () => Date }

function defaultClient(): VideoSourceDb {
  return createAdminClient() as unknown as VideoSourceDb
}

function str(value: unknown): string { return typeof value === 'string' ? value : String(value ?? '') }
function strOrNull(value: unknown): string | null { return typeof value === 'string' ? value : null }
function numOrNull(value: unknown): number | null { return typeof value === 'number' && Number.isFinite(value) ? value : null }

/** 저장 행(snake_case) → 화면·API 모양(camelCase). */
export function mapVideoSourceRow(row: Row): VideoSourceCandidate {
  const checks = row.rights_checks && typeof row.rights_checks === 'object' && !Array.isArray(row.rights_checks) ? row.rights_checks as Record<string, unknown> : {}
  const rightsChecks: Record<string, boolean> = {}
  for (const [key, value] of Object.entries(checks)) if (value === true) rightsChecks[key] = true
  return {
    id: str(row.id),
    sourceId: str(row.source_id) as PlayVideoSourceId,
    externalId: str(row.external_id),
    title: str(row.title),
    series: strOrNull(row.series),
    url: str(row.url),
    mediaKind: str(row.media_kind) as PlayVideoMediaKind,
    useMode: str(row.use_mode) as PlayVideoUseMode,
    durationSec: numOrNull(row.duration_sec),
    license: str(row.license),
    licenseEvidenceUrl: str(row.license_evidence_url),
    attribution: str(row.attribution),
    rightsChecks,
    ageBand: strOrNull(row.age_band),
    kidFit: (strOrNull(row.kid_fit) ?? 'unjudged') as KidFit,
    vLevel: numOrNull(row.v_level),
    words: Array.isArray(row.words) ? row.words.filter((w): w is string => typeof w === 'string') : [],
    status: str(row.status) as CandidateStatus,
    note: strOrNull(row.note),
    rightsSha256: str(row.rights_sha256),
    createdBy: str(row.created_by),
    reviewedBy: strOrNull(row.reviewed_by),
    approvedSha256: strOrNull(row.approved_sha256),
    decisionReason: strOrNull(row.decision_reason),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  }
}

/** 정규화한 입력 → 저장 칸(snake_case). */
function contentColumns(c: NormalizedInput): Row {
  return {
    source_id: c.sourceId,
    external_id: c.externalId,
    title: c.title,
    series: c.series,
    url: c.url,
    media_kind: c.mediaKind,
    use_mode: c.useMode,
    duration_sec: c.durationSec,
    license: c.license,
    license_evidence_url: c.licenseEvidenceUrl,
    attribution: c.attribution,
    rights_checks: c.rightsChecks,
    age_band: c.ageBand,
    kid_fit: c.kidFit,
    v_level: c.vLevel,
    words: c.words,
    note: c.note,
  }
}

function assertActor(actorId: string): void {
  if (typeof actorId !== 'string' || !UUID.test(actorId)) throw new Error('작업자 계정을 확인할 수 없습니다.')
}
function assertId(id: string): void {
  if (typeof id !== 'string' || !UUID.test(id)) throw new Error('후보 ID 형식을 확인하세요.')
}
function nowIso(deps: VideoSourceDeps): string {
  return (deps.now ?? (() => new Date()))().toISOString()
}

async function loadCandidate(id: string, client: VideoSourceDb): Promise<VideoSourceCandidate> {
  const { data, error } = await client.from(TABLE).select(COLUMNS).eq('id', id).maybeSingle()
  if (error) throw new VideoSourceStoreError('영상 원천 후보를 읽지 못했습니다.')
  if (!data) throw new VideoSourceNotFound()
  return mapVideoSourceRow(data)
}

/** 낙관적 잠금 쓰기 — 읽은 뒤 다른 쓰기가 있었으면 0행이 되고 충돌로 알린다. */
async function guardedUpdate(current: VideoSourceCandidate, patch: Row, client: VideoSourceDb): Promise<VideoSourceCandidate> {
  const { data, error } = await client.from(TABLE).update(patch).eq('id', current.id).eq('updated_at', current.updatedAt).select(COLUMNS)
  if (error) {
    if (error.code === '23514') throw new Error('저장 규칙에 맞지 않는 값입니다. 관문 판정을 다시 확인하세요.')
    throw new VideoSourceStoreError('영상 원천 후보를 저장하지 못했습니다.')
  }
  if (!data || data.length === 0) throw new VideoSourceConflict('다른 작업자가 먼저 고쳤습니다. 새로 읽으세요.')
  return mapVideoSourceRow(data[0])
}

/** 저장된 칸으로 다시 계산한 권리 지문. */
function storedFingerprint(c: VideoSourceCandidate): string {
  return rightsFingerprint(c)
}

/** 최근 고친 순 후보 목록(최대 300건). DB 오류는 던진다. */
export async function listVideoSourceCandidates(client: VideoSourceDb = defaultClient()): Promise<VideoSourceCandidate[]> {
  const { data, error } = await client.from(TABLE).select(COLUMNS).order('updated_at', { ascending: false }).limit(LIST_LIMIT)
  if (error || !Array.isArray(data)) throw new VideoSourceStoreError('영상 원천 후보를 읽지 못했습니다.')
  return data.map(mapVideoSourceRow)
}

/** 후보 등록 — 상태는 항상 후보, 권리 지문은 서버가 계산한다. */
export async function createVideoSourceCandidate(input: CandidateInput, actorId: string, client: VideoSourceDb = defaultClient()): Promise<VideoSourceCandidate> {
  assertActor(actorId)
  const normalized = normalizeCandidateInput(input)
  const row: Row = {
    ...contentColumns(normalized),
    status: 'candidate',
    rights_sha256: rightsFingerprint(normalized),
    created_by: actorId,
    reviewed_by: null,
    approved_sha256: null,
    decision_reason: null,
  }
  const { data, error } = await client.from(TABLE).insert(row).select(COLUMNS).single()
  if (error) {
    if (error.code === '23505') throw new VideoSourceConflict('이미 등록된 원천 ID입니다.')
    if (error.code === '23514') throw new Error('저장 규칙에 맞지 않는 값입니다.')
    throw new VideoSourceStoreError('영상 원천 후보를 저장하지 못했습니다.')
  }
  if (!data) throw new VideoSourceStoreError('영상 원천 후보를 저장하지 못했습니다.')
  return mapVideoSourceRow(data)
}

/**
 * 내용 수정 — 원천·원천 ID 는 바꿀 수 없다. 권리 지문이 바뀌면 권리 통과·승인을 풀고 후보로 되돌린다.
 * 저장된 지문이 이미 저장 칸과 어긋나 있었다면(직접 수정 등) 지문이 같아 보여도 후보로 되돌린다.
 */
export async function updateVideoSourceCandidate(id: string, input: CandidateInput, actorId: string, client: VideoSourceDb = defaultClient(), deps: VideoSourceDeps = {}): Promise<VideoSourceCandidate> {
  assertActor(actorId)
  assertId(id)
  const current = await loadCandidate(id, client)
  const normalized = normalizeCandidateInput(input)
  if (normalized.sourceId !== current.sourceId || normalized.externalId !== current.externalId) throw new Error('원천과 원천 ID는 바꿀 수 없습니다. 새 후보로 등록하세요.')
  const nextSha = rightsFingerprint(normalized)
  const afterEdit = statusAfterEdit(current, nextSha)
  const status: CandidateStatus = storedFingerprint(current) === current.rightsSha256 ? afterEdit : 'candidate'
  const patch: Row = { ...contentColumns(normalized), rights_sha256: nextSha, status, updated_at: nowIso(deps) }
  if (status === 'candidate') { patch.reviewed_by = null; patch.approved_sha256 = null }
  return guardedUpdate(current, patch, client)
}

/**
 * 판정 — 저장 칸으로 권리 지문을 다시 계산해 저장값과 같을 때만 `decide` 에 넘긴다.
 * 어긋난 후보는 재개(reopen)만 허용한다(승인을 푸는 방향이고, 지문을 현재 내용으로 다시 맞춘다).
 */
export async function decideVideoSourceCandidate(id: string, action: CandidateAction, actorId: string, reason: string | null | undefined, client: VideoSourceDb = defaultClient(), deps: VideoSourceDeps = {}): Promise<VideoSourceCandidate> {
  assertActor(actorId)
  assertId(id)
  if (!ACTIONS.includes(action)) throw new Error('알 수 없는 판정입니다.')
  const current = await loadCandidate(id, client)
  const recomputed = storedFingerprint(current)
  const intact = recomputed === current.rightsSha256
  if (!intact && action !== 'reopen') throw new VideoSourceIntegrityError()
  const result = decide(action, { actorId, current: { ...current, rightsSha256: recomputed }, reason })
  const patch: Row = {
    status: result.status,
    reviewed_by: result.reviewedBy,
    approved_sha256: result.approvedSha256,
    decision_reason: result.decisionReason,
    updated_at: nowIso(deps),
  }
  if (!intact) patch.rights_sha256 = recomputed
  return guardedUpdate(current, patch, client)
}

/** 후보마다 두 관문의 현재 미충족 사유. */
export function candidateGates(candidates: readonly VideoSourceCandidate[]): Record<string, GateReport> {
  const gates: Record<string, GateReport> = {}
  for (const c of candidates) gates[c.id] = evaluateGates(c)
  return gates
}
