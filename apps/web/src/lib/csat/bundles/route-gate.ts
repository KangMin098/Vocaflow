// apps/web/src/lib/csat/bundles/route-gate.ts
//
// 서버 전용 — 묶음 라우트(`/api/csat/bundle/[id]/*`)의 공통 문턱: 스위치(404) → 로그인(401) → 묶음(404).
import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

import { createClient } from '@/lib/supabase/server'

import { bundlesEnabled, getBundle } from './load'
import type { BundleDef } from './model'

export const NO_STORE = { 'cache-control': 'no-store' }
export const bundleFail = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE })

export async function bundleRouteContext(id: string): Promise<NextResponse | { def: BundleDef; db: SupabaseClient; userId: string }> {
  if (!bundlesEnabled()) return bundleFail(404, '찾을 수 없어요')
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return bundleFail(401, '로그인이 필요해요')
  const def = getBundle(id)
  if (!def) return bundleFail(404, '묶음을 찾지 못했어요')
  return { def, db: supabase as unknown as SupabaseClient, userId: user.id }
}
