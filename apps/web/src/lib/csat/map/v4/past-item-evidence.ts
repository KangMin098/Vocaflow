// apps/web/src/lib/csat/map/v4/past-item-evidence.ts
//
// 기출 풀이 근거 — 기출 문항의 독립 풀이를 유형 → 항목 대응표(2026-11-14 승인 · definition.evidenceTaskOfType)로 항목에 모아
// 기존 직접 확인 판정(skill-diagnosis)을 **그대로 호출**해 상태를 낸다. 순수 함수(DB · 시계 없음 — 기준 시점 주입).
//
// 무엇이 근거인가(호출자가 이미 걸러서 준다): 해설 · 정답을 보기 전의 독립 첫 풀이(`item-answer`)와 본인이 입력한 시험 답안의 문항 정오.
//   건너뛴 열람 · 합성 계정 · 보류 시험 · 다시 푼 기출 · 입력 신뢰도 미달 기록은 여기 오지 않는다.
// 세는 법:
//   · 한 문항은 가장 이른 풀이 하나. 같은 지문의 문항들은 하나로 센다(가장 이른 것).
//   · 그 항목의 **최근 6문항**(RECENT_WINDOW · 지문 중복 제거 뒤 이른 순의 마지막 6개 — 같은 시각에 푼 문항은 한 자리에서 푼 것이라
//     함께 넣는다) 안에서 서로 다른 지문 2문항 이상이 막혔을 때 = 확인된 학습 요구(2026-11-14 사용자 결정). 창 밖의 막힌 문항은 기록 수에만 남는다.
//   · 그 **뒤에** 처음 푼 문항의 2연속 정답 = 해소(skill-diagnosis 의 기한 · 다른 날 규칙 그대로).
//   · 막힌 문항이 1개뿐이면 불확실(uncertain) — 요구로 확정하지 않는다.
// skill-diagnosis 는 「처음 두 문항이 연달아 막혔을 때」만 확정한다(작은 확인 묶음용 규칙). 기출 풀이는 문항이 많고 한 회차의 답안은
// 시각이 같아 순서가 없으므로, 창 안에서 두 번째로 막힌 시각 T 까지의 **맞힌 풀이는 판정에 넣지 않고** 막힌 두 문항과 T 뒤의 풀이만 넘긴다.
// 같은 회차(같은 시각)의 맞힌 문항은 「그 뒤」가 아니므로 해소 근거가 되지 않는다.
// 보조 항목으로는 세지 않는다. 확인 과제 결과가 있으면 그쪽이 우선한다(as-is.ts).

import { reachPolicyOf, skillDiagnosis, type SkillAttempt, type SkillStatus } from '../skill-diagnosis'

import { evidenceTaskOfType, type TaskId } from './definition'

export const PAST_ITEM_TASK_KEY = 'item-answer'
/** 재평가용으로 남겨 둘 최근 평가원 회차 수 — 시작 묶음 · 재확인 · 적용 · 다음 행동에 쓰지 않는다 */
export const RESERVED_RECENT_EXAMS = 2
/** 항목마다 「다음 행동」으로 내밀 안 본 기출 문항 수 */
export const PAST_TARGETS_PER_TASK = 2
/** 한 회차에서 (모든 항목을 합쳐) 내밀 문항 수 — 묶음마다 같은 회차 문항을 열어 그 회차가 통째로 「본 것」이 되지 않게 */
export const PAST_TARGETS_PER_EXAM = 2

export interface PastItemTarget { itemRef: string; label: string }

/**
 * 항목별로 아직 안 본 기출 문항(순수) — 그 항목에 귀속되는 유형의 문항을 최근 회차부터. 후보는 호출자가 평가원 · 공개 가능 ·
 * 보류 아님 · 판단 먼저 대상으로 좁혀 준다. 남겨 둘 회차 · 이미 본 문항은 뺀다. 한 회차에서는 항목당 한 문항, 모든 항목을 합쳐
 * PAST_TARGETS_PER_EXAM 문항까지. 항목마다 첫 문항을 먼저 채운 뒤 둘째 문항을 채운다(한 항목이 최근 회차를 독차지하지 않게).
 */
export function unseenTargetsByTask(
  candidates: readonly { itemRef: string; examId: string; typeId: string | null; held: number; label: string }[],
  seen: ReadonlySet<string>,
  reservedExamIds: ReadonlySet<string>,
): Record<string, PastItemTarget[]> {
  const out: Record<string, PastItemTarget[]> = {}
  const usedExam: Record<string, Set<string>> = {}
  const examTotal = new Map<string, number>()
  const pool = [...candidates].sort((a, b) => b.held - a.held || a.itemRef.localeCompare(b.itemRef))
  for (let round = 1; round <= PAST_TARGETS_PER_TASK; round++) {
    for (const c of pool) {
      const task = evidenceTaskOfType(c.typeId)
      if (!task || seen.has(c.itemRef) || reservedExamIds.has(c.examId)) continue
      const list = (out[task] ??= [])
      const exams = (usedExam[task] ??= new Set())
      if (list.length >= round || exams.has(c.examId) || (examTotal.get(c.examId) ?? 0) >= PAST_TARGETS_PER_EXAM) continue
      list.push({ itemRef: c.itemRef, label: c.label })
      exams.add(c.examId)
      examTotal.set(c.examId, (examTotal.get(c.examId) ?? 0) + 1)
    }
  }
  for (const k of Object.keys(out)) if (out[k].length === 0) delete out[k]
  return out
}

/** 확정을 판단하는 최근 문항 수 — 오래전에 막힌 문항만으로 지금의 요구를 확정하지 않는다 */
export const RECENT_WINDOW = 6

export interface PastItemAnswer {
  /** 문항 id(`2026#34`) */
  itemRef: string
  /** csat_items.type_id — 없으면 귀속하지 않는다 */
  typeId: string | null
  /** 지문 정체(같은 지문을 쓰는 문항은 같은 값). 모르면 null — 그 문항은 제 지문으로 센다 */
  passageKey: string | null
  isCorrect: boolean
  /** 풀이 시각(시험 답안은 그 기록의 입력 시각) */
  answeredAt: string
  /** item_answer = 문항 화면의 독립 풀이 · exam_response = 입력한 시험 답안 */
  source: 'item_answer' | 'exam_response'
  /** 정답표 배점(모르면 생략 · null) — 「내가 잃은 배점」에만 쓴다 */
  points?: number | null
}

export interface PastItemEvidence {
  status: SkillStatus
  /** 판정에 센 풀이(문항 · 지문 중복 제거 뒤) */
  items: number
  correct: number
  wrong: number
  /** 최근 창 안에서 막힌 문항 수(확정 판단에 쓴 값) */
  recentWrong: number
  /** 내가 잃은 배점 — 최근 창 안에서 막힌 문항의 정답표 배점 합(배점을 모르는 문항은 0). 사실 값이며 점수 예측이 아니다 */
  lostPoints: number
  /** 최근 창 안에서 막힌 문항이 1개뿐 — 요구로 확정하지 않는다 */
  uncertain: boolean
  /** 정본이 약함 판정을 막은 항목(관찰 근거 내역만) — 상태는 늘 unverified, 기록 수만 쓴다 */
  observationOnly: boolean
  verifiedItems: string[]
  /** 확정 뒤 다시 막힌 문항 */
  wrongItems: string[]
  verifiedAt: string | null
  resolvedAt: string | null
  /** 센 문항(이른 순) — 화면의 「내 기록 n문항 중 m 맞음」과 문항 링크 */
  itemRefs: string[]
}

const t = (iso: string) => Date.parse(iso)

/** 그 항목에 귀속되는 풀이만, 기준 시점까지, 문항 · 지문마다 가장 이른 것 하나 */
export function pastItemsOfTask(task: TaskId, answers: readonly PastItemAnswer[], at: Date): PastItemAnswer[] {
  const cut = at.getTime()
  const mine = answers
    .filter((a) => evidenceTaskOfType(a.typeId) === task && Number.isFinite(t(a.answeredAt)) && t(a.answeredAt) <= cut)
    .sort((a, b) => t(a.answeredAt) - t(b.answeredAt) || a.itemRef.localeCompare(b.itemRef))
  const seenItem = new Set<string>()
  const seenPassage = new Set<string>()
  const out: PastItemAnswer[] = []
  for (const a of mine) {
    const passage = a.passageKey ?? `item:${a.itemRef}`
    if (seenItem.has(a.itemRef) || seenPassage.has(passage)) continue
    seenItem.add(a.itemRef)
    seenPassage.add(passage)
    out.push(a)
  }
  return out
}

const row = (a: PastItemAnswer): SkillAttempt => ({
  itemRef: a.itemRef,
  taskKey: PAST_ITEM_TASK_KEY,
  answeredAt: new Date(t(a.answeredAt)).toISOString(),
  userId: '',
  phase: 'practice',
  activity: 'theater',
  isCorrect: a.isCorrect,
  synthetic: false,
  helpLevel: 'independent',
  afterViewedFirst: false,
  afterExplanation: false,
  timingUncertain: false,
  // 독립 풀이 자격은 호출자(loadItemAnswers · 시험 답안 필터)가 이미 확인했다 — 판정 함수의 결속 검사를 통과하는 고정 값
  sessionId: PAST_ITEM_TASK_KEY,
  contentHash: PAST_ITEM_TASK_KEY,
  expectedContentHash: PAST_ITEM_TASK_KEY,
})

/** 한 항목의 기출 풀이 근거. 귀속되는 풀이가 없으면 null */
export function pastItemEvidence(task: TaskId, criterion: string, answers: readonly PastItemAnswer[], at: Date): PastItemEvidence | null {
  const mine = pastItemsOfTask(task, answers, at)
  if (mine.length === 0) return null
  const wrongs = mine.filter((a) => !a.isCorrect)
  // 최근 창 — 마지막 RECENT_WINDOW 개 + 그 경계와 같은 시각에 푼 문항(한 자리에서 푼 답안을 가르지 않는다)
  const edge = mine.length > RECENT_WINDOW ? t(mine[mine.length - RECENT_WINDOW].answeredAt) : Number.NEGATIVE_INFINITY
  const recentWrongs = wrongs.filter((a) => t(a.answeredAt) >= edge)
  const second = recentWrongs[1] ?? null
  // 창 안에서 두 번째로 막힌 시각까지의 맞힌 풀이는 넘기지 않는다(머리말). 창 안에서 2문항이 안 막혔으면 판정 함수에 막힌 풀이를 넘기지 않는다 —
  // 넘기면 창 밖의 옛 오답 두 개로 확정될 수 있다. 그 경우 상태는 unverified 이고 기록 수(wrong)에만 남는다.
  const fed = second ? [recentWrongs[0], second, ...mine.filter((a) => t(a.answeredAt) > t(second.answeredAt))] : mine.filter((a) => a.isCorrect)
  const targets = fed.map((a) => ({ itemRef: a.itemRef, taskKey: PAST_ITEM_TASK_KEY, passageKey: a.passageKey ?? `item:${a.itemRef}` }))
  // 항목의 도달 조건(코드북 criterion)을 그대로 따른다 — 관찰 제한 항목(E3 · R2: 「약함 판정 금지 · 관찰 근거 내역만」)은
  // 기출 풀이로도 요구를 확정하지 않고 기록 수만 남긴다. 서로 다른 지문 조건은 기출 풀이에 항상 건다.
  const policy = reachPolicyOf(criterion)
  const d = skillDiagnosis(targets, fed.map(row), at, { ...policy, distinctPassages: true })
  return {
    status: d.status,
    items: mine.length,
    correct: mine.length - wrongs.length,
    wrong: wrongs.length,
    recentWrong: recentWrongs.length,
    lostPoints: recentWrongs.reduce((s, a) => s + (a.points ?? 0), 0),
    uncertain: d.status === 'unverified' && recentWrongs.length === 1 && !policy.observationOnly,
    observationOnly: policy.observationOnly === true,
    verifiedItems: d.verifiedItems,
    wrongItems: d.check.wrongItems ?? [],
    verifiedAt: d.verifiedAt,
    resolvedAt: d.resolvedAt,
    itemRefs: mine.map((a) => a.itemRef),
  }
}
