// apps/web/src/lib/play-video-sources/lesson-server.ts
//
// **Play 열린 영상 수업 — 서버 저장소(개정 · 독립 검수 · 발행 · 철회 · 학습자 로더).**
//
// `public.play_open_video_lessons` 를 읽고 쓴다. 형식 규칙은 `lesson.ts`(순수 함수)가 정본이고,
// 여기서는 그 규칙을 저장 행 · 승인된 영상 후보(`play_video_sources`) · 사전 · 저장소 파일과 결속한다:
//   · 수업 지문(lesson_sha256)은 서버가 정규화한 초안 + 후보 ID + 후보 권리 지문으로 계산한다.
//   · 검수·발행 직전에 저장된 칸으로 지문을 다시 계산해 저장값과 다르면(직접 수정 등) 거부한다.
//   · 발행 때 후보 승인 현재성 · 권리 지문 결속 · 낱말 관문 · 파일 존재를 다시 확인한다.
//   · 모든 상태 변경은 `updated_at` 낙관적 잠금 — 다른 작업자가 먼저 고쳤으면 충돌로 알린다.
//   · DB 오류를 빈 목록·통과로 삼키지 않는다. 학습자 로더는 나쁜 행 하나만 조용히 뺀다.
// 시계는 주입한다(deps.now) — 로직 안에서 직접 읽지 않는다.

import 'server-only'
import { createHash } from 'node:crypto'

import { createAdminClient } from '@/lib/supabase/admin'

import { rightsFingerprint } from './fingerprint'
import { validateLessonDraft, lessonWords, type LessonCue, type LessonDraft, type LessonMedia, type LessonStatus, type PublishedOpenVideoLesson } from './lesson'
import { approvalIsCurrent, type VideoSourceCandidate } from './model'
import { PLAY_VIDEO_SOURCES } from './registry'
import { mapVideoSourceRow } from './server'

const TABLE = 'play_open_video_lessons'
const SOURCES = 'play_video_sources'
const BUCKET = 'video'
/** 발행 한 트랜잭션 — supabase/migrations/20261213120000_play_open_video_lesson_publish.sql (service_role 전용) */
const PUBLISH_FN = 'play_open_video_lesson_publish'
const COLUMNS = 'id,slug,revision,candidate_id,candidate_rights_sha256,title_ko,media,cues,credits,lesson_sha256,status,created_by,reviewed_by,reviewed_at,review_note,review_evidence,reviewed_lesson_sha256,published_by,published_at,withdrawn_by,withdrawn_at,withdraw_reason,created_at,updated_at'
const SOURCE_COLUMNS = 'id,source_id,external_id,title,series,url,media_kind,use_mode,duration_sec,license,license_evidence_url,attribution,rights_checks,age_band,kid_fit,v_level,words,status,note,rights_sha256,created_by,reviewed_by,approved_sha256,decision_reason,created_at,updated_at'
const LIST_LIMIT = 200
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const LESSON_USE_MODES = ['as_is', 'overlay'] as const
export const AUTO_WITHDRAW_REASON = '새 개정으로 교체되었습니다(자동).'

/** slug 에 다른 후보의 개정이 있다 · 다른 작업자가 먼저 고쳤다(낙관적 잠금 실패) · 개정 번호 경합. */
export class LessonConflict extends Error {
  constructor(message: string) { super(message); this.name = 'LessonConflict' }
}
/** 대상 수업 또는 후보가 없다. */
export class LessonNotFound extends Error {
  constructor(message = '열린 영상 수업을 찾지 못했습니다.') { super(message); this.name = 'LessonNotFound' }
}
/** 저장된 칸으로 다시 계산한 지문이 저장값과 다르다 — 검수·발행 근거를 믿을 수 없다. */
export class LessonIntegrityError extends Error {
  constructor(message = '저장된 수업 지문이 현재 내용과 다릅니다. 새 개정으로 다시 등록하세요.') { super(message); this.name = 'LessonIntegrityError' }
}
/** 이 계정은 이 일을 할 수 없다(자기 검수). */
export class LessonForbidden extends Error {
  constructor(message: string) { super(message); this.name = 'LessonForbidden' }
}
/** DB·저장소 읽기·쓰기 실패(입력 문제가 아님). */
export class LessonStoreError extends Error {
  constructor(message: string) { super(message); this.name = 'LessonStoreError' }
}

type Row = Record<string, unknown>
interface DbError { code?: string; message?: string }
interface DbResult<T> { data: T; error: DbError | null }
/** supabase-js 쿼리 빌더 중 이 모듈이 쓰는 부분만(테스트에서 가짜로 바꾼다). */
export interface LessonQuery extends PromiseLike<DbResult<Row[] | null>> {
  select(columns: string): LessonQuery
  eq(column: string, value: string): LessonQuery
  in(column: string, values: readonly string[]): LessonQuery
  order(column: string, options: { ascending: boolean }): LessonQuery
  limit(count: number): LessonQuery
  maybeSingle(): PromiseLike<DbResult<Row | null>>
  single(): PromiseLike<DbResult<Row | null>>
}
export interface LessonStorageFile { name: string; metadata?: Record<string, unknown> | null }
export interface LessonDb {
  from(table: string): {
    select(columns: string): LessonQuery
    insert(row: Row): LessonQuery
    update(patch: Row): LessonQuery
  }
  rpc(fn: string, args: Row): PromiseLike<DbResult<Row | Row[] | null>>
  storage: {
    from(bucket: string): {
      list(path: string, options: { search: string; limit?: number }): PromiseLike<{ data: LessonStorageFile[] | null; error: unknown }>
      getPublicUrl(path: string): { data: { publicUrl: string } }
    }
  }
}
export interface LessonDeps { now?: () => Date }

export type LessonDecision = 'approve' | 'reject'
export interface LessonReviewEvidence {
  kind: 'ai_review' | 'human_review'
  /** AI 검수일 때 실제 모델 이름 */
  model?: string
  /** 확인한 항목(짧은 문장 3개 이상) */
  checks: string[]
  /** 실제로 본 프레임 수(선택) */
  framesChecked?: number
}

/** 관리자 화면·API 가 주고받는 수업 개정 한 건. */
export interface OpenVideoLessonRecord {
  id: string
  slug: string
  revision: number
  candidateId: string
  candidateRightsSha256: string
  titleKo: string
  media: LessonMedia
  cues: LessonCue[]
  credits: string
  lessonSha256: string
  status: LessonStatus
  createdBy: string
  reviewedBy: string | null
  reviewedAt: string | null
  reviewNote: string | null
  reviewEvidence: LessonReviewEvidence | null
  reviewedLessonSha256: string | null
  publishedBy: string | null
  publishedAt: string | null
  withdrawnBy: string | null
  withdrawnAt: string | null
  withdrawReason: string | null
  createdAt: string
  updatedAt: string
}

function defaultClient(): LessonDb {
  return createAdminClient() as unknown as LessonDb
}

function str(value: unknown): string { return typeof value === 'string' ? value : String(value ?? '') }
function strOrNull(value: unknown): string | null { return typeof value === 'string' ? value : null }

function evidenceOf(value: unknown): LessonReviewEvidence | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const v = value as Record<string, unknown>
  if (v.kind !== 'ai_review' && v.kind !== 'human_review') return null
  return {
    kind: v.kind,
    ...(typeof v.model === 'string' ? { model: v.model } : {}),
    checks: Array.isArray(v.checks) ? v.checks.filter((c): c is string => typeof c === 'string') : [],
    ...(typeof v.framesChecked === 'number' ? { framesChecked: v.framesChecked } : {}),
  }
}

/** 저장 행(snake_case) → 화면·API 모양(camelCase). jsonb 는 그대로 옮긴다(검증은 쓰는 쪽이 한다). */
export function mapLessonRow(row: Row): OpenVideoLessonRecord {
  return {
    id: str(row.id),
    slug: str(row.slug),
    revision: typeof row.revision === 'number' ? row.revision : Number(row.revision),
    candidateId: str(row.candidate_id),
    candidateRightsSha256: str(row.candidate_rights_sha256),
    titleKo: str(row.title_ko),
    media: row.media as LessonMedia,
    cues: Array.isArray(row.cues) ? row.cues as LessonCue[] : [],
    credits: str(row.credits),
    lessonSha256: str(row.lesson_sha256),
    status: str(row.status) as LessonStatus,
    createdBy: str(row.created_by),
    reviewedBy: strOrNull(row.reviewed_by),
    reviewedAt: strOrNull(row.reviewed_at),
    reviewNote: strOrNull(row.review_note),
    reviewEvidence: evidenceOf(row.review_evidence),
    reviewedLessonSha256: strOrNull(row.reviewed_lesson_sha256),
    publishedBy: strOrNull(row.published_by),
    publishedAt: strOrNull(row.published_at),
    withdrawnBy: strOrNull(row.withdrawn_by),
    withdrawnAt: strOrNull(row.withdrawn_at),
    withdrawReason: strOrNull(row.withdraw_reason),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  }
}

/**
 * 수업 지문 — 정규화한 초안의 모든 칸 + 후보 ID + 후보 권리 지문.
 * 키 이름이 아니라 **고정된 자리 순서**로 직렬화한다(jsonb 키 순서에 기대지 않는다).
 */
export function lessonFingerprint(draft: LessonDraft, candidateId: string, candidateRightsSha: string): string {
  const d = validateLessonDraft(draft)
  const m = d.media
  const canonical = JSON.stringify([
    'play-open-video-lesson/v1',
    candidateId,
    candidateRightsSha,
    d.slug,
    d.titleKo,
    [m.bucket, m.path, m.sha256, m.bytes, m.mime, m.durationSec, m.width, m.height, m.poster.path, m.poster.sha256, m.original.url, m.original.sha256, m.original.bytes],
    d.cues.map(c => [c.id, c.atSec, c.endSec, c.caption, c.words, c.stop ? [c.stop.prompt, c.stop.choices, c.stop.answer] : null]),
    d.credits,
  ])
  return createHash('sha256').update(canonical).digest('hex')
}

/** 저장 행의 칸으로 초안을 다시 만든다. 형식이 깨졌으면 던진다. */
function storedDraft(row: OpenVideoLessonRecord): LessonDraft {
  return validateLessonDraft({ slug: row.slug, titleKo: row.titleKo, media: row.media, cues: row.cues, credits: row.credits })
}

/** 저장된 칸으로 다시 계산한 지문이 저장값과 같은가. 형식이 깨진 행도 거짓. */
function storedIntact(row: OpenVideoLessonRecord): boolean {
  try { return lessonFingerprint(storedDraft(row), row.candidateId, row.candidateRightsSha256) === row.lessonSha256 } catch { return false }
}

/**
 * 낱말 관문 — 모든 낱말이 V0 핵심 사전(dictionary_kid_core.kid_v_level = 0)에 있고
 * shared_dictionary.kid_safe = true 여야 한다. 읽기 실패는 통과가 아니다(던진다).
 */
export async function assertLessonWords(words: readonly string[], client: LessonDb = defaultClient()): Promise<void> {
  const list = [...new Set(words)]
  if (list.length === 0) throw new Error('학습 낱말이 없습니다.')
  const [core, safe] = await Promise.all([
    client.from('dictionary_kid_core').select('word,kid_v_level').in('word', list),
    client.from('shared_dictionary').select('word,kid_safe').in('word', list),
  ])
  if (core.error || safe.error || !Array.isArray(core.data) || !Array.isArray(safe.data)) throw new LessonStoreError('낱말 관문(V0 핵심 사전·kid_safe)을 읽지 못했습니다.')
  const v0 = new Set(core.data.filter(r => r.kid_v_level === 0).map(r => r.word))
  const kidSafe = new Set(safe.data.filter(r => r.kid_safe === true).map(r => r.word))
  const notV0 = list.filter(w => !v0.has(w))
  const notSafe = list.filter(w => !kidSafe.has(w))
  if (notV0.length || notSafe.length) {
    const parts: string[] = []
    if (notV0.length) parts.push(`V0 핵심 사전에 없음: ${notV0.join(', ')}`)
    if (notSafe.length) parts.push(`kid_safe 아님: ${notSafe.join(', ')}`)
    throw new Error(`낱말 관문을 통과하지 못했습니다 — ${parts.join(' / ')}`)
  }
}

function assertActor(actorId: string): void {
  if (typeof actorId !== 'string' || !UUID.test(actorId)) throw new Error('작업자 계정을 확인할 수 없습니다.')
}
function assertId(id: string, label = '수업 ID'): void {
  if (typeof id !== 'string' || !UUID.test(id)) throw new Error(`${label} 형식을 확인하세요.`)
}
function nowIso(deps: LessonDeps): string {
  return (deps.now ?? (() => new Date()))().toISOString()
}
function boundedText(value: unknown, label: string, min: number, max: number): string {
  if (typeof value !== 'string') throw new Error(`${label}을(를) 적습니다.`)
  const v = value.trim()
  if (v.length < min || v.length > max) throw new Error(`${label}은(는) ${min}~${max}자로 적습니다.`)
  return v
}

async function loadLesson(id: string, client: LessonDb): Promise<OpenVideoLessonRecord> {
  const { data, error } = await client.from(TABLE).select(COLUMNS).eq('id', id).maybeSingle()
  if (error) throw new LessonStoreError('열린 영상 수업을 읽지 못했습니다.')
  if (!data) throw new LessonNotFound()
  return mapLessonRow(data)
}

async function loadCandidate(id: string, client: LessonDb): Promise<VideoSourceCandidate> {
  const { data, error } = await client.from(SOURCES).select(SOURCE_COLUMNS).eq('id', id).maybeSingle()
  if (error) throw new LessonStoreError('영상 원천 후보를 읽지 못했습니다.')
  if (!data) throw new LessonNotFound('영상 원천 후보를 찾지 못했습니다.')
  return mapVideoSourceRow(data)
}

/** 후보가 지금 수업에 쓸 수 있는 상태인가 — 미충족 사유(빈 배열만 통과). */
function candidateIssues(c: VideoSourceCandidate): string[] {
  const issues: string[] = []
  if (c.status !== 'approved') issues.push('승인 상태가 아님')
  else if (!approvalIsCurrent(c)) issues.push('승인 뒤 권리 내용이 바뀜')
  else if (rightsFingerprint(c) !== c.rightsSha256) issues.push('저장된 권리 지문이 현재 내용과 다름')
  if (!(LESSON_USE_MODES as readonly string[]).includes(c.useMode)) issues.push('원본 그대로·학습판 덧입히기로만 쓸 수 있음')
  if (c.mediaKind !== 'video') issues.push('영상 자료가 아님')
  return issues
}

/** 낙관적 잠금 쓰기 — 읽은 뒤 다른 쓰기가 있었으면 0행이 되고 충돌로 알린다. */
async function guardedUpdate(current: OpenVideoLessonRecord, patch: Row, client: LessonDb): Promise<OpenVideoLessonRecord> {
  const { data, error } = await client.from(TABLE).update(patch).eq('id', current.id).eq('updated_at', current.updatedAt).select(COLUMNS)
  if (error) {
    if (error.code === '23514') throw new Error('저장 규칙에 맞지 않는 값입니다. 검수·발행 기록을 다시 확인하세요.')
    if (error.code === '23505') throw new LessonConflict('같은 수업 ID에 제공 중인 개정이 이미 있습니다. 새로 읽으세요.')
    throw new LessonStoreError('열린 영상 수업을 저장하지 못했습니다.')
  }
  if (!data || data.length === 0) throw new LessonConflict('다른 작업자가 먼저 고쳤습니다. 새로 읽으세요.')
  return mapLessonRow(data[0])
}

/** 최근 고친 순 수업 개정(최대 200건, 관리자용). DB 오류는 던진다. */
export async function listLessons(client: LessonDb = defaultClient()): Promise<OpenVideoLessonRecord[]> {
  const { data, error } = await client.from(TABLE).select(COLUMNS).order('updated_at', { ascending: false }).limit(LIST_LIMIT)
  if (error || !Array.isArray(data)) throw new LessonStoreError('열린 영상 수업 목록을 읽지 못했습니다.')
  return data.map(mapLessonRow)
}

/**
 * 새 개정 등록 — 승인된 현재 후보(영상 · 원본 그대로/덧입히기)에만 얹는다.
 * 크레디트는 후보 출처 표기와 글자 그대로 같아야 하고, 모든 낱말이 V0·kid_safe 여야 한다.
 * 같은 slug 의 개정은 한 후보에만 묶인다. 상태는 항상 검수 대기.
 */
export async function createLessonRevision(draftInput: unknown, candidateId: string, actorId: string, client: LessonDb = defaultClient(), deps: LessonDeps = {}): Promise<OpenVideoLessonRecord> {
  assertActor(actorId)
  const draft = validateLessonDraft(draftInput)
  assertId(candidateId, '후보 ID')
  candidateId = candidateId.toLowerCase()
  const candidate = await loadCandidate(candidateId, client)
  const issues = candidateIssues(candidate)
  if (issues.length) throw new Error(`이 후보에는 수업을 얹을 수 없습니다: ${issues.join(' / ')}`)
  if (draft.credits !== candidate.attribution) throw new Error('크레디트가 승인된 후보의 출처 표기와 글자 그대로 같아야 합니다.')
  await assertLessonWords(lessonWords(draft.cues), client)

  const existing = await client.from(TABLE).select('id,revision,candidate_id').eq('slug', draft.slug)
  if (existing.error || !Array.isArray(existing.data)) throw new LessonStoreError('같은 수업 ID의 개정을 읽지 못했습니다.')
  if (existing.data.some(r => r.candidate_id !== candidateId)) throw new LessonConflict('이 수업 ID는 다른 영상 후보에 묶여 있습니다. 새 수업 ID를 쓰세요.')
  const revision = existing.data.reduce((max, r) => Math.max(max, Number(r.revision) || 0), 0) + 1

  const now = nowIso(deps)
  const row: Row = {
    slug: draft.slug,
    revision,
    candidate_id: candidateId,
    candidate_rights_sha256: candidate.rightsSha256,
    title_ko: draft.titleKo,
    media: draft.media,
    cues: draft.cues,
    credits: draft.credits,
    lesson_sha256: lessonFingerprint(draft, candidateId, candidate.rightsSha256),
    status: 'in_review',
    created_by: actorId,
    created_at: now,
    updated_at: now,
  }
  const { data, error } = await client.from(TABLE).insert(row).select(COLUMNS).single()
  if (error) {
    if (error.code === '23505') throw new LessonConflict('같은 개정 번호가 방금 등록됐습니다. 새로 읽고 다시 등록하세요.')
    if (error.code === '23514') throw new Error('저장 규칙에 맞지 않는 값입니다.')
    throw new LessonStoreError('열린 영상 수업을 저장하지 못했습니다.')
  }
  if (!data) throw new LessonStoreError('열린 영상 수업을 저장하지 못했습니다.')
  return mapLessonRow(data)
}

/** 검수 근거 정규화 — 종류 · (AI 면) 모델 · 확인 항목 3개 이상 · 본 프레임 수(선택). */
export function normalizeReviewEvidence(input: unknown): LessonReviewEvidence {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('검수 근거가 필요합니다.')
  const e = input as Record<string, unknown>
  if (e.kind !== 'ai_review' && e.kind !== 'human_review') throw new Error('검수 종류는 ai_review·human_review 중 하나입니다.')
  let model: string | undefined
  if (e.model !== undefined && e.model !== null && e.model !== '') model = boundedText(e.model, '검수 모델', 2, 80)
  if (e.kind === 'ai_review' && !model) throw new Error('AI 검수는 실제 모델 이름을 적습니다.')
  if (!Array.isArray(e.checks)) throw new Error('확인 항목은 목록으로 보냅니다.')
  const checks = e.checks.map(c => (typeof c === 'string' ? c.trim() : '')).filter(Boolean)
  if (checks.length < 3 || checks.length > 30) throw new Error('확인 항목은 3~30개입니다.')
  if (checks.some(c => c.length < 2 || c.length > 200)) throw new Error('확인 항목은 하나에 2~200자입니다.')
  let framesChecked: number | undefined
  if (e.framesChecked !== undefined && e.framesChecked !== null) {
    if (typeof e.framesChecked !== 'number' || !Number.isInteger(e.framesChecked) || e.framesChecked < 0 || e.framesChecked > 100000) throw new Error('본 프레임 수는 0~100000 정수입니다.')
    framesChecked = e.framesChecked
  }
  return { kind: e.kind, ...(model ? { model } : {}), checks, ...(framesChecked !== undefined ? { framesChecked } : {}) }
}

/**
 * 독립 검수 — 검수 대기에서만, 제작자와 다른 계정이. 저장된 칸으로 지문을 다시 계산해
 * 저장값과 같을 때만 그 지문에 검수를 묶는다(reviewed_lesson_sha256).
 */
export async function reviewLesson(id: string, decision: LessonDecision, actorId: string, note: string, evidence: unknown, client: LessonDb = defaultClient(), deps: LessonDeps = {}): Promise<OpenVideoLessonRecord> {
  assertActor(actorId)
  assertId(id)
  if (decision !== 'approve' && decision !== 'reject') throw new Error('검수 판정은 통과·수정 필요 중 하나입니다.')
  const reviewNote = boundedText(note, '검수 메모', 10, 4000)
  const reviewEvidence = normalizeReviewEvidence(evidence)
  const current = await loadLesson(id, client)
  if (current.status !== 'in_review') throw new Error('검수 대기 상태에서만 검수합니다.')
  if (current.createdBy.toLowerCase() === actorId.toLowerCase()) throw new LessonForbidden('제작자는 검수할 수 없습니다. 다른 계정이 검수합니다.')
  if (!storedIntact(current)) throw new LessonIntegrityError()
  return guardedUpdate(current, {
    status: decision === 'approve' ? 'approved' : 'rejected',
    reviewed_by: actorId,
    reviewed_at: nowIso(deps),
    review_note: reviewNote,
    review_evidence: reviewEvidence,
    reviewed_lesson_sha256: current.lessonSha256,
    updated_at: nowIso(deps),
  }, client)
}

/** 저장소에 그 경로의 파일이 실제로 있는가(이름 일치 · 크기를 알면 크기도). */
async function assertStoredFile(client: LessonDb, path: string, bytes: number | null, label: string): Promise<void> {
  const slash = path.lastIndexOf('/')
  const dir = path.slice(0, slash), file = path.slice(slash + 1)
  const { data, error } = await client.storage.from(BUCKET).list(dir, { search: file, limit: 10 })
  if (error || !Array.isArray(data)) throw new LessonStoreError(`${label} 파일 존재를 확인하지 못했습니다.`)
  const hit = data.find(f => f.name === file)
  if (!hit) throw new Error(`${label} 파일이 저장소에 없습니다: ${path}`)
  const size = hit.metadata && typeof hit.metadata.size === 'number' ? hit.metadata.size : null
  if (bytes !== null && size !== null && size !== bytes) throw new Error(`${label} 파일 크기가 기록과 다릅니다(기록 ${bytes} · 저장소 ${size}).`)
}

/**
 * 발행 — 검수 통과에서만. 발행 순간에 다시 확인한다:
 *   후보 승인·현재성·권리 지문 결속 / 수업 지문·검수 지문 / 낱말 관문 / 영상·포스터 파일 존재.
 * 상태 전이는 DB 함수 play_open_video_lesson_publish 한 트랜잭션이다:
 *   읽은 시점(updated_at) 그대로인지 · 검수 통과·검수 지문 일치를 DB 가 다시 확인하고,
 *   같은 slug 의 제공 중 개정 철회(자동 사유)와 이 개정 제공을 함께 쓴다 — 하나라도 실패하면 둘 다 되돌아간다.
 *   (시각은 DB 시계 — clock_timestamp)
 */
export async function publishLesson(id: string, actorId: string, client: LessonDb = defaultClient()): Promise<OpenVideoLessonRecord> {
  assertActor(actorId)
  assertId(id)
  const current = await loadLesson(id, client)
  if (current.status !== 'approved') throw new Error('검수 통과 상태에서만 제공을 시작합니다.')
  if (!storedIntact(current) || current.reviewedLessonSha256 !== current.lessonSha256) throw new LessonIntegrityError()
  const candidate = await loadCandidate(current.candidateId, client)
  const issues = candidateIssues(candidate)
  if (candidate.rightsSha256 !== current.candidateRightsSha256) issues.push('수업을 만든 뒤 후보 권리 내용이 바뀜')
  if (current.credits !== candidate.attribution) issues.push('크레디트가 후보 출처 표기와 다름')
  if (issues.length) throw new Error(`후보 관문을 다시 통과하지 못했습니다: ${issues.join(' / ')}`)
  await assertLessonWords(lessonWords(current.cues), client)
  await assertStoredFile(client, current.media.path, current.media.bytes, '영상')
  await assertStoredFile(client, current.media.poster.path, null, '포스터')

  const { data, error } = await client.rpc(PUBLISH_FN, {
    p_id: current.id,
    p_actor: actorId,
    p_expected_updated_at: current.updatedAt,
    p_auto_reason: AUTO_WITHDRAW_REASON,
  })
  if (error) {
    if (error.code === '40001') throw new LessonConflict('다른 작업자가 먼저 고쳤습니다. 새로 읽으세요.')
    if (error.code === '23505') throw new LessonConflict('같은 수업 ID에 제공 중인 개정이 이미 있습니다. 새로 읽으세요.')
    if (error.code === 'P0002') throw new LessonNotFound()
    if (error.code === '22023') throw new Error('검수 통과 상태에서만 제공을 시작합니다.')
    if (error.code === '23514') throw new Error('저장 규칙에 맞지 않는 값입니다. 검수·발행 기록을 다시 확인하세요.')
    throw new LessonStoreError('열린 영상 수업을 제공하지 못했습니다(아무것도 바뀌지 않았습니다).')
  }
  const row = Array.isArray(data) ? data[0] : data
  if (!row || typeof row !== 'object' || row.id !== current.id || row.status !== 'published') throw new LessonStoreError('제공 결과를 확인하지 못했습니다. 목록을 새로 읽으세요.')
  return mapLessonRow(row)
}

/** 제공 중지 — 제공 중에서만, 사유 10~2000자. 행은 지우지 않는다. */
export async function withdrawLesson(id: string, actorId: string, reason: string, client: LessonDb = defaultClient(), deps: LessonDeps = {}): Promise<OpenVideoLessonRecord> {
  assertActor(actorId)
  assertId(id)
  const withdrawReason = boundedText(reason, '중지 사유', 10, 2000)
  const current = await loadLesson(id, client)
  if (current.status !== 'published') throw new Error('제공 중인 수업만 중지합니다.')
  return guardedUpdate(current, { status: 'withdrawn', withdrawn_by: actorId, withdrawn_at: nowIso(deps), withdraw_reason: withdrawReason, updated_at: nowIso(deps) }, client)
}

/**
 * 학습자용 — 제공 중이고 지금도 모든 결속이 유효한 수업만.
 * 후보 승인·현재성·권리 지문 결속 · 수업 지문=검수 지문 · 저장 형식 중 하나라도 어긋난 행은 조용히 뺀다.
 * DB 읽기 실패는 던진다(빈 목록으로 꾸미지 않는다).
 */
export async function listPublishedOpenVideoLessons(client: LessonDb = defaultClient()): Promise<PublishedOpenVideoLesson[]> {
  const { data, error } = await client.from(TABLE).select(COLUMNS).eq('status', 'published').order('published_at', { ascending: false }).limit(LIST_LIMIT)
  if (error || !Array.isArray(data)) throw new LessonStoreError('열린 영상 수업을 읽지 못했습니다.')
  const rows = data.map(mapLessonRow)
  if (rows.length === 0) return []
  const ids = [...new Set(rows.map(r => r.candidateId))]
  const sources = await client.from(SOURCES).select(SOURCE_COLUMNS).in('id', ids)
  if (sources.error || !Array.isArray(sources.data)) throw new LessonStoreError('영상 원천 후보를 읽지 못했습니다.')
  const candidates = new Map(sources.data.map(mapVideoSourceRow).map(c => [c.id, c]))
  const out: PublishedOpenVideoLesson[] = []
  for (const row of rows) {
    try {
      const candidate = candidates.get(row.candidateId)
      if (!candidate || candidateIssues(candidate).length) continue
      if (candidate.rightsSha256 !== row.candidateRightsSha256 || candidate.attribution !== row.credits) continue
      if (row.lessonSha256 !== row.reviewedLessonSha256) continue
      const draft = storedDraft(row)
      if (lessonFingerprint(draft, row.candidateId, row.candidateRightsSha256) !== row.lessonSha256) continue
      const policy = PLAY_VIDEO_SOURCES[candidate.sourceId]
      if (!policy) continue
      const bucket = client.storage.from(BUCKET)
      const videoUrl = bucket.getPublicUrl(draft.media.path).data.publicUrl
      const posterUrl = bucket.getPublicUrl(draft.media.poster.path).data.publicUrl
      if (!videoUrl || !posterUrl) continue
      out.push({ id: row.id, slug: draft.slug, revision: row.revision, titleKo: draft.titleKo, sourceName: policy.name, videoUrl, posterUrl, durationSec: draft.media.durationSec, cues: draft.cues, credits: draft.credits, lessonSha256: row.lessonSha256 })
    } catch {
      continue
    }
  }
  return out
}
