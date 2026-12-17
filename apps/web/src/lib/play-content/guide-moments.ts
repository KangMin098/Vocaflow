// apps/web/src/lib/play-content/guide-moments.ts
import { DICTATION_RECEIPT_KIND, type DictationRecord } from './guide-dictation'
import type { GrowthReceipt } from './growth'
// 순간 기록 — play_book_reads 에 더할 jsonb 한 칸(승인 ① 전에는 메모리 구현). 정본: PLAY_GUIDE_LEARNER_DESIGN §6.
import type { GuideLead } from './guide-flow'

/** walk = 그림 산책(STEM L6 — 글 없이 그림만 넘기며 말해 보기, 채점 없음) */
export type BookReadMode = 'listen' | 'together' | 'echo' | 'alone' | 'walk'

export interface GuideMomentsRecord {
  exploration?: import('./stem-view').StemMoment
  version: 1
  revision: number
  /** 0번 화면에서 고른 이끈 이 — 품질 지표로만(평가에 쓰지 않음) */
  lead: GuideLead | null
  /** 중간에 어른 → 핍으로 넘겼는가 */
  handedToPip: boolean
  /** 미리 답한 값(채점 안 함) */
  estimate: string | null
  /** 확인의 첫 응답과 도움 — 서버가 다시 판정한 값 */
  check: { method: string; firstResponse: string[]; correct: boolean; assisted: boolean; independent: boolean; unseen: boolean; island?: number } | null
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
  /** 책 끝 받아쓰는 활동(고르면, 단계 E) — 서버가 책 본문으로 판정. 옛 행에는 없다. */
  dictation?: DictationRecord | null
  /** 책 앞에서 미리 만난 낱말(STEM §3.4, 소문자). 채점 없음 — 「만난 낱말」 수와 그 책의 아는 낱말 계산에만 쓴다. 옛 행에는 없다. */
  met?: string[]
  /** 미리 만난 낱말 중 발행 책 3권 이상에 나오는 것(STEM §3.4) — 서버가 꾸러미 book_count 로 정한다. 다시 만나기 후보. 옛 행에는 없다. */
  metReview?: string[]
  /** 책 끝 화면을 지난 시각(ISO, 서버 시계) — 되먹임 `finishedShare`. 옛 행에는 없다. */
  endedAt?: string | null
  /** 이미 끝까지 읽은 책을 내 책장에서 다시 연 읽기(서버가 앞선 기록으로 판정). 처음 만나는 것이 아니므로 스스로 근거·계단에 넣지 않는다. 옛 행에는 없다. */
  reread?: boolean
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

/**
 * 이끎 책의 성장 근거(A7) — 짚기 첫 응답 하나 = 그 섬 계단의 과제 하나(섬 1~2 듣기, 섬 3부터 읽기).
 * 말 한마디는 기기 인식기가 처음에 알아들은(heard) 것만 말하기 근거. 어림·이끈 이·보호자 참여는 넣지 않는다(부모 없이도 같은 성장).
 * 섬을 모르는 옛 기록은 세지 않는다(모르는 것을 추측하지 않는다).
 */
/** 서버: 클라이언트가 보낸 미리 만난 낱말 가운데 그 꾸러미 premeet 에 있는 것만 받아 기존 값에 더한다. 받을 것이 없으면 null. */
export function acceptMet(sent: unknown, allowed: readonly string[], existing: readonly string[] | undefined): string[] | null {
  if (!Array.isArray(sent)) return null
  const ok = new Set(allowed.map(word => word.toLowerCase()))
  const met = sent.filter((word): word is string => typeof word === 'string').map(word => word.toLowerCase()).filter(word => ok.has(word))
  return met.length ? [...new Set([...(existing ?? []), ...met])] : null
}

/** 서버: 미리 만난 낱말 중 꾸러미 book_count 가 min 이상인 것만(모르는 수는 넣지 않는다). */
export function metForReview(met: readonly string[], bookCounts: Readonly<Record<string, number>>, min: number): string[] {
  return met.filter(word => (bookCounts[word] ?? 0) >= min)
}

/** 다시 만나기 후보로 정해진 미리 만난 낱말 → 처음 만난 시각(가장 이른 읽기). */
export function guideMetReview(rows: readonly GuideMomentsRow[]): Map<string, Date> {
  const out = new Map<string, Date>()
  for (const row of rows) for (const word of row.moments.metReview ?? []) {
    const at = new Date(row.readAt), key = word.toLowerCase()
    if (Number.isFinite(at.getTime()) && (!out.has(key) || at < out.get(key)!)) out.set(key, at)
  }
  return out
}

/** 다시 만나기 후보 낱말 → 처음 만난 책(가장 이른 읽기의 책). */
export function guideMetReviewBooks(rows: readonly GuideMomentsRow[]): Map<string, string> {
  const at = guideMetReview(rows), out = new Map<string, string>()
  for (const row of rows) for (const word of row.moments.metReview ?? []) {
    const key = word.toLowerCase()
    if (at.get(key)?.getTime() === new Date(row.readAt).getTime() && !out.has(key)) out.set(key, row.bookId)
  }
  return out
}

/** 미리 만난 낱말 전부(소문자·중복 없음) — 간격 복습 근거가 아니다(정답·오답이 없다). */
export function guideMetWords(rows: readonly GuideMomentsRow[]): string[] {
  return [...new Set(rows.flatMap(row => row.moments.met ?? []).map(word => word.toLowerCase()))]
}

/** 끝까지 읽은 읽기인가 — 끝 화면을 지났거나(endedAt) 부모에게 갈 한 줄이 생겼다(endedAt 전의 옛 행). */
export const finishedRead = (moments: GuideMomentsRecord): boolean => !!moments.endedAt || !!moments.laterLine

/** 읽은 책(N2) — 우편 목록이 아니라 책 읽기 기록에서. 최근 읽은 책부터, 중복 없음. rows 는 최근부터. */
export function finishedBookIds(rows: readonly GuideMomentsRow[]): string[] {
  return [...new Set(rows.filter(row => finishedRead(row.moments)).map(row => row.bookId))]
}

/** 이 읽기(readAt) 앞에 같은 책을 끝까지 읽은 기록이 있는가 — 있으면 다시 읽기 */
// 시각 비교를 하지 않는다 — readAt 은 클라이언트가 보내므로 과거 시각으로 판정을 피할 수 없게, 다른 읽기의 완독이 하나라도 있으면 다시 읽기다.
export function isReread(rows: readonly GuideMomentsRow[], bookId: string, readAt: string): boolean {
  return rows.some(row => row.bookId === bookId && row.readAt !== readAt && finishedRead(row.moments))
}

export function guideGrowthReceipts(rows: readonly GuideMomentsRow[]): GrowthReceipt[] {
  return rows.flatMap(row => {
    // 다시 읽기는 처음 만나는 과제가 아니다 — 스스로 근거·계단에 넣지 않는다(학습자 보완 「걷기에서 나온 고침」)
    if (row.moments.reread) return []
    const check = row.moments.check
    const island = check?.island
    if (!check || !Number.isInteger(island) || island! < 1 || island! > 6) return []
    const at = new Date(row.readAt)
    const base = { assisted: check.assisted, at, activityId: `guide:${row.bookId}:${row.readAt}`, independent: check.independent, unseen: check.unseen, stair: island! }
    const out: GrowthReceipt[] = [{ ...base, kind: island! <= 2 ? 'listen-find' : 'read-pick', correct: check.correct }]
    const dictation = row.moments.dictation
    // 받아쓰기는 다시 들은 횟수만 도움 판단에 쓴다(짚기 도움과 따로). 처음 보는 낱말 판단은 짚기와 같다.
    if (dictation) out.push({ ...base, kind: DICTATION_RECEIPT_KIND[dictation.kind], correct: dictation.correct, assisted: dictation.assisted, independent: !dictation.assisted, activityId: `${base.activityId}:dictation` })
    if (row.moments.sayOne === 'heard') out.push({ ...base, kind: 'repeat', correct: null, heard: true, activityId: `${base.activityId}:say` })
    return out
  })
}
