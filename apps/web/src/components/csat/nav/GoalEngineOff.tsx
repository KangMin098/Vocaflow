// apps/web/src/components/csat/nav/GoalEngineOff.tsx
'use client'
// 메뉴 v3 에서 학습지도 엔진(v5)이 꺼진 환경 — 「학습지도」 메뉴가 「오늘」 로 떨어지지 않게 같은 자리에 대문과
// 지금 쓰는 학습 지도(기출 홈)로 가는 길 하나만 둔다. 화면 기능은 만들지 않는다.
import Link from 'next/link'

import type { RailExam } from '@/lib/csat/rail-data'
import { FlowGate } from '../flows/FlowGate'
import home from '../home/home.module.css'
import { CsatNavFrame } from './CsatNavFrame'

export function GoalEngineOff({ exams, href }: { exams: RailExam[]; href: string }) {
  return (
    <CsatNavFrame exams={exams}>
      <main className="mx-auto max-w-5xl break-keep px-4 py-6 sm:px-6" data-testid="goal-engine-off">
        <FlowGate kind="map" cta={{ label: '목표와 시험 결과 넣기', href }} />
        <section className={home.card}>
          <div className={home.cardFront}>
            <h1 className="text-lg font-semibold">학습지도</h1>
            <div className={home.cardActions}><Link className={home.primary} href={href}>지금 학습 지도 열기</Link></div>
          </div>
        </section>
      </main>
    </CsatNavFrame>
  )
}
