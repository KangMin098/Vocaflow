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
import Link from 'next/link'
import { createContext, useContext, type ReactNode } from 'react'
import { ArrowRight, Flag } from 'lucide-react'

import styles from '../space/space.module.css'
import l from './home-landing.module.css'

const GOAL_HREF = '/csat/goal'

const GoalEntryContext = createContext(false)

/** 서버 레이아웃이 `isV5()` 값을 넣는다. 공급자가 없으면 꺼짐이다 */
export function GoalEntryProvider({ on, children }: { on: boolean; children: ReactNode }) {
  return <GoalEntryContext.Provider value={on}>{children}</GoalEntryContext.Provider>
}

const useGoalEntry = () => useContext(GoalEntryContext)

/** 레일(기출분석공간 메뉴)의 「목표까지」 줄 — 스위치가 꺼져 있으면 null */
export function GoalEntryRailLink() {
  if (!useGoalEntry()) return null
  return (
    <Link href={GOAL_HREF} className={styles.railItem} style={{ minHeight: 44 }} data-menu="goal" data-testid="rail-goal">
      <Flag size={15} aria-hidden="true" />목표까지
    </Link>
  )
}

/** 홈 학습 지도 곁의 두 지도 안내 한 줄 + 「목표까지」 링크 — 스위치가 꺼져 있으면 null */
export function GoalEntryMapNote() {
  if (!useGoalEntry()) return null
  return (
    <p className={`${l.lead} break-keep`} data-testid="home-two-maps">
      아래 학습 지도는 문항을 풀며 쌓는 지도예요. 「목표까지」는 밖에서 푼 시험의 응답지로 칸을 채우는 지도예요.{' '}
      <Link href={GOAL_HREF} className={l.inlineLink} data-testid="home-goal-entry">목표까지 열기<ArrowRight size={14} aria-hidden="true" /></Link>
    </p>
  )
}
