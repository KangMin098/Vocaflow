// apps/web/src/app/admin/users/guardians/page.tsx
// 보호자 연결(guardian_links) — 조회 전용. 열람은 audit_logs(view.guardians)에 남는다.

import { ShieldCheck } from 'lucide-react'

import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { ReadOnlyTable } from '@/components/admin/ReadOnlyTable'
import { auditView } from '@/lib/admin/audit'
import { fetchGuardianLinks } from '@/lib/admin/users-relations'
import { parsePage } from '@/lib/admin/users-list-math'
import { requireAdmin } from '@/lib/auth/require-admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { PlayEvidencePanel } from '@/components/admin/PlayEvidencePanel'
import { loadAdminPlayEvidence } from '@/lib/admin/play-evidence'

export const metadata = { title: '보호자 연결 — everyEn Admin', description: '보호자와 자녀 계정 연결 (조회 전용)' }
export const dynamic = 'force-dynamic'

const STATUS: Record<string, string> = { pending: '확인 대기', active: '확인됨', revoked: '해제됨' }
const RELATION: Record<string, string> = { parent: '부모', legal_guardian: '법정대리인' }

export default async function AdminGuardiansPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>
}) {
  await requireAdmin('/admin/users/guardians')
  const page = parsePage(searchParams?.page)
  await auditView('view.guardians', { page })
  const [res,play] = await Promise.all([fetchGuardianLinks(createAdminClient(), page),loadAdminPlayEvidence('/admin/users/guardians','profiles')])
  return (
    <div className="pb-10">
      <AdminPageHeader icon={ShieldCheck} title="보호자 연결" description="보호자 계정과 자녀 계정의 연결 상태 (조회 전용)" />
      <AdminScreenHelp screen="users-guardians" className="-mt-3 mb-6" />
      <PlayEvidencePanel evidence={play} showProfiles />
      <ReadOnlyTable
        caption="보호자 연결 목록"
        columns={['보호자', '자녀', '관계', '상태', '확인 시각', '만든 시각']}
        rows={res.status === 'ok' ? res.rows.map((r) => [r.guardian, r.child, RELATION[r.relation] ?? r.relation, STATUS[r.status] ?? r.status, r.confirmedAt ? r.confirmedAt.slice(0, 16).replace('T', ' ') : '—', r.createdAt.slice(0, 16).replace('T', ' ')]) : []}
        total={res.status === 'ok' ? res.total : 0}
        page={page}
        basePath="/admin/users/guardians"
        empty="guardian_links에 등록된 계정 연결이 없습니다. Play 자녀 프로필은 위의 전용 원기록에서 확인합니다."
        failed={res.status === 'error'}
      />
    </div>
  )
}
