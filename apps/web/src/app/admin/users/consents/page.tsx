// apps/web/src/app/admin/users/consents/page.tsx
// 동의 기록(user_consents) — 조회 전용. 열람은 audit_logs(view.consents)에 남는다.

import { ClipboardCheck } from 'lucide-react'

import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { ReadOnlyTable } from '@/components/admin/ReadOnlyTable'
import { auditView } from '@/lib/admin/audit'
import { fetchConsents } from '@/lib/admin/users-relations'
import { parsePage } from '@/lib/admin/users-list-math'
import { requireAdmin } from '@/lib/auth/require-admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { PlayEvidencePanel } from '@/components/admin/PlayEvidencePanel'
import { loadAdminPlayEvidence } from '@/lib/admin/play-evidence'

export const metadata = { title: '동의 기록 — everyEn Admin', description: '약관·개인정보 동의 이력 (조회 전용)' }
export const dynamic = 'force-dynamic'

export default async function AdminConsentsPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>
}) {
  await requireAdmin('/admin/users/consents')
  const page = parsePage(searchParams?.page)
  await auditView('view.consents', { page })
  const [res,play] = await Promise.all([fetchConsents(createAdminClient(), page),loadAdminPlayEvidence('/admin/users/consents','profiles')])
  return (
    <div className="pb-10">
      <AdminPageHeader icon={ClipboardCheck} title="동의 기록" description="계정별 동의 항목·버전·철회 이력 (조회 전용)" />
      <AdminScreenHelp screen="users-consents" className="-mt-3 mb-6" />
      <PlayEvidencePanel evidence={play} showProfiles />
      <ReadOnlyTable
        caption="동의 기록 목록"
        columns={['계정', '동의한 사람', '항목', '버전', '동의 시각', '철회 시각']}
        rows={res.status === 'ok' ? res.rows.map((r) => [r.user, r.grantedBy, r.item, r.version, r.grantedAt.slice(0, 16).replace('T', ' '), r.revokedAt ? r.revokedAt.slice(0, 16).replace('T', ' ') : '유지 중']) : []}
        total={res.status === 'ok' ? res.total : 0}
        page={page}
        basePath="/admin/users/consents"
        empty="user_consents에 등록된 별도 동의 이력이 없습니다. Play 가입 시 동의 표시는 위의 원기록과 구별합니다."
        failed={res.status === 'error'}
      />
    </div>
  )
}
