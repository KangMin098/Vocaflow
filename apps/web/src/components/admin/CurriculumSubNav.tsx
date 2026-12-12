// apps/web/src/components/admin/CurriculumSubNav.tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { href: '/admin/curriculum', label: '공급 지도' },
  { href: '/admin/curriculum/rungs', label: '단계 정의' },
  { href: '/admin/curriculum/age-band', label: '연령 적합성 판정' },
  { href: '/admin/curriculum/public', label: '공개 화면 미리보기' },
] as const

export function CurriculumSubNav() {
  const pathname = (usePathname() ?? '').replace(/\/$/, '')
  return (
    <nav aria-label="커리큘럼 화면" className="mb-6 flex flex-wrap gap-2">
      {TABS.map((t) => {
        const active = pathname === t.href
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border px-4 font-display text-[12px] font-[600] transition-colors duration-[var(--dur-normal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] ${
              active
                ? 'border-[var(--p)] bg-[var(--p-light)] text-[var(--t1)]'
                : 'border-[var(--bd)] bg-[var(--bg)] text-[var(--t2)] hover:bg-[var(--bg2)] hover:text-[var(--t1)]'
            }`}
          >
            {t.label}
          </Link>
        )
      })}
    </nav>
  )
}
