// apps/web/src/app/admin/reports/page.tsx
import { FileBarChart } from 'lucide-react'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { PlayEvidencePanel } from '@/components/admin/PlayEvidencePanel'
import { loadAdminPlayEvidence } from '@/lib/admin/play-evidence'

export const dynamic='force-dynamic'
export const metadata={title:'원기록 리포트 — everyEn Admin'}
export default async function AdminReportsPage() {
 const evidence=await loadAdminPlayEvidence('/admin/reports','all')
 return <div className="p-6"><AdminPageHeader icon={FileBarChart} title="원기록 리포트" description="보호자·자녀 원기록과 학습·노출 영수증을 구별해 확인합니다."/><AdminScreenHelp screen="reports"/><PlayEvidencePanel evidence={evidence}/></div>
}
