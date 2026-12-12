// apps/web/src/components/phonics/PhonicsViewed.tsx
//
// 파닉스 진입 이벤트 — 단원이 바뀔 때마다 한 번.

'use client'

import { useEffect } from 'react'

import { track } from '@/lib/analytics/client'

export function PhonicsViewed({ units, unit }: { units: number; unit: string | null }) {
  useEffect(() => {
    track({ name: 'phonics_viewed', props: { units, unit } })
  }, [units, unit])
  return null
}
