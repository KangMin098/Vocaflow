// apps/web/src/app/dev/play-gate/page.tsx
// 「성문 다리」 개발 화면 — 성·블록 부품과 시간표 재생기의 첫 쓰임. 패드에서 열어 프레임을 잰다. 앱에 넣지 않았다. 프로덕션 404.
import { notFound } from 'next/navigation'

import { PlayGateDev } from './gate'

export const dynamic = 'force-dynamic'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <PlayGateDev />
}
