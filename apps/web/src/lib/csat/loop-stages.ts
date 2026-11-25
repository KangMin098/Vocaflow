// apps/web/src/lib/csat/loop-stages.ts
// 진입 미리보기와 실제 본문이 공유하는 단계 이름·순서. 수행 상태와 채점 자격은 소유하지 않는다.
export type LoopStage = 'judge' | 'miss' | 'contrast' | 'criterion' | 'apply' | 'recheck' | 'summary'

export const LOOP_STAGES: ReadonlyArray<{ id: LoopStage; label: string }> = [
  { id: 'judge', label: '먼저 풀기' },
  { id: 'miss', label: '놓친 곳' },
  { id: 'contrast', label: '오답 대조' },
  { id: 'criterion', label: '풀이 기준' },
  { id: 'apply', label: '새 문항 적용' },
  { id: 'recheck', label: '재확인' },
  { id: 'summary', label: '얻은 것' },
]
