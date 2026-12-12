// apps/web/src/app/api/admin/play/open-video-lessons/route.ts
//
// everyEn Play 열린 영상 수업 API(관리자·큐레이터 전용).
//   GET   → 수업 개정 목록(최근 200) · 현재 작업자 ID
//   POST  { draft, candidateId }                                  → 새 개정 등록(201, 검수 대기)
//   PATCH { id, action: 'approve'|'reject', note, evidence }      → 독립 검수(제작자 아닌 계정)
//   PATCH { id, action: 'publish' }                               → 제공 시작(발행 관문 재확인)
//   PATCH { id, action: 'withdraw', reason }                      → 제공 중지
// 쓰기는 같은 사이트 요청 + 실제 로그인 계정만 — 제작자·검수자 ID 가 auth.users 에 결속돼야
// 자기 검수 금지가 의미를 갖는다(개발 우회 계정으로는 쓰지 않는다).

import { NextRequest, NextResponse } from 'next/server'

import { devAdminBypass } from '@/lib/auth/dev-bypass'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import {
  LessonConflict,
  LessonForbidden,
  LessonIntegrityError,
  LessonNotFound,
  LessonStoreError,
  createLessonRevision,
  listLessons,
  publishLesson,
  reviewLesson,
  withdrawLesson,
} from '@/lib/play-video-sources/lesson-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY = 64 * 1024
const headers = { 'Cache-Control': 'private, no-store' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

class BodyTooLarge extends Error {}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers })
}

/** 선언 길이와 실제 스트림 바이트를 모두 64KiB 로 묶는다. */
async function readJson(request: NextRequest): Promise<Record<string, unknown>> {
  if (Number(request.headers.get('content-length')) > MAX_BODY) throw new BodyTooLarge()
  const reader = request.body?.getReader()
  if (!reader) throw new Error('요청 본문이 필요합니다.')
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const part = await reader.read()
      if (part.done) break
      size += part.value.byteLength
      if (size > MAX_BODY) { await reader.cancel(); throw new BodyTooLarge() }
      chunks.push(part.value)
    }
  } finally { reader.releaseLock() }
  let parsed: unknown
  try { parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new Error('요청 JSON 형식을 확인하세요.') }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('요청 JSON 형식을 확인하세요.')
  return parsed as Record<string, unknown>
}

function onlyKeys(body: Record<string, unknown>, allowed: readonly string[]) {
  if (Object.keys(body).some(key => !allowed.includes(key))) throw new Error('알 수 없는 요청 칸이 있습니다.')
}

function failure(error: unknown, fallback: string) {
  if (error instanceof BodyTooLarge) return json({ error: '요청은 64KiB 이하여야 합니다.' }, 413)
  if (error instanceof LessonForbidden) return json({ error: error.message }, 403)
  if (error instanceof LessonConflict || error instanceof LessonIntegrityError) return json({ error: error.message }, 409)
  if (error instanceof LessonNotFound) return json({ error: error.message }, 404)
  if (error instanceof LessonStoreError) return json({ error: error.message }, 500)
  return json({ error: error instanceof Error && error.message ? error.message : fallback }, 400)
}

/** 쓰기 공통 관문 — 관리자 · 실제 로그인 · 같은 사이트. 통과하면 작업자 ID. */
async function writer(request: NextRequest): Promise<string | NextResponse> {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (devAdminBypass()) return json({ error: '실제 로그인이 필요합니다.' }, 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: '같은 사이트 요청만 허용합니다.' }, 403)
  return admin.id
}

export async function GET() {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  try {
    const lessons = await listLessons()
    return json({ lessons, actorId: devAdminBypass() ? null : admin.id })
  } catch {
    return json({ error: '열린 영상 수업 목록을 읽지 못했습니다.' }, 500)
  }
}

export async function POST(request: NextRequest) {
  const actor = await writer(request)
  if (actor instanceof NextResponse) return actor
  try {
    const body = await readJson(request)
    onlyKeys(body, ['draft', 'candidateId'])
    if (!body.draft || typeof body.draft !== 'object' || Array.isArray(body.draft)) throw new Error('수업 초안이 필요합니다.')
    if (typeof body.candidateId !== 'string' || !UUID.test(body.candidateId)) throw new Error('후보 ID 형식을 확인하세요.')
    const lesson = await createLessonRevision(body.draft, body.candidateId, actor)
    return json({ lesson }, 201)
  } catch (error) {
    return failure(error, '수업을 등록하지 못했습니다.')
  }
}

export async function PATCH(request: NextRequest) {
  const actor = await writer(request)
  if (actor instanceof NextResponse) return actor
  try {
    const body = await readJson(request)
    const id = body.id
    if (typeof id !== 'string' || !UUID.test(id)) throw new Error('수업 ID 형식을 확인하세요.')
    switch (body.action) {
      case 'approve':
      case 'reject': {
        onlyKeys(body, ['id', 'action', 'note', 'evidence'])
        if (typeof body.note !== 'string') throw new Error('검수 메모를 적습니다.')
        const lesson = await reviewLesson(id, body.action, actor, body.note, body.evidence)
        return json({ lesson })
      }
      case 'publish': {
        onlyKeys(body, ['id', 'action'])
        const lesson = await publishLesson(id, actor)
        return json({ lesson })
      }
      case 'withdraw': {
        onlyKeys(body, ['id', 'action', 'reason'])
        if (typeof body.reason !== 'string') throw new Error('중지 사유를 적습니다.')
        const lesson = await withdrawLesson(id, actor, body.reason)
        return json({ lesson })
      }
      default:
        throw new Error('알 수 없는 처리입니다.')
    }
  } catch (error) {
    return failure(error, '수업을 처리하지 못했습니다.')
  }
}
