// apps/web/src/app/dev/play-world/page.tsx
// 살아 있는 세계 관문 0 측정 화면 — 견본 장면 island1.my-room 을 실시간 3D 와 2.5D 로 띄워 같은 판정인지 보고,
// PC 크롬의 프레임 · 그리기 호출 · 삼각형 · 내려받기 크기를 잰다(패드 숫자 아님). 앱에 넣지 않는다. 프로덕션 404.
import { notFound } from 'next/navigation'

import { PlayWorldDev } from './world'

export const dynamic = 'force-dynamic'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <main className="mx-auto max-w-[1240px] px-6 py-6">
      <PlayWorldDev />
    </main>
  )
}
