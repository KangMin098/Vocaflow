// apps/web/src/app/dev/csat-imprint/page.tsx
// 개발 전용 — 각인 층 대문(필름 · 손동작 넷) 미리 보기. 각인판은 기록 API 를 읽으므로 `/csat` 에서 본다. production 에서는 404.
import { notFound } from 'next/navigation'

import { ImprintGate } from '@/components/csat/imprint/ImprintGate'

export const dynamic = 'force-dynamic'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <div data-design-scope="csat" style={{ maxWidth: 1120, margin: '0 auto', padding: '24px 16px' }}>
      <ImprintGate firstHref="/csat/bundle" />
    </div>
  )
}
