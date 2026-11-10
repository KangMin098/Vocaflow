// apps/web/src/app/api/admin/library/story/route.ts
import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { failStory, isUuid, listStorySlots, loadStoryBundle, storyServerError, type StoryRpcClient } from '@/lib/library/story/admin'
import type { StoryResult } from '@/lib/library/story/types'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

function reply(result: StoryResult<unknown>) {
  const code = result.ok ? '' : result.code.replace(/^story:/, '')
  const status = result.ok ? 200 : code === 'invalid_input' ? 400
    : ['auth_required', 'story_session_required'].includes(code) ? 401
      : ['staff_required', 'admin_required', 'account_inactive', 'account_blocked'].includes(code) ? 403
        : code === 'edition_version_not_found' ? 404 : 503
  return NextResponse.json(result, { status, headers: { 'cache-control': 'no-store' } })
}

/**
 * Read-only transport. Existing Story getUser/active/staff checks and cookie RPC remain authoritative.
 * `/api/admin/*` 공통 관문 `requireAdminApi()` 를 입력 검증 뒤 · Story 자체 검사 앞에 둔다(route-guards 회귀 계약) —
 * 미통과는 Story 실패 모양(auth_required 401 · staff_required 403 · no-store)으로 돌려 reader 가 그대로 읽는다.
 * 관문은 덧대는 층이다: DEV_ADMIN_BYPASS 가 관문을 지나도 아래 Story 검사가 쿠키 사용자 · active 스태프를 다시 요구한다.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const kind = params.get('kind')
  const version = params.get('edition_version_id')
  if ((kind !== 'slots' && kind !== 'bundle') || (kind === 'bundle' && !isUuid(version))) {
    return reply(failStory('invalid_input', 'input'))
  }
  try {
    const admin = await requireAdminApi()
    if (admin instanceof NextResponse) {
      return reply(failStory(admin.status === 401 ? 'auth_required' : 'staff_required', 'auth'))
    }
    const client = await createClient() as unknown as StoryRpcClient
    const deps = { client, now: () => new Date() }
    // These functions require a real cookie user and active admin/curator. No development bypass/service key.
    return reply(kind === 'slots' ? await listStorySlots(deps) : await loadStoryBundle(deps, version))
  } catch {
    return reply(storyServerError())
  }
}
