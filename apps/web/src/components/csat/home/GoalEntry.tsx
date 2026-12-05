// apps/web/src/components/csat/home/GoalEntry.tsx
'use client'
//
// **「목표까지」(학습지도 v5 화면)로 들어오는 길 — 엔진 스위치에 묶은 유일한 자리**(S45 · SWITCH_PLAN §5 #1 ㉡).
//
// · 스위치(`CSAT_MAP_ENGINE=v5`)는 서버 환경 변수라 클라이언트가 읽지 못한다. 그래서 `app/(app)/csat/layout.tsx`(서버)가
//   `isV5()` 를 한 번 계산해 `GoalEntryProvider` 로 내려 주고, 레일 · 홈은 이 파일의 두 조각만 꽂는다.
// · 꺼져 있으면(기본) 두 조각 모두 **아무것도 그리지 않는다** — 링크도 안내 줄도 없다.
// · 이 주소를 거는 문자열은 저장소에서 이 파일의 `GOAL_HREF` 한 곳뿐이어야 한다(`link-graph-ratchet.test.ts` 가 지킨다).
// · 두 지도를 둘 다 남긴다(§5 #2 ㉠) — 켜져 있을 때 홈 지도 곁에 「어느 지도가 무엇인지」 한 줄을 둔다.
// · 새 계측 이벤트는 없다(새 공개 화면이 아니다 · 레일 `csat_path_chosen.menu` 열거형도 늘리지 않는다).
// · 06 D14(2026-12-05): 켜져 있으면 문항을 풀며 쌓는 쪽을 「연습 기록」으로 부르고, 홈 「오늘」에 학습지도의 다음 한 줄(next-step.ts)을 싣는다.
import Link from 'next/link'
import { createContext, useContext, type ReactNode } from 'react'
import { ArrowRight, Flag } from 'lucide-react'

import styles from '../space/space.module.css'
import l from './home-landing.module.css'
import home from './home.module.css'

const GOAL_HREF = '/csat/goal'

const GoalEntryContext = createContext(false)

/** 서버 레이아웃이 `isV5()` 값을 넣는다. 공급자가 없으면 꺼짐이다 */
export function GoalEntryProvider({ on, children }: { on: boolean; children: ReactNode }) {
  return <GoalEntryContext.Provider value={on}>{children}</GoalEntryContext.Provider>
}

const useGoalEntry = () => useContext(GoalEntryContext)
/** 새 학습지도 화면이 켜졌는지 — 홈이 옛 카드의 무게를 낮추거나 출처가 다른 목표 줄을 숨길 때 */
export const useGoalEntryOn = useGoalEntry

/** 레일(기출분석공간 메뉴)의 「목표까지」 줄 — 스위치가 꺼져 있으면 null */
export function GoalEntryRailLink() {
  if (!useGoalEntry()) return null
  return (
    <Link href={GOAL_HREF} className={styles.railItem} style={{ minHeight: 44 }} data-menu="goal" data-testid="rail-goal">
      <Flag size={15} aria-hidden="true" />목표까지
    </Link>
  )
}

/**
 * 문항을 풀며 쌓는 쪽의 이름 — 스위치(새 학습지도 화면)가 켜져 있으면 「연습 기록」(06 D14: 지도는 하나라고 말한다).
 * 꺼져 있으면 지금 이름 그대로.
 */
export const PRACTICE_RECORD_NAME = '연습 기록'
export function usePracticeName(fallback: string): string {
  return useGoalEntry() ? PRACTICE_RECORD_NAME : fallback
}
/** 서버 컴포넌트 안에서도 쓰는 이름 조각(탭 라벨 등) */
export function PracticeName({ fallback }: { fallback: string }) {
  return <>{usePracticeName(fallback)}</>
}

/** 홈 「연습 기록」 머리 한 줄 + 「목표까지」 링크 — 스위치가 꺼져 있으면 null. 지도는 「목표까지」 하나다(D14) */
export function GoalEntryMapNote() {
  if (!useGoalEntry()) return null
  return (
    <p className={`${l.lead} break-keep`} data-testid="home-two-maps">
      <b>{PRACTICE_RECORD_NAME}</b> — 문항을 풀며 쌓인 기록이에요. 내 길은 「목표까지」에 있어요.{' '}
      <Link href={GOAL_HREF} className={l.inlineLink} data-testid="home-goal-entry">목표까지 열기<ArrowRight size={14} aria-hidden="true" /></Link>
    </p>
  )
}

/** 학습지도의 「다음에 할 것」 한 줄(next-step.ts 그대로) — 화면이 그려 넘긴 says · cta · href(#… 는 목표까지 안의 자리) */
export interface GoalTodayStep { key: string; says: string; cta: string; href: string }

/** 기출 홈 「오늘」의 학습지도 한 줄 — 스위치가 꺼져 있거나 줄이 없으면 null */
export function GoalEntryToday({ step }: { step: GoalTodayStep | null }) {
  if (!useGoalEntry()) return null
  if (!step) return null
  // #… 는 목표까지 안의 자리 · 꼭지 주소(목표까지 아래)는 그대로 · 그 밖은 목표까지 머리로
  const tail = step.href.startsWith('#') ? step.href : step.href.startsWith(GOAL_HREF + '/') ? step.href.slice(GOAL_HREF.length) : ''
  return (
    // 「지금 이어갈 학습」 맨 위 — 이 자리의 채운 단추는 이것 하나(검수 묶음7 ②)
    <div className={home.card} aria-label="오늘 · 목표까지" data-testid="home-goal-today" data-key={step.key}>
      <p className={home.cardBack}><Flag size={13} aria-hidden="true" /> 목표까지 · 다음 한 걸음</p>
      <div className={home.cardFront}>
        <p className={`${home.cardLead} break-keep`}>{step.says}</p>
        <div className={home.cardActions}>
          <Link href={`${GOAL_HREF}${tail}`} className={home.primary} data-testid="home-goal-today-go">{step.cta}<ArrowRight size={14} aria-hidden="true" /></Link>
        </div>
      </div>
    </div>
  )
}
