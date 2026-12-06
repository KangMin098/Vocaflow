// apps/web/src/app/(app)/csat/pilot/page.tsx
//
// 학습자 시범 「오늘 할 수 있는 판」(docs/csat-learner/method/LEARNER_PILOT.md §0) — 개발 전용 · 메뉴에 없다.
//   · 기능 스위치(CSAT_PILOT · 개발 환경 기본 켜짐)가 꺼져 있으면 404.
//   · 로그인 없이 연다(protected-routes PUBLIC_PREFIXES) — 읽는 것은 구워 둔 골격 파일의 문장 길이뿐이고 쓰는 것은 없다.
//   · 열쇠 · 오답 방식 · 원장 근거는 내려 보내지 않는다. 대조는 scripts/csat/method/pilot/tally.mjs 가 한다.
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PilotRun } from '@/components/csat/pilot/PilotRun'
import { pilotEnabled, pilotScreenItems } from '@/lib/csat/pilot/server'

export const metadata: Metadata = { title: '시범 — 기출', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

export default function CsatPilotPage() {
  if (!pilotEnabled()) notFound()
  return <PilotRun forms={pilotScreenItems()} />
}
