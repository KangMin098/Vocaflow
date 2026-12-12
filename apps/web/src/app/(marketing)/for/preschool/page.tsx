// apps/web/src/app/(marketing)/for/preschool/page.tsx
// 구간 페이지 — 본체는 components/curriculum/BandPage.tsx(다섯 구간 공용).

import { BandPage, bandMetadata } from '@/components/curriculum/BandPage'

export const dynamic = 'force-dynamic'
export const metadata = bandMetadata('preschool')

export default function Page() {
  return <BandPage slug="preschool" />
}
