// apps/web/src/app/api/admin/play/voice-queue/route.ts
// 음성 대기열 「대기열에 넣기」(PLAY_TTS_QUOTA_DESIGN §2.4) — scripts/kids/voice/queue/inbox.json 에 책·벌만 적는다.
// 소리를 만들거나 queue.json 을 고치지 않는다(담기는 cli.mjs enqueue). admin 만 · 같은 출처만 · 로컬 개발 서버만(저장소 파일 쓰기).
import fs from 'node:fs/promises'
import path from 'node:path'

import { NextResponse } from 'next/server'

import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { addInboxRequest, type VoiceInbox } from '@/lib/play-factory/voice-queue'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const INBOX = path.resolve(process.cwd(), '../../scripts/kids/voice/queue/inbox.json')

function sameOrigin(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') return false
  const origin = request.headers.get('origin')
  if (!origin || origin === 'null') return false
  try { return new URL(origin).origin === new URL(request.url).origin } catch { return false }
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!sameOrigin(request)) return NextResponse.json({ error: '허용되지 않은 요청입니다.' }, { status: 403 })
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (admin.role !== 'admin') return NextResponse.json({ error: '대기열에 넣기는 관리자만 합니다.' }, { status: 403 })
  if (process.env.NODE_ENV === 'production') return NextResponse.json({ error: '로컬 개발 서버에서만 됩니다(저장소 파일).' }, { status: 409 })
  let body: { book_id?: unknown; sets?: unknown }
  try { body = await request.json() } catch { return NextResponse.json({ error: 'JSON 형식이 아닙니다.' }, { status: 400 }) }
  const bookId = typeof body.book_id === 'string' ? body.book_id : ''
  if (!UUID.test(bookId)) return NextResponse.json({ error: '책 id가 필요합니다.' }, { status: 400 })
  const sets = Array.isArray(body.sets) ? body.sets.filter((s): s is string => typeof s === 'string') : ['clear', 'story']
  let inbox: VoiceInbox = { requests: [] }
  try { inbox = JSON.parse(await fs.readFile(INBOX, 'utf8')) as VoiceInbox } catch { /* 처음이면 빈 inbox */ }
  try {
    const next = addInboxRequest(inbox, bookId, sets, new Date().toISOString(), admin.id)
    await fs.mkdir(path.dirname(INBOX), { recursive: true })
    await fs.writeFile(INBOX, JSON.stringify(next, null, 1) + '\n')
    return NextResponse.json({ ok: true, pending: next.requests.filter((r) => r.state === 'new').length })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : '넣지 못했습니다.' }, { status: 400 })
  }
}
