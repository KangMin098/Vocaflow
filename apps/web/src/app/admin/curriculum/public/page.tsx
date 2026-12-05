// apps/web/src/app/admin/curriculum/public/page.tsx
// 커리큘럼 — 공개 화면 미리보기(구간 설계 ⑦-1). 공개 지도·구간 페이지·기준 페이지·대문으로 가는 링크와,
// 공개 지도가 지금 그리는 사다리를 같은 부품(LadderMap)·같은 로더로 보여 준다.

import { Globe } from 'lucide-react'
import Link from 'next/link'

import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { LadderMap } from '@/components/curriculum/LadderMap'
import { requireAdmin } from '@/lib/auth/require-admin'
import { BANDS } from '@/lib/curriculum/bands'
import { loadCurriculum } from '@/lib/curriculum/load'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata = { title: '공개 화면 미리보기 — Vocaflow Admin' }
export const dynamic = 'force-dynamic'

const LINK =
  'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-4 font-display text-[12px] font-[600] text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'

export default async function AdminCurriculumPublicPage() {
  await requireAdmin('/admin/curriculum/public')
  const data = await loadCurriculum(createAdminClient())
  const pages = [
    { href: '/', label: '대문' },
    { href: '/curriculum', label: '커리큘럼 지도' },
    ...BANDS.map((b) => ({ href: `/for/${b.slug}`, label: `구간 · ${b.label}` })),
    { href: '/standards', label: '기준과 실측' },
  ]

  return (
    <>
      <AdminPageHeader icon={Globe} title="공개 화면 미리보기" description="공개 커리큘럼 화면 — 새 탭에서 엽니다" />
      <AdminScreenHelp screen="curriculum-public" className="-mt-3 mb-6" />
      <ul className="mb-8 flex flex-wrap gap-2">
        {pages.map((p) => (
          <li key={p.href}>
            <Link href={p.href} target="_blank" rel="noopener" className={LINK}>
              {p.label} ↗
            </Link>
          </li>
        ))}
      </ul>
      <h2 className="mb-3 font-display text-[15px] font-[700] text-[var(--t1)]">공개 지도가 지금 그리는 사다리</h2>
      <LadderMap rungs={data.rungs} supplyAvailable={data.supplyAvailable} from="admin" />
    </>
  )
}
