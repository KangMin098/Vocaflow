// apps/web/src/app/dev/play-speed/page.tsx
// 패드에서 속도 재기 — 주소 하나를 열고 단추를 누르면 Play 화면을 차례로 띄워 초당 장 수를 적는다. 앱에 넣지 않는다. 프로덕션 404.
import { notFound } from 'next/navigation'

import { SpeedRun } from '@/components/kids/papercut/motion/world/speed/SpeedRun'

export const dynamic = 'force-dynamic'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <SpeedRun />
}
