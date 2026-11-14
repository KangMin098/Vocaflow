// apps/web/src/lib/csat/diagnosis/engine/exam-summary.ts
//
// 시험 한 회의 요약(순수 — DB · 시계를 모른다). 설계 B1 §3-2 · 공통 계약 §6.
//   · 잃은 점수: 듣기 / 독해 유형군별 배점 합(정답표 배점 그대로 — 추정 없음)
//   · 틀린 문항 순서: 목표 기준 「맞혀야 했던 문항」(map/target splitMust) 먼저, 그 안에서 응시자 정답률 높은 순
//   · 듣기 번호별 표: 번호 · 배점 · 고른 답 · 정오
// 응시자 정답률(csat_item_response_stats)은 **정렬에만** 쓴다. 이 모듈의 반환값에는 정답률 숫자가 없다 —
// 화면으로 가는 값은 순서와 「맞혀야 했던 문항」 여부뿐이다.

import { splitMust, type RefItem } from '../../map/target'

export type TypeGroup = 'listening' | 'gist' | 'inference' | 'flow' | 'detail' | 'language' | 'summary' | 'unknown'

export const TYPE_GROUP_LABEL: Record<TypeGroup, string> = {
  listening: '듣기',
  gist: '중심 내용(목적 · 주장 · 요지 · 주제 · 제목 · 심경)',
  inference: '추론(빈칸 · 함축 의미)',
  flow: '글의 흐름(순서 · 삽입 · 무관한 문장 · 지칭)',
  detail: '세부 정보(내용 일치 · 도표 · 안내문)',
  language: '어휘 · 어법',
  summary: '요약문',
  unknown: '유형 정보 없음',
}
export const TYPE_GROUP_ORDER: readonly TypeGroup[] = ['listening', 'gist', 'inference', 'flow', 'detail', 'language', 'summary', 'unknown']

const GROUP_OF: Record<string, TypeGroup> = {
  'R-PURPOSE': 'gist', 'R-MOOD': 'gist', 'R-CLAIM': 'gist', 'R-GIST': 'gist', 'R-TOPIC': 'gist', 'R-TITLE': 'gist', 'X-TITLE': 'gist',
  'R-IMPLY': 'inference', 'R-BLANK': 'inference', 'R-BLANK2': 'inference', 'X-BLANK': 'inference', 'X-BLANK2': 'inference',
  'R-ORDER': 'flow', 'R-INSERT': 'flow', 'R-IRRELEVANT': 'flow', 'X-ORDER': 'flow', 'R-REFER': 'flow', 'X-REFER': 'flow',
  'R-FACT': 'detail', 'R-NOTICE': 'detail', 'R-CHART': 'detail', 'X-FACT': 'detail',
  'R-VOCAB': 'language', 'R-GRAMMAR': 'language', 'X-VOCAB': 'language',
  'R-SUMMARY': 'summary',
}

/** 듣기는 번호(1~17)로, 독해는 유형 id 로. 모르는 유형은 unknown(다른 군에 섞지 않는다) */
export function groupOf(no: number, typeId: string | null): TypeGroup {
  if (no <= 17) return 'listening'
  return (typeId && GROUP_OF[typeId]) || 'unknown'
}

export interface SummaryAnswer {
  no: number
  correct: boolean
  chosen: number | null
  /** 독해 문항 유형(csat_items.type_id). 듣기 · 유형 없는 문항은 null */
  typeId: string | null
  /** 정답표 배점. 정답표에 없는 번호는 null */
  points: number | null
}

export interface LostGroup {
  group: TypeGroup
  /** 이 군의 문항 수 · 틀린 수 */
  items: number
  wrong: number
  /** 이 군의 배점 합 · 잃은 배점 */
  points: number
  lost: number
}

export interface LostSummary {
  groups: LostGroup[]
  listeningLost: number
  readingLost: number
  /** 배점을 모르는 틀린 문항 수(잃은 점수 합에 들어가지 못했다) */
  wrongWithoutPoints: number
}

export function lostByGroup(answers: readonly SummaryAnswer[]): LostSummary {
  const acc = new Map<TypeGroup, LostGroup>()
  let wrongWithoutPoints = 0
  for (const a of answers) {
    const group = groupOf(a.no, a.typeId)
    const g = acc.get(group) ?? { group, items: 0, wrong: 0, points: 0, lost: 0 }
    g.items += 1
    g.points += a.points ?? 0
    if (!a.correct) {
      g.wrong += 1
      if (a.points === null) wrongWithoutPoints += 1
      else g.lost += a.points
    }
    acc.set(group, g)
  }
  const groups = TYPE_GROUP_ORDER.flatMap((k) => (acc.has(k) ? [acc.get(k) as LostGroup] : []))
  const listeningLost = acc.get('listening')?.lost ?? 0
  return { groups, listeningLost, readingLost: groups.reduce((s, g) => s + g.lost, 0) - listeningLost, wrongWithoutPoints }
}

export interface WrongOrder {
  /** 틀린 문항 번호 — 먼저 볼 순서 */
  order: number[]
  /** 목표 기준 「맞혀야 했던 문항」 번호. 목표가 없거나 계산할 수 없으면 null */
  must: number[] | null
  /** 정답률 자료가 있어 순서에 반영된 틀린 문항 수 */
  rated: number
}

/**
 * 틀린 문항을 먼저 볼 순서로. `correctRate` 는 번호 → 응시자 정답률(0~1, 서버 전용 조회).
 * 목표 점수가 있고 정답표가 45문항 · 배점 합 100 이면 기존 splitMust 로 「맞혀야 했던 문항」을 먼저 둔다(오답률 = 1 − 정답률).
 * 그 안에서는 정답률 높은 순(남들은 맞히는데 나는 틀린 것), 정답률 없는 문항은 뒤, 마지막은 번호 순.
 */
export function orderWrongs(
  answers: readonly SummaryAnswer[],
  correctRate: ReadonlyMap<number, number>,
  goal: number | null,
  examId: string,
): WrongOrder {
  const wrong = answers.filter((a) => !a.correct)
  const keyed = answers.filter((a) => a.points !== null)
  const eligible = goal !== null && keyed.length === 45 && keyed.reduce((s, a) => s + (a.points as number), 0) === 100
  let mustSet: Set<number> | null = null
  if (eligible) {
    const ref: RefItem[] = keyed.map((a) => ({ examId, no: a.no, points: a.points as number, errorRate: correctRate.has(a.no) ? 1 - (correctRate.get(a.no) as number) : null }))
    const split = splitMust(ref, goal as number)
    mustSet = new Set(ref.filter((r) => split.must.has(`${r.examId}#${r.no}`)).map((r) => r.no))
  }
  const rank = (no: number) => (mustSet === null ? 0 : mustSet.has(no) ? 0 : 1)
  const order = [...wrong]
    .sort((a, b) => {
      const ra = correctRate.get(a.no)
      const rb = correctRate.get(b.no)
      return rank(a.no) - rank(b.no)
        || (ra === undefined ? 1 : 0) - (rb === undefined ? 1 : 0)
        || (rb ?? 0) - (ra ?? 0)
        || a.no - b.no
    })
    .map((a) => a.no)
  return {
    order,
    must: mustSet === null ? null : wrong.filter((a) => (mustSet as Set<number>).has(a.no)).map((a) => a.no),
    rated: wrong.filter((a) => correctRate.has(a.no)).length,
  }
}

export interface ListeningRow {
  no: number
  points: number | null
  chosen: number | null
  correct: boolean
}

/** 듣기 1~17 번호별 표 — 번호 순 */
export function listeningRows(answers: readonly SummaryAnswer[]): ListeningRow[] {
  return answers.filter((a) => a.no <= 17).sort((a, b) => a.no - b.no).map((a) => ({ no: a.no, points: a.points, chosen: a.chosen, correct: a.correct }))
}

/** 화면으로 보내는 한 회 요약 — 정답률 숫자는 들어 있지 않다 */
export interface RecordSummary {
  lost: LostSummary
  wrong: WrongOrder
  listening: ListeningRow[]
  /** 순서 계산에 쓴 목표 점수(없으면 null) */
  goal: number | null
}

export function buildRecordSummary(answers: readonly SummaryAnswer[], correctRate: ReadonlyMap<number, number>, goal: number | null, examId: string): RecordSummary {
  return { lost: lostByGroup(answers), wrong: orderWrongs(answers, correctRate, goal, examId), listening: listeningRows(answers), goal }
}
