// apps/web/src/app/dev/play-moments/page.tsx
// 큰 순간과 장면 전환 개발 화면 — 유닛 마침 · 레벨 승급 · 깜짝 손님 · 블록/문짝 전환. 앱에 넣지 않았다. 프로덕션 404.
import { notFound } from 'next/navigation'

import { PlayMomentsDev } from './moments'

export const dynamic = 'force-dynamic'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <PlayMomentsDev />
}
