// apps/web/src/lib/play-content/run-moment.ts

/** 판 중간의 작은 응원: 시작 · 반 · 마지막에 한 번씩(점수·벌칙 없음). 놀이터와 코스가 같이 쓴다. */
export function runMoment(step: number, total: number): { id: 'start' | 'half' | 'near' | 'last'; text: string } | null {
  if (step === 0) return { id: 'start', text: '시작!' }
  if (total >= 2 && step === total - 1) return { id: 'last', text: '마지막!' }
  if (total >= 6 && step === total - 2) return { id: 'near', text: '거의 다 왔어!' }
  if (total >= 4 && step === Math.floor(total / 2)) return { id: 'half', text: '반 왔어!' }
  return null
}
