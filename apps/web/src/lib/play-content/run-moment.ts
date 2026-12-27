// apps/web/src/lib/play-content/run-moment.ts

/** 판 중간의 작은 응원: 시작 · 반 · 마지막에 한 번씩(점수·벌칙 없음). 놀이터와 코스가 같이 쓴다.
 * 보이는 글은 영어 한 낱말 — 남은 수·재촉(「거의 다 왔어」「마지막」)은 쓰지 않는다(방법 정렬 3차 §5). */
export function runMoment(step: number, total: number): { id: 'start' | 'half' | 'near' | 'last'; text: string } | null {
  if (step === 0) return { id: 'start', text: 'Go!' }
  if (total >= 2 && step === total - 1) return { id: 'last', text: 'Super!' }
  if (total >= 6 && step === total - 2) return { id: 'near', text: 'Nice!' }
  if (total >= 4 && step === Math.floor(total / 2)) return { id: 'half', text: 'Great!' }
  return null
}
