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
  /** 코스 id·개정 — 2026-12-14 승인 ③ 뒤 새 확인에 붙는다. 둘 다 있거나 둘 다 없다(옛 확인 = 없음). */
  courseId?: string
  revision?: string
  word?: string
  at: string
}

/**
 * 확인 하나의 맞추기 열쇠: 코스를 아는 확인은 「코스:개정:활동」, 옛 확인(코스 없음)은 「활동」만.
 * 영수증은 receiptConfirmKeys 의 열쇠 중 하나가 있으면 확인된 것이다 — 다른 코스의 같은 활동 id 와 섞이지 않는다.
 */
export function confirmationKey(entry: Pick<OutputConfirmation, 'activityId' | 'courseId' | 'revision'>): string {
  return entry.courseId && entry.revision ? `${entry.courseId}\u0000${entry.revision}\u0000${entry.activityId}` : entry.activityId
}
/** 영수증 쪽 열쇠 — 코스를 알면 정확한 열쇠와 옛 확인용 활동 열쇠, 모르면 활동 열쇠만. */
export function receiptConfirmKeys(receipt: { activityId?: string; courseId?: string; revision?: string }): string[] {
  if (!receipt.activityId) return []
  return receipt.courseId && receipt.revision ? [confirmationKey({ activityId: receipt.activityId, courseId: receipt.courseId, revision: receipt.revision }), receipt.activityId] : [receipt.activityId]
}

const REV = /^[a-zA-Z0-9:._-]{1,80}$/
/** 코스·개정 짝이 올바른가(둘 다 없음도 올바름). */
export function validCoursePair(entry: Pick<OutputConfirmation, 'courseId' | 'revision'>): boolean {
  if (entry.courseId === undefined && entry.revision === undefined) return true
  return typeof entry.courseId === 'string' && /^[a-zA-Z0-9:_-]{1,120}$/.test(entry.courseId) && typeof entry.revision === 'string' && REV.test(entry.revision)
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
      if (!ID.test(entry.childId) || !ID.test(entry.clipId) || !ID.test(entry.activityId) || !validCoursePair(entry) || !Number.isFinite(Date.parse(entry.at))) throw new Error('Invalid confirmation')
      const existing = rows.get(key(entry.childId, entry.clipId))
      if (existing) return existing
      const row: OutputConfirmation = { childId: entry.childId, clipId: entry.clipId, activityId: entry.activityId, ...(entry.courseId && entry.revision ? { courseId: entry.courseId, revision: entry.revision } : {}), ...(entry.word ? { word: entry.word } : {}), at: entry.at }
      rows.set(key(entry.childId, entry.clipId), row)
      return row
    },
    async isConfirmed(childId, clipId) { return rows.has(key(childId, clipId)) },
    async list(childId) { return [...rows.values()].filter(row => row.childId === childId).sort((a, b) => a.at.localeCompare(b.at)) },
  }
}

/** 이 기기 탭 안에서만 사는 기본 구현(새로 고치면 사라진다 — 승인 ① 전 임시). */
export const memoryOutputConfirmations = createMemoryOutputConfirmations()
