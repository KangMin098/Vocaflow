// apps/web/src/lib/csat/attempts/entry.ts
//
// 「판단 먼저」 진입 규약(COMMON §4) — 주소 값의 형식 검증과 공개 범위. 순수 함수(서버 · 테스트 공용).
//   /csat/item/<slug>?dx=<시험 기록 회차 id>            : 시험에서 고른 답을 채운 처음 판단
//   /csat/item/<slug>?phase=transfer|delayed&src=<slug> : 적용 · 재확인
// 형식이 어긋난 값은 조용히 버리고 일반 진입(처음 판단)으로 연다 — 남의 회차 id 가 실린 링크도 같은 화면으로 떨어진다.
import { isKiceExam } from '@/lib/csat/exam-id'

import type { ItemAnswerPhase } from './item-answer'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SLUG = /^[A-Za-z0-9]+-\d{1,2}$/

export interface JudgeEntry {
  dx: string | null
  phase: ItemAnswerPhase
  /** 적용 · 재확인이 출발한 원 문항 slug */
  src: string | null
}

export function parseJudgeEntry(q: { dx?: string | null; phase?: string | null; src?: string | null }, slug: string): JudgeEntry {
  const src = q.src && SLUG.test(q.src) && q.src !== slug ? q.src : null
  const phase: ItemAnswerPhase = (q.phase === 'transfer' || q.phase === 'delayed') && src ? q.phase : 'practice'
  if (phase !== 'practice') return { dx: null, phase, src }
  return { dx: q.dx && UUID.test(q.dx) ? q.dx.toLowerCase() : null, phase, src: null }
}

/**
 * 판단 먼저를 여는 회차인가 — 1차는 평가원(수능 · 모의평가)만. 학력평가는 권리 결정 전까지 기능 플래그 뒤(COMMON §6).
 * flag 는 서버 환경값 `CSAT_JUDGE_FIRST_HAKPYEONG`(기본 꺼짐 · 켜는 것은 사용자 승인 사항).
 */
export function judgeFirstInScope(examId: string, flag: string | undefined = process.env.CSAT_JUDGE_FIRST_HAKPYEONG): boolean {
  return isKiceExam(examId) || flag === '1'
}
