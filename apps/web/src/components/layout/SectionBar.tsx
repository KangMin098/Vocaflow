// apps/web/src/components/layout/SectionBar.tsx
//
// **두 번째 줄**(2026-12-20 · 참조 tines 하위 화면 실측) — 상단 막대 바로 아래, 왼쪽에 구역 알약 ▸ 지금 화면,
// 오른쪽에 같은 묶음의 형제 화면 글자 링크. 높이 60 · 글자 14/500 · 지금 화면은 옅은 보라.
// 목록은 상단 메뉴와 **같은 데이터**(`learnerNav` → `sectionTrail`)에서 읽는다 — 메뉴와 어긋나지 않는다.
// 현재 위치 표식(aria-current)은 상단 메뉴가 갖는다(화면 전체에 하나) — 여기는 sr-only 문장으로만 말한다.

'use client'

import Link from 'next/link'
import { navigationPrefetch } from './navigation-prefetch'
import { usePathname, useSearchParams } from 'next/navigation'
import { useMemo } from 'react'

import { isFullScreenRoute } from '@/lib/layout/full-screen-routes'
import type { AudienceBand } from '@/lib/learner/audience'

import { pickCurrent } from './nav-match'
import { shellBandForPath } from './sidebar-config'
import { allEntryItems, learnerNav, navEntries, sectionTrail } from './top-nav-data'

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--bg)]'

export function SectionBar({ band = null }: { band?: AudienceBand | null }) {
  const pathname = usePathname() ?? ''
  const searchParams = useSearchParams()
  const shellBand = shellBandForPath(pathname, band)
  const entries = useMemo(() => navEntries(learnerNav(shellBand)), [shellBand])
  if (isFullScreenRoute(pathname)) return null
  const current = pickCurrent(pathname, allEntryItems(entries), searchParams)
  const trail = sectionTrail(entries, current)
  if (!trail) return null
  return (
    <nav
      aria-label="이 구역의 화면"
      data-section-bar={trail.key}
      className="mx-auto hidden h-[60px] w-full max-w-[1360px] items-center justify-between gap-6 px-4 md:flex lg:px-10"
    >
      <p className="flex min-w-0 items-center gap-3 font-display text-[14px] font-[500]">
        <Link
          prefetch={navigationPrefetch(pathname)}
          href={trail.sectionHref}
          className={`inline-flex min-h-[44px] items-center rounded-full px-1 ${FOCUS}`}
        >
          <span className="rounded-full bg-[var(--tint-lavender)] px-3 py-1 text-[var(--tint-lavender-ink)]">{trail.section}</span>
        </Link>
        <span aria-hidden className="text-[10px] text-[color-mix(in_srgb,var(--p)_55%,transparent)]">▸</span>
        <span className="truncate text-[color-mix(in_srgb,var(--p)_70%,var(--bg))]">{trail.here.label}</span>
      </p>
      {trail.siblings.length > 1 && (
        <ul className="flex min-w-0 shrink items-center gap-1 overflow-x-auto">
          {trail.siblings.map((s) => {
            const here = s.href === trail.here.href
            return (
              <li key={s.href} className="shrink-0">
                <Link
                  prefetch={navigationPrefetch(pathname)}
                  href={s.href}
                  aria-label={s.ariaLabel ?? s.label}
                  className={`inline-flex min-h-[44px] items-center rounded-full px-3 font-display text-[14px] font-[500] transition-colors duration-[var(--dur-quick)] hover:bg-[color-mix(in_srgb,var(--p)_8%,transparent)] ${
                    here ? 'text-[color-mix(in_srgb,var(--p)_70%,var(--bg))]' : 'text-[var(--p)]'
                  } ${FOCUS}`}
                >
                  {s.label}
                  {here && <span className="sr-only"> (지금 화면)</span>}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </nav>
  )
}
