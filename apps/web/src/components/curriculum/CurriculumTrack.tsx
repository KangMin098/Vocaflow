// apps/web/src/components/curriculum/CurriculumTrack.tsx
// 공개 커리큘럼 화면의 계측 부품 — 진입 한 번(`curriculum_viewed`)과 구간 링크 클릭(`curriculum_band_clicked`).
// 속성은 닫힌 열거형·불리언뿐이다(lib/analytics/events.ts 계약).

'use client'

import Link from 'next/link'
import { useEffect } from 'react'

import { track } from '@/lib/analytics/client'

type BandProp = 'preschool' | 'elementary' | 'middle' | 'high' | 'general' | 'none'

export function CurriculumViewBeacon({
  page,
  band = 'none',
  signedIn,
}: {
  page: 'map' | 'band' | 'standards'
  band?: BandProp
  signedIn: boolean
}) {
  useEffect(() => {
    track({ name: 'curriculum_viewed', props: { page, band, signedIn } })
  }, [page, band, signedIn])
  return null
}

export function BandLink({
  href,
  band,
  from,
  target,
  className,
  children,
}: {
  href: string
  band: BandProp
  from: 'landing' | 'map' | 'band'
  target: 'band' | 'next_band' | 'start' | 'course' | 'map'
  className?: string
  children: React.ReactNode
}) {
  return (
    <Link href={href} className={className} onClick={() => track({ name: 'curriculum_band_clicked', props: { band, from, target } })}>
      {children}
    </Link>
  )
}
