// apps/web/src/app/dev/layout.tsx
// 공용 /dev 진입부(R64 검수 09): 운영 빌드에서는 개발 인덱스와 그 아래 모든 개발 화면을 내주지 않는다.
// 각 play-* 시연 페이지의 자체 운영 차단은 그대로 둔다(이중 차단).
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { devSurfaceAllowed } from './dev-surface'

export default function DevLayout({ children }: { children: ReactNode }) {
  if (!devSurfaceAllowed()) notFound()
  return <>{children}</>
}
