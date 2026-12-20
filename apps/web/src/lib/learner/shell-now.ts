// apps/web/src/lib/learner/shell-now.ts
//
// **상단 메뉴의 「지금」** — 막대 오른쪽 칩(이어 읽기 · 복습 N · 계정 V단계)과 패널 첫 칸이 읽는 값
// (docs/design/renewal-20261220/SPEC.md §4 「패널 — 세 칸 구조」).
//
// 새 조회를 만들지 않는다. 셸이 모든 학습자 화면에서 이미 부르는 `fetchWayfinder` 가 손에 든 값
// (처방 · 기억 분포 · 28일 활동)을 접기만 한다 — 그래서 이 파일은 순수 함수다(서버 · 테스트 공용).
//
// 값이 없으면(비로그인 · 첫날) 0 을 그리지 않는다. 화면 쪽이 `null`/빈 값을 보고 **첫 행동**을 말한다.

import type { TodayPrescription } from '@/lib/learner/prescription-actions'

export interface ShellNow {
  /** 진단된 V-Level(0~11). 미진단이면 null — 계정 단추가 「V4」 대신 「나」를 그린다 */
  vLevel: number | null
  /** 오늘 다시 볼 단어(FSRS due). 처방을 못 냈으면 null — 0 과 「모름」을 가른다 */
  due: number | null
  /** 기억 네 상태 분포 — 모은 단어가 없으면 전부 0 */
  memory: { stable: number; shaky: number; risk: number; fresh: number }
  /** 최근 7일(오래된 날 → 오늘) 공부한 날. 활동을 못 읽었으면 null */
  week: boolean[] | null
  /** 오늘 할 일(처방 블록) — 진단 전이면 total 0 */
  today: { done: number; total: number }
  /** 마지막으로 연 본문 — 이어 읽기 칩 · 서재 패널 */
  reading: { title: string; href: string; percent: number } | null
}

interface DayLike {
  minutes: number
  words: number
  reviews: number
}

export function buildShellNow(input: {
  prescription: Pick<TodayPrescription, 'vLevel' | 'dueCount' | 'unavailable' | 'lastText'> | null
  memory: ShellNow['memory'] | null
  /** 28일 활동(오래된 날 → 오늘) */
  days: readonly DayLike[] | null
  activityUnavailable?: boolean
  today: ShellNow['today']
}): ShellNow {
  const { prescription: p, days } = input
  const last = p?.lastText ?? null
  const week =
    days && !input.activityUnavailable
      ? padWeek(days.slice(-7).map((d) => d.minutes > 0 || d.words > 0 || d.reviews > 0))
      : null
  return {
    vLevel: p?.vLevel ?? null,
    due: p && !p.unavailable ? Math.max(0, p.dueCount) : null,
    memory: input.memory ?? { stable: 0, shaky: 0, risk: 0, fresh: 0 },
    week,
    today: input.today,
    reading: last && last.title ? { title: last.title, href: `/text/${last.id}?mode=read`, percent: last.percent } : null,
  }
}

/** 기록이 7일보다 짧으면 앞을 「안 한 날」로 채운다 — 칸 수는 언제나 7. */
function padWeek(w: boolean[]): boolean[] {
  return w.length >= 7 ? w.slice(-7) : [...Array<boolean>(7 - w.length).fill(false), ...w]
}

/** 모은 단어 수 — 네 상태의 합 */
export const memoryTotal = (m: ShellNow['memory']): number => m.stable + m.shaky + m.risk + m.fresh
