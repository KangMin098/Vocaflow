// apps/web/src/lib/csat/map/v5/explain.ts
//
// 문항별 설명(정본 §2-3) — 기출분석의 「오답 따라가기」(미니 문항 · 단서 뒤 다시 고르기) 결과를 학습지도의 안내로 가져온다. 순수 함수.
//   · 읽기는 트랙 A 의 읽기 함수(`foldFollowups` · `parseItemAnswerResponse`)를 거친다 — 저장 모양을 여기서 다시 해석하지 않는다
//   · **응답지에서 온 오답만** 안내의 근거로 쓴다: origin = 'exam' 이고, 그 회차(dxSession) · 문항 · 고른 오답(wrongChoice)이 입력한 응답지와 맞아야 한다
//   · 건너뛴 것은 「모름」 이다 — 틀린 것으로 세지 않고 설명도 만들지 않는다. 그 종류의 미니 문항이 없었던 것도 틀린 것이 아니다
//   · 이것은 **그 문항에서 확인된 사실**이다. 학습자 경향(여러 문항에 걸친 후보)은 여기서 만들지 않는다. 칸 상태에도 넣지 않는다
//   · 응답지의 sure 는 「표시 없음」 이다(확실로 읽지 않는다 — diagnosis/response-mark)

import { ITEM_ANSWER_TASK_KEY, parseItemAnswerResponse } from '../../attempts/item-answer'
import { CAUSE_PROBE_TASK_KEY, CAUSE_RETRY_TASK_KEY, foldFollowups, type CauseAttemptRow, type FollowupResult } from '../../cause-probe/availability'
import { sheetMarkOf, type SheetMark } from '../../diagnosis/response-mark'
import type { CellId } from './definition'

/** learning_task_attempts 의 한 행(item-answer · cause-probe · cause-retry — 필요한 칸만) */
export interface FollowupAttemptRow extends CauseAttemptRow { client_mutation_id: string | null }
/** 입력한 응답지의 오답 한 문항 — 설명을 묶을 자리 */
export interface SheetWrong { sessionId: string; itemId: string; chosen: number; cell: CellId | null; takenAt: string }

type MiniKind = keyof FollowupResult['minis']
export const MINI_LABEL: Record<MiniKind, string> = { stem: '발문 확인', vocab: '낱말 뜻 확인', sentence: '문장 뜻 확인', ref: '지칭 확인', contrast: '선지 대조' } as Record<MiniKind, string>
const MINI_ORDER = ['stem', 'vocab', 'sentence', 'ref', 'contrast'] as MiniKind[]

/** 문항별 설명 한 건 — 트랙 A 의 FollowupResult 모양 그대로 + 학습지도에서 붙인 자리(칸 · 문항 번호)와 화면 문장 */
export interface ItemExplanation extends Omit<FollowupResult, 'confidence'> {
  examId: string
  no: number
  cell: CellId | null
  /** 응답지의 표시 — 없으면 null(「표시 없음」 · 확실이 아니다) */
  mark: SheetMark | null
  /** 이 문항에서 확인된 사실(화면에 그대로) */
  says: string[]
}

/** 설명 한 건의 화면 문장 — 사실만. 미니 문항 정오 + 몇 번째 단서 뒤에 다시 골라 맞혔는가(1 = 단서 없이) */
export function explanationSays(f: Pick<FollowupResult, 'minis' | 'solvedAtStep' | 'lastRetryStep'>): string[] {
  const out: string[] = []
  const kinds = MINI_ORDER.filter((k) => f.minis[k] !== undefined)
  const missed = kinds.filter((k) => f.minis[k]!.ok === false).map((k) => MINI_LABEL[k])
  const got = kinds.filter((k) => f.minis[k]!.ok === true).map((k) => MINI_LABEL[k])
  if (missed.length) out.push(`${missed.join(' · ')}에서 놓쳤어요`)
  if (got.length) out.push(`${got.join(' · ')}에서는 맞혔어요`)
  if (f.lastRetryStep >= 1) {
    if (f.solvedAtStep === 1) out.push('단서 없이 다시 골라 맞혔어요')
    else if (f.solvedAtStep !== null) out.push(`단서 ${f.solvedAtStep - 1}개 뒤에 맞혔어요`)
    else out.push(f.lastRetryStep === 1 ? '단서 없이 다시 골랐지만 맞지 않았어요' : `단서 ${f.lastRetryStep - 1}개까지 보고 다시 골랐지만 맞지 않았어요`)
  }
  return out
}

/**
 * 그 학습자의 판단 · 후속 확인 행 → 응답지 오답에 묶인 문항별 설명.
 * rows = item-answer · cause-probe · cause-retry 행(다른 과제 키는 무시한다). wrongs = 입력한 응답지의 오답.
 */
export function explanationsOf(rows: readonly FollowupAttemptRow[], wrongs: readonly SheetWrong[]): ItemExplanation[] {
  const answered: { itemRef: string; mutationId: string; wrongChoice: number; confidence: SheetMark | null; dx: string; at: string }[] = []
  for (const r of rows) {
    if (r.task_key !== ITEM_ANSWER_TASK_KEY || r.is_correct !== false || !r.item_ref || !r.client_mutation_id) continue
    const resp = parseItemAnswerResponse(r.response)
    // 분석 화면 안의 판단(app)은 시험 결과가 아니다 — 안내의 근거로 쓰지 않는다
    if (!resp || resp.origin !== 'exam' || !resp.dxSession) continue
    answered.push({ itemRef: r.item_ref, mutationId: r.client_mutation_id, wrongChoice: resp.choice, confidence: sheetMarkOf(resp.confidence), dx: resp.dxSession, at: r.answered_at })
  }
  const cause = rows.filter((r) => r.task_key === CAUSE_PROBE_TASK_KEY || r.task_key === CAUSE_RETRY_TASK_KEY)
  const folded = foldFollowups(cause, answered)
  const bySheet = new Map(wrongs.map((w) => [`${w.sessionId}|${w.itemId}|${w.chosen}`, w]))
  const seen = new Set<string>()
  const out: ItemExplanation[] = []
  // 같은 응답지 오답에 판단이 둘이면 먼저 한 것만(첫 판단)
  const order = folded.map((f, i) => ({ f, a: answered[i] })).sort((x, y) => x.a.at.localeCompare(y.a.at))
  for (const { f, a } of order) {
    if (f.skipped) continue // 건너뜀 = 모름
    if (f.origin !== null && f.origin !== 'exam') continue
    const key = `${a.dx}|${f.itemRef}|${f.wrongChoice}`
    const sheet = bySheet.get(key)
    if (!sheet || seen.has(key)) continue // 회차 · 문항 · 고른 오답이 응답지와 맞지 않으면 묶지 않는다
    const says = explanationSays(f)
    if (says.length === 0) continue
    seen.add(key)
    const [examId, no] = f.itemRef.split('#')
    out.push({ itemRef: f.itemRef, wrongChoice: f.wrongChoice, minis: f.minis, solvedAtStep: f.solvedAtStep, lastRetryStep: f.lastRetryStep, skipped: false, takenAt: f.takenAt, enteredAt: f.enteredAt, origin: 'exam', dxSession: a.dx, sourceTakenAt: f.sourceTakenAt ?? sheet.takenAt, examId, no: Number(no), cell: sheet.cell, mark: a.confidence, says })
  }
  return out.sort((x, y) => (y.sourceTakenAt ?? '').localeCompare(x.sourceTakenAt ?? '') || x.no - y.no)
}
