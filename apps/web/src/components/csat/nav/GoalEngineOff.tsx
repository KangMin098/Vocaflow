// apps/web/src/components/csat/nav/GoalEngineOff.tsx
'use client'
// 메뉴 v3 에서 학습지도 엔진(v5)이 꺼진 환경 — 「학습지도」 메뉴가 「오늘」 로 떨어지지 않게 같은 자리에 대문과 실제 다음 행동 하나를 둔다.
// 06 D15: 예전 카드는 「지금 학습 지도 열기」로 기출 홈에 보냈고, 홈의 메뉴가 다시 이 화면으로 보내 고리가 됐다.
// 이제 카드는 지도를 다른 곳에 있다고 말하지 않고, 지금 할 수 있는 행동(연습 문항 하나 풀기)을 가리킨다. 화면 기능은 만들지 않는다.
import Link from 'next/link'

import { track } from '@/lib/analytics/client'
import type { RailExam } from '@/lib/csat/rail-data'
import { FlowGate } from '../flows/FlowGate'
import home from '../home/home.module.css'
import { CsatNavFrame } from './CsatNavFrame'

/** 엔진이 꺼진 동안 카드가 가리키는 실제 다음 행동 — 연습 문항(로그인 학습자가 바로 풀 수 있는 곳) */
export const ENGINE_OFF_NEXT = '/csat/practice'

export function GoalEngineOff({ exams, href }: { exams: RailExam[]; href: string }) {
  const wrong = href.includes('#wrong-entry')
  return (
    <CsatNavFrame exams={exams}>
      <main className="mx-auto max-w-5xl break-keep px-4 py-6 sm:px-6" data-testid="goal-engine-off">
        <FlowGate kind="map" cta={{ label: '연습 문항 하나 풀기', href: ENGINE_OFF_NEXT }} />
        <section className={home.card}>
          <div className={home.cardFront}>
            <h1 className="text-lg font-semibold">학습지도</h1>
            <p className="m-0 text-[var(--t2)]">지금은 응답지로 길을 그릴 수 없어요. 그동안 할 수 있는 건 문항 하나를 푸는 거예요.</p>
            <div className={home.cardActions}>
              <Link className={home.primary} href={ENGINE_OFF_NEXT} data-testid="goal-engine-off-next" onClick={() => track({ name: 'csat_guide_engine_off', props: { to: 'practice' } })}>연습 문항 하나 풀기</Link>
              {wrong && <Link className={home.secondary} href={href} data-testid="goal-engine-off-wrong" onClick={() => track({ name: 'csat_guide_engine_off', props: { to: 'wrong' } })}>내 오답부터 보기</Link>}
            </div>
          </div>
        </section>
      </main>
    </CsatNavFrame>
  )
}
