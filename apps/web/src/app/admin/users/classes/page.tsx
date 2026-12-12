// apps/web/src/app/admin/users/classes/page.tsx
// 학급(classes · class_members) — 조회 전용. 초대 코드는 올리지 않는다.

import { School } from 'lucide-react'

import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { ReadOnlyTable } from '@/components/admin/ReadOnlyTable'
import { fetchClasses } from '@/lib/admin/users-relations'
import { parsePage } from '@/lib/admin/users-list-math'
import { requireAdmin } from '@/lib/auth/require-admin'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata = { title: '학급 — Vocaflow Admin', description: '교사가 만든 학급과 구성원 수 (조회 전용)' }
export const dynamic = 'force-dynamic'

export default async function AdminClassesPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>
}) {
  await requireAdmin('/admin/users/classes')
  const page = parsePage(searchParams?.page)
  const res = await fetchClasses(createAdminClient(), page)
  return (
    <div className="pb-10">
      <AdminPageHeader icon={School} title="학급" description="교사가 만든 학급과 구성원 수 (조회 전용)" />
      <AdminScreenHelp screen="users-classes" className="-mt-3 mb-6" />
      <ReadOnlyTable
        caption="학급 목록"
        columns={['학급', '교사', '구성원 수', '만든 시각']}
        rows={res.status === 'ok' ? res.rows.map((r) => [r.name, r.teacher, r.members.toLocaleString('ko-KR'), r.createdAt.slice(0, 16).replace('T', ' ')]) : []}
        total={res.status === 'ok' ? res.total : 0}
        page={page}
        basePath="/admin/users/classes"
        empty="아직 학급이 없습니다."
        failed={res.status === 'error'}
      />
    </div>
  )
}
