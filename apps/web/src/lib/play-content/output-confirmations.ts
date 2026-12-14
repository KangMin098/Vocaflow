// apps/web/src/lib/play-content/output-confirmations.ts
/**
 * 보호자 「들었어요」 확인 포트(PLAY_MOTTO_DESIGN §7.3·§7.4, PROGRESS R2·R6).
 * 소리는 기기 밖으로 나가지 않는다 — 확인 표시(자녀·클립·활동·낱말·시각)만 기록한다.
 * 승인 ① 전에는 메모리 구현만 쓴다. DB 구현은 표 play_output_confirmations 승인 뒤 같은 포트로 단다.
 * 확인은 선택이다: 비교·점수·등급을 만들지 않는다.
 */

export interface OutputConfirmation {
  childId: string
  /** 기기 클립 id — 소리 자체가 아니다. */
  clipId: string
  activityId: string
  word?: string
  at: string
}

export interface OutputConfirmations {
  confirm(entry: OutputConfirmation): Promise<OutputConfirmation>
  isConfirmed(childId: string, clipId: string): Promise<boolean>
  list(childId: string): Promise<OutputConfirmation[]>
}

const ID = /^[a-zA-Z0-9:_-]{1,120}$/

/** 같은 클립을 두 번 확인해도 한 건(처음 시각 유지). */
export function createMemoryOutputConfirmations(): OutputConfirmations {
  const rows = new Map<string, OutputConfirmation>()
  const key = (childId: string, clipId: string) => `${childId}\u0000${clipId}`
  return {
    async confirm(entry) {
      if (!ID.test(entry.childId) || !ID.test(entry.clipId) || !ID.test(entry.activityId) || !Number.isFinite(Date.parse(entry.at))) throw new Error('Invalid confirmation')
      const existing = rows.get(key(entry.childId, entry.clipId))
      if (existing) return existing
      const row: OutputConfirmation = { childId: entry.childId, clipId: entry.clipId, activityId: entry.activityId, ...(entry.word ? { word: entry.word } : {}), at: entry.at }
      rows.set(key(entry.childId, entry.clipId), row)
      return row
    },
    async isConfirmed(childId, clipId) { return rows.has(key(childId, clipId)) },
    async list(childId) { return [...rows.values()].filter(row => row.childId === childId).sort((a, b) => a.at.localeCompare(b.at)) },
  }
}

/** 이 기기 탭 안에서만 사는 기본 구현(새로 고치면 사라진다 — 승인 ① 전 임시). */
export const memoryOutputConfirmations = createMemoryOutputConfirmations()
