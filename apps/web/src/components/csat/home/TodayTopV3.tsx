// apps/web/src/components/csat/home/TodayTopV3.tsx
'use client'
// 메뉴 v3 「오늘」 맨 위 — ① 오늘 할 한 가지 ② 오늘 다시 볼 것 ③ 이어서 하던 문항 ④ 학습지도 대문 띠(기출분석 대문은 각인 층 ImprintGate).
// 지금 있는 값(기기 + 서버 기록의 다시 볼 수 · 하다 만 문항)만 쓴다. 학습지도의 오늘 꼭지는 엔진 자료라 다음 차수에 잇는다(README).
// 아래의 옛 홈 블록은 그대로 이 밑에 이어진다.
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

import { examLabelOf } from '@/lib/csat/exam-id'
import { toItemSlug } from '@/lib/csat/item-slug'

import { FlowBand } from '../flows/FlowGate'
import flows from '../flows/flows.module.css'
import home from './home.module.css'

/** 학습지도 「점검 · 평가 › 넣기」 — 목표와 시험 결과(응답지) 넣기 팝업이 있는 자리 */
export const GOAL_INPUTS_HREF = '/csat/goal?tab=inputs'

export function TodayTopV3({ due, itemResume }: { due: number | null; itemResume: { item: string } | null }) {
  const itemLabel = itemResume ? `${examLabelOf(itemResume.item) ?? itemResume.item.split('#')[0]} ${itemResume.item.split('#')[1]}번` : null
  const one = due ? { label: `오늘 다시 볼 문항 ${due.toLocaleString('ko-KR')}개`, href: '/csat?view=continue' } : { label: '목표와 시험 결과 넣기', href: GOAL_INPUTS_HREF }
  return (
    <div className="mb-6 grid gap-3 break-keep" data-testid="today-v3">
      <section className={home.card} aria-labelledby="today-one-h">
        <div className={home.cardFront}>
          <h2 id="today-one-h" className="text-lg font-semibold">오늘 할 한 가지</h2>
          <div className={home.cardActions}><Link className={home.primary} href={one.href} data-testid="today-one">{one.label} <ArrowRight size={14} aria-hidden="true" /></Link></div>
        </div>
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        <section className={home.card} aria-labelledby="today-due-h" data-testid="today-due">
          <div className={home.cardFront}>
            <h2 id="today-due-h" className="text-base font-semibold">오늘 다시 볼 것</h2>
            <p className={home.cardLead}>{due === null ? '기록을 읽는 중이에요' : due ? `${due.toLocaleString('ko-KR')}개` : '오늘은 없어요'}</p>
            <div className={home.cardActions}><Link className={home.secondary} href="/csat?view=continue">이어서 · 복습</Link></div>
          </div>
        </section>
        <section className={home.card} aria-labelledby="today-resume-h" data-testid="today-resume">
          <div className={home.cardFront}>
            <h2 id="today-resume-h" className="text-base font-semibold">이어서 하던 문항</h2>
            {itemResume && itemLabel
              ? <div className={home.cardActions}><Link className={home.secondary} href={`/csat/item/${toItemSlug(itemResume.item)}`}>{itemLabel}</Link></div>
              : <p className={home.cardLead}>하다 만 문항이 없어요</p>}
          </div>
        </section>
      </div>
      {/* 기출분석 대문 띠는 각인 층 대문(ImprintGate)이 맡는다(seq 12 A1) */}
      <div className={flows.bands}><FlowBand kind="map" /></div>
    </div>
  )
}
