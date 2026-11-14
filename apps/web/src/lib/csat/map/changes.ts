// apps/web/src/lib/csat/map/changes.ts
//
// 달라진 것 — 재평가(이전 시험 → 이번 시험)와 다시 확인 · 적용 결과를 학습 항목별로 모은다(순수 · 설계 B1 §3-6 · B8).
// 새 판정을 하지 않는다: 이미 근거로 쓰는 기록(지도 조회의 기출 풀이 근거 = 입력한 시험 답안의 문항 정오 + 문항 화면의 독립 첫 풀이)을
// 유형 → 항목 대응표로 세기만 한다. 상태 · 순서 · 계획은 여기서 바뀌지 않는다(그것은 as-is · rank 가 같은 기록으로 한다).
//   · 「이전 → 이번」 = 실제 응시 기록 가운데 가장 최근 것과 그 바로 앞의 것. 항목마다 「n문항 중 m 맞음」을 나란히.
//     어느 한쪽이 MIN_COMPARE_ITEMS 문항 미만이면 「아직 판단하기 이릅니다」(시험 요약의 유형군 비교와 같은 기준).
//   · 다시 확인 = `?phase=delayed` 로 푼 독립 첫 풀이, 적용 = `?phase=transfer`. 항목별 문항 수와 맞힌 수.
// 숫자는 본인 기록의 문항 수와 원점수뿐이다. 비율 · 점수 예측 · 응시자 정답률은 없다. 시각은 읽지 않는다(기록의 순서만 쓴다).

import { MIN_COMPARE_ITEMS } from '../diagnosis/engine/exam-summary'

import { evidenceTaskOfType, type TaskId } from './v4/definition'

export interface Tally { items: number; correct: number }

/** 한 항목의 변화 재료 — 있는 것만 싣는다 */
export interface TaskChange {
  /** 이전 시험 → 이번 시험(두 기록 모두에 이 항목의 문항이 있을 때만) */
  exam?: { before: Tally; after: Tally; early: boolean }
  /** 다시 확인으로 푼 문항 */
  recheck?: Tally
  /** 다른 글에 적용으로 푼 문항 */
  apply?: Tally
}

export interface ExamPoint { label: string; takenAt: string; raw: number | null }

export interface MapChanges {
  /** 비교한 두 실제 응시 기록(없으면 null — 기록이 하나 이하) */
  exams: { prev: ExamPoint; latest: ExamPoint; samePaper: boolean } | null
  byTask: Record<string, TaskChange>
  recheck: Tally
  apply: Tally
}

export interface ChangeSession { id: string; examId: string; examLabel: string; takenAt: string; enteredAt: string; raw: number | null }
/** 지도 조회의 기출 풀이 근거 한 줄(PastItemAnswer 의 부분) */
export interface ChangeItem { itemRef: string; typeId: string | null; isCorrect: boolean; answeredAt: string; source: 'item_answer' | 'exam_response' }
/** 문항 화면의 독립 첫 풀이(ItemAnswer 의 부분) */
export interface ChangeAnswer { itemRef: string; phase: string; isCorrect: boolean }

const examOf = (itemRef: string) => itemRef.split('#')[0] ?? ''
const add = (t: Tally | undefined, ok: boolean): Tally => ({ items: (t?.items ?? 0) + 1, correct: (t?.correct ?? 0) + (ok ? 1 : 0) })

/** 대응표에 없는 유형 · 보류 항목은 세지 않는다(evidenceTaskOfType 이 보류를 뺀다) */
const taskOfType = (typeId: string | null): TaskId | null => evidenceTaskOfType(typeId)

/**
 * sessions = 지도에 쓰는 시험 기록(실제 응시 · 다시 푼 기출 등 섞여 있어도 된다), items = 근거로 인정된 풀이.
 * 시험 답안이 근거 목록에 든 기록만 비교에 쓴다(보류 시험 · 입력 신뢰도 미달 · 다시 푼 기출은 호출자가 이미 근거에서 뺐다).
 */
export function mapChangesOf(input: { sessions: readonly ChangeSession[]; items: readonly ChangeItem[]; answers: readonly ChangeAnswer[] }): MapChanges {
  const typeOfItem = new Map<string, string | null>()
  for (const i of input.items) if (!typeOfItem.has(i.itemRef)) typeOfItem.set(i.itemRef, i.typeId)

  // 기록별 시험 답안 — 같은 시험지를 두 번 넣은 경우는 입력 시각으로 가른다
  const rowsOf = (s: ChangeSession) => input.items.filter((i) => i.source === 'exam_response' && examOf(i.itemRef) === s.examId && i.answeredAt === s.enteredAt)
  const used = input.sessions
    .map((s) => ({ s, rows: rowsOf(s) }))
    .filter((x) => x.rows.length > 0)
    .sort((a, b) => a.s.takenAt.localeCompare(b.s.takenAt) || a.s.enteredAt.localeCompare(b.s.enteredAt) || a.s.id.localeCompare(b.s.id))
  const latest = used.at(-1) ?? null
  const prev = used.at(-2) ?? null

  const byTask: Record<string, TaskChange> = {}
  let exams: MapChanges['exams'] = null
  if (latest && prev) {
    const point = (s: ChangeSession): ExamPoint => ({ label: s.examLabel, takenAt: s.takenAt, raw: s.raw })
    exams = { prev: point(prev.s), latest: point(latest.s), samePaper: prev.s.examId === latest.s.examId }
    const tally = (rows: readonly ChangeItem[]) => {
      const out = new Map<TaskId, Tally>()
      for (const r of rows) {
        const task = taskOfType(r.typeId)
        if (task) out.set(task, add(out.get(task), r.isCorrect))
      }
      return out
    }
    const before = tally(prev.rows)
    const after = tally(latest.rows)
    for (const [task, b] of before) {
      const a = after.get(task)
      if (a) byTask[task] = { exam: { before: b, after: a, early: b.items < MIN_COMPARE_ITEMS || a.items < MIN_COMPARE_ITEMS } }
    }
  }

  let recheck: Tally = { items: 0, correct: 0 }
  let apply: Tally = { items: 0, correct: 0 }
  for (const a of input.answers) {
    if (a.phase !== 'delayed' && a.phase !== 'transfer') continue
    const key = a.phase === 'delayed' ? 'recheck' : 'apply'
    if (key === 'recheck') recheck = add(recheck, a.isCorrect)
    else apply = add(apply, a.isCorrect)
    const task = taskOfType(typeOfItem.get(a.itemRef) ?? null)
    if (!task) continue
    byTask[task] = { ...byTask[task], [key]: add(byTask[task]?.[key], a.isCorrect) }
  }
  return { exams, byTask, recheck, apply }
}

export const hasChanges = (c: MapChanges | null | undefined): boolean => !!c && (c.exams !== null || c.recheck.items > 0 || c.apply.items > 0)

/** 노드 · 상세에 덧붙이는 글 조각(있는 것만) */
export function changeBits(c: TaskChange | null | undefined): string[] {
  if (!c) return []
  const bits: string[] = []
  if (c.exam) bits.push(`이전 시험 ${c.exam.before.items}문항 중 ${c.exam.before.correct} → 이번 시험 ${c.exam.after.items}문항 중 ${c.exam.after.correct} 맞음${c.exam.early ? '(아직 판단하기 이릅니다)' : ''}`)
  if (c.recheck) bits.push(`다시 확인 ${c.recheck.items}문항 중 ${c.recheck.correct} 맞음`)
  if (c.apply) bits.push(`다른 글 적용 ${c.apply.items}문항 중 ${c.apply.correct} 맞음`)
  return bits
}

/** 재평가용으로 남겨 둔 회차 가운데 아직 손대지 않은 것 하나 — 오래된 회차부터 내밀어 최근 회차를 남긴다(순수) */
export function pickReassessExam(
  reserved: readonly { id: string; label: string; held: number }[],
  takenExamIds: ReadonlySet<string>,
  seenItemRefs: Iterable<string>,
): { id: string; label: string } | null {
  const touched = new Set<string>()
  for (const ref of seenItemRefs) touched.add(examOf(ref))
  const open = reserved.filter((e) => !takenExamIds.has(e.id) && !touched.has(e.id)).sort((a, b) => a.held - b.held || a.id.localeCompare(b.id))
  return open[0] ? { id: open[0].id, label: open[0].label } : null
}
