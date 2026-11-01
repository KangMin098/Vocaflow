// apps/web/src/app/dev/r0-single-mc/page.tsx
// R0 출처 결속 단일 객관식 — 개발 전용 이음(T-0376). 프로덕션 404 · 서버 전용 R0_SINGLE_MC_DEV=1 일 때만 열린다(기본 꺼짐).
// 관문은 인증 · 저장소보다 먼저다. 처리는 T-0375 runtime(loadR0SingleMc) · actions 가 하고, 여기는 결과를 셸에 넘긴다.
// 메뉴 · 분석 이벤트 없음. 현재 자료는 HOLD · 사람 자격은 UNKNOWN 이라 문항은 열리지 않는다.
import { notFound } from 'next/navigation'

import { R0SingleMcDevClient } from '@/components/practice/r0-single-mc-shell/R0SingleMcDevClient'
import { readR0McStatus, submitR0Mc } from '@/lib/learner/r0-single-mc-actions'
import { isR0McRuntimeEnabled, loadR0SingleMc, realR0McDeps } from '@/lib/learner/r0-single-mc-runtime'

export const dynamic = 'force-dynamic'

export default async function Page({ searchParams }: { searchParams: { material?: string | string[]; attempt?: string | string[] } }) {
  if (process.env.NODE_ENV === 'production' || !isR0McRuntimeEnabled(process.env)) notFound()
  const load = await loadR0SingleMc({ material: searchParams.material, attempt: searchParams.attempt }, realR0McDeps())
  if (load.state === 'off') notFound()
  const material = typeof searchParams.material === 'string' ? searchParams.material : ''
  const attempt = typeof searchParams.attempt === 'string' ? searchParams.attempt : null
  return <R0SingleMcDevClient load={load} material={material} attempt={attempt} submit={submitR0Mc} readStatus={readR0McStatus} />
}
