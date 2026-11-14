// apps/web/src/lib/csat/map/v62/wording.ts
//
// 기존 계획(v4/plan.ts — 수정 금지)이 만든 단계 이름을 학습자 말로 바꿔 보이는 표시 단계 함수. 값 · 판정은 바꾸지 않는다.
//   「직접 확인」 → 「혼자 풀어 보기」(설계 B1 §3-7 · 2026-11-14)
export const learnerLabel = (label: string): string => label.replace(/직접 확인/g, '혼자 풀어 보기')
