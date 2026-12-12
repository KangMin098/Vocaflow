// apps/web/src/components/admin/BandFilterNav.tsx
// 관리자 목록 머리의 구간 필터 줄(전체·미취학·초등·중등·고등·일반) — 링크만 그린다(?band=).
// /admin/users · /admin/curriculum 의 줄과 같은 모양. 주소 조립은 호출자가 hrefFor 로 정한다.

import Link from 'next/link'

import { BAND_LABEL } from '@/lib/admin/users-list-math'
import { AUDIENCE_BANDS, type AudienceBand } from '@/lib/learner/audience'

const CHIP =
  'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border px-4 font-display text-[12px] font-[600] transition-colors duration-[var(--dur-normal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'

export function BandFilterNav({
  band,
  hrefFor,
  className = 'mb-4',
}: {
  band: AudienceBand | null
  hrefFor: (band: AudienceBand | null) => string
  className?: string
}) {
  return (
    <nav aria-label="구간 필터" className={`flex flex-wrap gap-2 ${className}`}>
      {[null, ...AUDIENCE_BANDS].map((b) => {
        const active = b === band
        return (
          <Link
            key={b ?? 'all'}
            href={hrefFor(b)}
            aria-current={active ? 'true' : undefined}
            className={`${CHIP} ${active ? 'border-[var(--p)] bg-[var(--p-light)] text-[var(--t1)]' : 'border-[var(--bd)] bg-[var(--bg)] text-[var(--t2)] hover:bg-[var(--bg2)] hover:text-[var(--t1)]'}`}
          >
            {b ? BAND_LABEL[b] : '전체'}
          </Link>
        )
      })}
    </nav>
  )
}
