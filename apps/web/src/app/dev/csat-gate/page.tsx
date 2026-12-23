// apps/web/src/app/dev/csat-gate/page.tsx
// 개발 전용 — 유형 관문 미리 보기(26유형). production 에서는 404.
import { notFound } from 'next/navigation'

import { TypeGatePreview } from '@/components/csat/imprint/TypeGatePreview'
import { TYPE_ORDER } from '@/lib/csat/imprint/roots'
import { getGateLecture } from '@/lib/csat/method/gate-lectures'
import { criteriaSliceOf } from '@/lib/csat/method/ledger'

export const dynamic = 'force-dynamic'

export default function Page({ searchParams }: { searchParams: { t?: string } }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const t = searchParams.t ?? ''
  const typeId = TYPE_ORDER.includes(t) ? t : 'R-BLANK'
  return <TypeGatePreview typeId={typeId} criteria={criteriaSliceOf(typeId)} lecture={getGateLecture(typeId)} />
}
