// apps/web/src/app/api/lineart/spec/route.ts
//
// @auth learner — 쿠키 세션으로 읽는다. 본인 글(v_text_content RLS)의 장에 발행된 라인아트 스펙만 돌려준다.
//
// 작업 L — 읽기 화면 「라인아트 보기」를 켰을 때만 패널이 부른다(GET ?text=<texts.id>).
// 돌려주는 것: { spec, lineStarts } — lineStarts[i] = 스펙 줄 i 가 시작하는 읽기 화면 문장 id(서버가 본문으로 계산 · anchor 확인).
// 스펙을 만든 본문(content_hash)과 지금 본문이 다르거나 줄이 문장에 안 맞으면 409 — 화면은 그림을 그리지 않는다.
// 쓰기 없음 · service_role 없음.
import { NextResponse } from 'next/server'

import { loadLineArtForText } from '@/lib/lineart/server'
import { createClient } from '@/lib/supabase/server'
import type { SupabaseClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const textId = new URL(req.url).searchParams.get('text') ?? ''
  const client = (await createClient()) as unknown as SupabaseClient
  const r = await loadLineArtForText(client, textId)
  if (!r.ok) {
    if (r.detail) console.warn('[lineart/spec]', r.reason, r.detail)
    return NextResponse.json({ ok: false, reason: r.reason }, { status: r.status, headers: { 'cache-control': 'no-store' } })
  }
  return NextResponse.json(
    { ok: true, spec: r.spec, lineStarts: r.lineStarts },
    { headers: { 'cache-control': 'private, max-age=300' } },
  )
}
