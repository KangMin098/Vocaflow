// apps/web/src/app/api/admin/play/video-sources/route.ts
//
// everyEn Play 영상 원천 큐레이션 API(관리자·큐레이터 전용).
//   GET   → 원천 정책 · 후보 목록 · 후보별 관문 판정 · 현재 작업자 ID · Play 발행 재고(못 읽으면 inventory=null + inventoryError)
//   POST  { input }                      → 후보 등록(201)
//   PATCH { id, input }                  → 내용 수정(권리 지문이 바뀌면 후보로 되돌아간다)
//   PATCH { id, action, reason? }        → 판정(screen · approve · hold · reject · reopen)
// 쓰기는 같은 사이트 요청 + 실제 로그인 계정만 — 등록자·검수자 ID 가 auth.users 에 결속돼야
// 자기 승인 금지가 의미를 갖는다(개발 우회 계정으로는 쓰지 않는다).

import { NextRequest, NextResponse } from 'next/server'

import { devAdminBypass } from '@/lib/auth/dev-bypass'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import type { CandidateAction, CandidateInput } from '@/lib/play-video-sources/model'
import { loadPlayInventory } from '@/lib/play-video-sources/inventory-server'
import type { PlayInventory } from '@/lib/play-video-sources/play-readiness'
import { PLAY_VIDEO_SOURCES, PLAY_VIDEO_SOURCE_IDS } from '@/lib/play-video-sources/registry'
import {
  VideoSourceConflict,
  VideoSourceIntegrityError,
  VideoSourceNotFound,
  VideoSourceStoreError,
  candidateGates,
  createVideoSourceCandidate,
  decideVideoSourceCandidate,
  listVideoSourceCandidates,
  updateVideoSourceCandidate,
} from '@/lib/play-video-sources/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY = 64 * 1024
const headers = { 'Cache-Control': 'private, no-store' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const ACTIONS: readonly CandidateAction[] = ['screen', 'approve', 'hold', 'reject', 'reopen']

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

function inputOf(body: Record<string, unknown>): CandidateInput {
  const input = body.input
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('후보 입력이 필요합니다.')
  return input as CandidateInput
}

function failure(error: unknown, fallback: string) {
  if (error instanceof BodyTooLarge) return json({ error: '요청은 64KiB 이하여야 합니다.' }, 413)
  if (error instanceof VideoSourceConflict || error instanceof VideoSourceIntegrityError) return json({ error: error.message }, 409)
  if (error instanceof VideoSourceNotFound) return json({ error: error.message }, 404)
  if (error instanceof VideoSourceStoreError) return json({ error: error.message }, 500)
  const message = error instanceof Error ? error.message : fallback
  if (message.startsWith('등록자는 승인할 수 없습니다')) return json({ error: message }, 403)
  return json({ error: message }, 400)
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
    const [candidates, inventory] = await Promise.all([
      listVideoSourceCandidates(),
      loadPlayInventory().then((value): PlayInventory | null => value, () => null),
    ])
    return json({
      inventory,
      inventoryError: inventory ? null : 'Play 발행 재고를 읽지 못했습니다.',
      sources: PLAY_VIDEO_SOURCE_IDS.map(id => PLAY_VIDEO_SOURCES[id]),
      candidates,
      gates: candidateGates(candidates),
      actorId: devAdminBypass() ? null : admin.id,
    })
  } catch {
    return json({ error: '영상 원천 후보를 읽지 못했습니다.' }, 500)
  }
}

export async function POST(request: NextRequest) {
  const actor = await writer(request)
  if (actor instanceof NextResponse) return actor
  try {
    const body = await readJson(request)
    onlyKeys(body, ['input'])
    const candidate = await createVideoSourceCandidate(inputOf(body), actor)
    return json({ candidate }, 201)
  } catch (error) {
    return failure(error, '후보를 등록하지 못했습니다.')
  }
}

export async function PATCH(request: NextRequest) {
  const actor = await writer(request)
  if (actor instanceof NextResponse) return actor
  try {
    const body = await readJson(request)
    const id = body.id
    if (typeof id !== 'string' || !UUID.test(id)) throw new Error('후보 ID 형식을 확인하세요.')
    if (('input' in body) === ('action' in body)) throw new Error('수정(input)과 판정(action) 중 하나만 보냅니다.')
    if ('input' in body) {
      onlyKeys(body, ['id', 'input'])
      const candidate = await updateVideoSourceCandidate(id, inputOf(body), actor)
      return json({ candidate })
    }
    onlyKeys(body, ['id', 'action', 'reason'])
    const action = body.action as CandidateAction
    if (!ACTIONS.includes(action)) throw new Error('알 수 없는 판정입니다.')
    if (body.reason !== undefined && body.reason !== null && typeof body.reason !== 'string') throw new Error('사유 형식을 확인하세요.')
    const candidate = await decideVideoSourceCandidate(id, action, actor, (body.reason as string | null | undefined) ?? null)
    return json({ candidate })
  } catch (error) {
    return failure(error, '후보를 판정하지 못했습니다.')
  }
}
