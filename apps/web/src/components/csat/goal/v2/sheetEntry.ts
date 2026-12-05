// apps/web/src/components/csat/goal/v2/sheetEntry.ts
// 길의 「다음 시험」 빈 네모 → 「시험 결과 입력」 창. 길(오늘 탭)과 입력(시험 기록 탭)은 다른 컴포넌트라 창 이벤트 하나로 잇는다.
export const OPEN_SHEET_EVENT = 'csat-goal:open-sheet'

export function openSheetInput(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(OPEN_SHEET_EVENT))
}
