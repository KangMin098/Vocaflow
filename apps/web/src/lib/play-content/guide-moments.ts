// apps/web/src/lib/play-content/guide-moments.ts
// 순간 기록 — play_book_reads 에 더할 jsonb 한 칸(승인 ① 전에는 메모리 구현). 정본: PLAY_GUIDE_LEARNER_DESIGN §6.
import type { GuideLead } from './guide-flow'

export type BookReadMode = 'listen' | 'together' | 'echo' | 'alone'

export interface GuideMomentsRecord {
  version: 1
  revision: number
  /** 0번 화면에서 고른 이끈 이 — 품질 지표로만(평가에 쓰지 않음) */
  lead: GuideLead | null
  /** 중간에 어른 → 핍으로 넘겼는가 */
  handedToPip: boolean
  /** 미리 답한 값(채점 안 함) */
  estimate: string | null
  /** 확인의 첫 응답과 도움 — 서버가 다시 판정한 값 */
  check: { method: string; firstResponse: string[]; correct: boolean; assisted: boolean; independent: boolean; unseen: boolean } | null
  /** 나란히 보기: 어림과 확인이 같았는가(어림이 없으면 null) */
  matched: boolean | null
  /** 그 섬의 말 한마디 — 건너뛰면 skipped, 인식기가 들었으면 heard */
  sayOne: 'heard' | 'tried' | 'skipped' | null
  readMode: BookReadMode | null
  /** 잇기 「해 봤어요」 누른 시각(ISO) */
  linkDoneAt: string | null
  /** 부모에게 간 한 줄 */
  laterLine: string | null
  /** 보호자가 고른 돌려주기(고정 보기 중 하나 — 자유 글 없음). 옛 행에는 없다. */
  reply?: string | null
}

export const emptyMoments = (revision: number): GuideMomentsRecord => ({
  version: 1, revision, lead: null, handedToPip: false, estimate: null, check: null, matched: null, sayOne: null, readMode: null, linkDoneAt: null, laterLine: null,
})

export interface GuideMomentsRow { childId: string; bookId: string; readAt: string; moments: GuideMomentsRecord }

/** 포트 — 승인 ① 뒤 Supabase 구현(play_book_reads.guide_moments)으로 바꾼다. */
export interface GuideMomentsPort {
  save(row: GuideMomentsRow): Promise<void>
  /** 같은 책의 가장 최근 기록(이어 가기용) */
  latest(childId: string, bookId: string): Promise<GuideMomentsRow | null>
  /** 아이의 기록, 최근부터 */
  list(childId: string, since?: string): Promise<GuideMomentsRow[]>
  /** 잇기 「해 봤어요」 */
  markLinkDone(childId: string, bookId: string, readAt: string, at: string): Promise<boolean>
}

export function memoryGuideMoments(): GuideMomentsPort {
  const rows: GuideMomentsRow[] = []
  const key = (row: Pick<GuideMomentsRow, 'childId' | 'bookId' | 'readAt'>) => `${row.childId}|${row.bookId}|${row.readAt}`
  return {
    async save(row) {
      const i = rows.findIndex(r => key(r) === key(row))
      const copy = JSON.parse(JSON.stringify(row)) as GuideMomentsRow
      if (i >= 0) rows[i] = copy; else rows.push(copy)
    },
    async latest(childId, bookId) {
      const mine = rows.filter(r => r.childId === childId && r.bookId === bookId).sort((a, b) => b.readAt.localeCompare(a.readAt))
      return mine[0] ? JSON.parse(JSON.stringify(mine[0])) : null
    },
    async list(childId, since) {
      return rows.filter(r => r.childId === childId && (!since || r.readAt >= since)).sort((a, b) => b.readAt.localeCompare(a.readAt)).map(r => JSON.parse(JSON.stringify(r)))
    },
    async markLinkDone(childId, bookId, readAt, at) {
      const row = rows.find(r => key(r) === key({ childId, bookId, readAt }))
      if (!row || row.moments.linkDoneAt) return false
      row.moments.linkDoneAt = at
      return true
    },
  }
}

/** 이번 주의 순간 — 한 줄 가운데 최대 셋, 어림과 확인이 달랐던 것 먼저(§7). */
export function weekMoments(rows: readonly GuideMomentsRow[], limit = 3): GuideMomentsRow[] {
  const withLine = rows.filter(r => r.moments.laterLine)
  return [...withLine].sort((a, b) => Number(a.moments.matched !== false) - Number(b.moments.matched !== false) || b.readAt.localeCompare(a.readAt)).slice(0, limit)
}
