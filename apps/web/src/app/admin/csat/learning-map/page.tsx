// apps/web/src/app/admin/csat/learning-map/page.tsx
import { requireAdmin } from '@/lib/auth/require-admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { readManagement } from '@/lib/csat/map/management/server'
import { ManagementConsole } from '@/components/admin/learning-map/ManagementConsole'
export const dynamic='force-dynamic'
export default async function LearningMapAdminPage() {
  const user=await requireAdmin('/admin/csat/learning-map')
  try { return <ManagementConsole initial={await readManagement(createAdminClient())} role={user.role}/> }
  catch { return <section className="break-keep p-6"><h1 className="text-xl font-semibold">학습지도</h1><p className="my-4" role="alert">학습지도 관리 데이터를 불러오지 못했습니다. 조회 실패를 빈 지도로 표시하지 않습니다.</p><a className="inline-flex min-h-11 items-center underline focus-visible:outline" href="/admin/csat/learning-map">다시 불러오기</a></section> }
}
