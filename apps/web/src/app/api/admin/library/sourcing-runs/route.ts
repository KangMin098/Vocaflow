// apps/web/src/app/api/admin/library/sourcing-runs/route.ts
// 소싱 요청 실행 기록(scripts/lcp/sourcing/runs) 읽기 전용 — 파일 기반 · 새 테이블 없음.
// 커밋된 도서의 현재 LCP 상태는 관리자 쿠키 세션으로 library_books 를 id 로만 조회해 덧붙인다(실패해도 파일 스냅숏은 보인다).
import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { createClient } from '@/lib/supabase/server'
import { attachLiveStatus, committedBookIds } from '@/lib/admin/sourcing-runs'
import { loadSourcingRuns } from '@/lib/admin/sourcing-runs.server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  let runs = await loadSourcingRuns()
  let liveError: string | null = null
  const ids = committedBookIds(runs)
  if (ids.length) {
    try {
      const client = await createClient()
      const { data, error } = await client
        .from('library_books')
        .select('id,status,status_message,chapter_count,word_count,book_v_level,published_at')
        .in('id', ids)
      if (error) liveError = '현재 LCP 상태를 읽지 못했습니다'
      else runs = attachLiveStatus(runs, data ?? [])
    } catch {
      liveError = '현재 LCP 상태를 읽지 못했습니다'
    }
  }
  return NextResponse.json({ runs, liveError }, { headers: { 'cache-control': 'no-store' } })
}
