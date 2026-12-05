// apps/web/src/components/admin/UsersSubNav.tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { href: '/admin/users', label: '계정 목록' },
  { href: '/admin/users/guardians', label: '보호자 연결' },
  { href: '/admin/users/consents', label: '동의 기록' },
  { href: '/admin/users/classes', label: '학급' },
] as const

export function UsersSubNav() {
  const pathname = (usePathname() ?? '').replace(/\/$/, '')
  return (
    <nav aria-label="학습자·보호자 화면" className="mb-6 flex flex-wrap gap-2">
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
