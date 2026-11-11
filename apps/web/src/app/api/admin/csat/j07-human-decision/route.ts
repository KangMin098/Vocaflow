// apps/web/src/app/api/admin/csat/j07-human-decision/route.ts
// J07 사람 결정 14건 기록 — 관리자 본인 쿠키 세션으로 content_human_decision_record(service_role 없음). 계약: lib/admin/j07-human-decision.ts
import { createJ07HumanDecisionPost, type J07Db } from '@/lib/admin/j07-human-decision'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export const POST = createJ07HumanDecisionPost({
  guard: () => requireAdminApi(),
  session: async () => (await createClient()) as unknown as J07Db,
})
