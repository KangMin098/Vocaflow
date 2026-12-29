// apps/web/tests/e2e/fixtures/play-method-walk-actions.ts
// 「가로 패드 걷기」의 오늘의 책 server action 자리. 실제 저장·채점은 없다 — 부른 인자를 기록하고,
// 장면이 node 쪽 순수 함수로 미리 계산해 둔 값(한 권 더 표지 셋·정답 그림)만 돌려준다. 제품 경로는 이 파일을 쓰지 않는다.
import type { TodayBookMode, TodayBookPick } from '../../../src/lib/play-content/book-reads'

export interface WalkActions {
  answers: Record<string, string[]>
  more: { picks: TodayBookPick[]; remainingSeconds: number | null }
  calls: { name: string; args: unknown[] }[]
}
declare global { interface Window { playMethodWalkActions: WalkActions } }

const actions = () => window.playMethodWalkActions

export async function recordTodayBookRead(childId: string, bookId: string, mode: TodayBookMode, responses: { index: number; choice: string }[], reading: unknown) {
  actions().calls.push({ name: 'recordTodayBookRead', args: [childId, bookId, mode, responses, reading] })
  return { recorded: true as const }
}
export async function checkTodayBookAnswer(childId: string, bookId: string, index: number, choice: string) {
  actions().calls.push({ name: 'checkTodayBookAnswer', args: [childId, bookId, index, choice] })
  const answer = actions().answers[bookId]?.[index]
  if (!answer) throw new Error('unknown question')
  return { correct: answer === choice, answer }
}
export async function loadMoreBooks(childId: string, afterBookId: string, bookmarkId: string | null = null) {
  actions().calls.push({ name: 'loadMoreBooks', args: [childId, afterBookId, bookmarkId] })
  return actions().more
}
async function unused(): Promise<never> { throw new Error('not used in the walk fixture') }
export { unused as loadTodayRereads, unused as recordListenOnly }
