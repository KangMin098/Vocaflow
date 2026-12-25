// apps/web/src/app/dev/play-machine/page.tsx
// 기계·섬 열림 연출 개발 화면 — 물건 기계 · 크레인(up/down) · 톱니문 · 새 섬. 앱에 넣지 않았다. 프로덕션 404.
import { notFound } from 'next/navigation'

import { PlayMachineDev } from './machine'

export const dynamic = 'force-dynamic'

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <PlayMachineDev />
}
