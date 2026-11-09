// apps/web/src/lib/csat/diagnosis/route-helpers.ts
//
// 진단 API 라우트 공통 — 로그인 사용자 확인 후 service role 클라이언트를 돌려준다.
// userId 는 언제나 로그인 세션에서 온다(본문에서 받지 않는다 — 남의 기록을 쓰지 못하게).

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { isSyntheticAccount } from '@/lib/knowledge/practice'

import { SubmissionError } from './server'

/** 인증 조회 실패(세션 없음이 아닌 오류 · 예외) — 401 「로그인이 필요해요」 가 아니다(화면이 로그인 안내를 띄우게 하지 않는다) */
const identityUnavailable = () =>
  NextResponse.json({ error: '로그인 정보를 지금 확인하지 못했어요 — 잠시 뒤 다시 시도해 주세요', code: 'identity_unavailable' }, { status: 503, headers: { 'cache-control': 'no-store' } })

export async function learnerContext(): Promise<{ userId: string; email: string | null; synthetic: boolean; db: SupabaseClient } | NextResponse> {
  const auth = await createClient()
  let user: Awaited<ReturnType<typeof auth.auth.getUser>>['data']['user']
  try {
    const { data, error } = await auth.auth.getUser()
    // 세션 없음(AuthSessionMissingError)만 확정 비로그인(401). 그 밖의 오류는 함께 온 user 가 있어도 믿지 않는다(503)
    if (error && (error as { name?: unknown }).name !== 'AuthSessionMissingError') return identityUnavailable()
    user = data?.user ?? null
  } catch {
    return identityUnavailable()
  }
  if (!user) return NextResponse.json({ error: '로그인이 필요해요' }, { status: 401 })
  return { userId: user.id, email: user.email ?? null, synthetic: isSyntheticAccount(user), db: createAdminClient() as unknown as SupabaseClient }
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json()
  } catch {
    return null
  }
}

export function failure(e: unknown): NextResponse {
  if (e instanceof SubmissionError) return NextResponse.json({ error: e.message }, { status: 400 })
  console.error('[csat-diagnosis]', e)
  return NextResponse.json({ error: '저장하지 못했어요. 잠시 뒤 다시 시도해 주세요' }, { status: 500 })
}
