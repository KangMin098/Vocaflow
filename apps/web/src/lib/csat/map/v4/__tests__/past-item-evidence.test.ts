// apps/web/src/lib/csat/map/v4/__tests__/past-item-evidence.test.ts
import { describe, expect, it } from 'vitest'

import { asIsMap, type AsIsInput } from '../as-is'
import { evidenceTaskOfType, evidenceTypesOfTask, relatedTasksOfType, taskOf } from '../definition'
import { pastItemEvidence, pastItemsOfTask, unseenTargetsByTask, type PastItemAnswer } from '../past-item-evidence'

const AT = new Date('2026-11-14T03:00:00.000Z')
const R5 = 'r.central_meaning'
const E2 = 'e.evidence_location'
const crit = (id: string) => taskOf(id).criterion
let n = 0
const ans = (itemRef: string, typeId: string | null, isCorrect: boolean, answeredAt: string, over: Partial<PastItemAnswer> = {}): PastItemAnswer =>
  ({ itemRef, typeId, isCorrect, answeredAt, passageKey: `p${++n}`, source: 'item_answer', ...over })

describe('유형 → 항목 대응(승인본)', () => {
  it('주 항목만 근거 귀속 — 빈칸 E2 · 요약문 R5 · 삽입 R2, 무관한 문장 · 심경은 귀속하지 않음', () => {
    expect(evidenceTaskOfType('R-BLANK')).toBe(E2)
    expect(evidenceTaskOfType('R-SUMMARY')).toBe(R5)
    expect(evidenceTaskOfType('R-INSERT')).toBe('r.relation')
    expect(evidenceTaskOfType('R-IRRELEVANT')).toBeNull()
    expect(evidenceTaskOfType('R-MOOD')).toBeNull()
    expect(evidenceTaskOfType('R-NEW')).toBeNull()
    expect(evidenceTaskOfType(null)).toBeNull()
  })
  it('보조 항목은 안내용 — 역방향 근거 유형에 들어가지 않는다', () => {
    expect(relatedTasksOfType('R-BLANK')).toEqual(['r.inference'])
    expect(evidenceTypesOfTask('r.inference')).toEqual(['R-IMPLY'])
  })
})

describe('기출 풀이 근거 판정', () => {
  it('서로 다른 지문에서 막힌 2문항 = 확인된 학습 요구(그 전에 맞힌 문항이 있어도)', () => {
    const e = pastItemEvidence(R5, crit(R5), [
      ans('2024#22', 'R-GIST', true, '2026-11-01T01:00:00Z'),
      ans('2024#23', 'R-TOPIC', false, '2026-11-02T01:00:00Z'),
      ans('2024#24', 'R-TITLE', false, '2026-11-03T01:00:00Z'),
    ], AT)
    expect(e).toMatchObject({ status: 'verified', items: 3, correct: 1, wrong: 2, uncertain: false })
    expect(e?.verifiedItems.sort()).toEqual(['2024#23', '2024#24'])
  })
  it('막힌 문항이 1개뿐이면 불확실 — 확정하지 않는다', () => {
    const e = pastItemEvidence(R5, crit(R5), [ans('2024#22', 'R-GIST', true, '2026-11-01T01:00:00Z'), ans('2024#23', 'R-TOPIC', false, '2026-11-02T01:00:00Z')], AT)
    expect(e).toMatchObject({ status: 'unverified', uncertain: true, wrong: 1 })
  })
  it('같은 지문의 2문항은 1로 센다 — 둘 다 막혀도 확정되지 않는다', () => {
    const e = pastItemEvidence(R5, crit(R5), [
      ans('2014A#24', 'R-GIST', false, '2026-11-01T01:00:00Z', { passageKey: 'same' }),
      ans('2014B#23', 'R-GIST', false, '2026-11-02T01:00:00Z', { passageKey: 'same' }),
    ], AT)
    expect(e).toMatchObject({ status: 'unverified', items: 1, wrong: 1, uncertain: true })
  })
  it('한 회차의 답안(같은 시각): 막힌 2문항이면 확정, 같은 회차의 맞힌 문항은 해소 근거가 아니다', () => {
    const at = '2026-11-05T02:00:00Z'
    const e = pastItemEvidence(E2, crit(E2), [31, 32, 33, 34].map((no) => ans(`2025#${no}`, 'R-BLANK', no <= 32, at, { source: 'exam_response' })), AT)
    expect(e).toMatchObject({ status: 'verified', items: 4, correct: 2, wrong: 2 })
  })
  it('확정 뒤 처음 푼 문항의 정답이 이어지면 다른 날 재확인 대기 → 해소(기존 규칙 그대로)', () => {
    const base = [
      ans('2024#31', 'R-BLANK', false, '2026-11-01T01:00:00Z'), ans('2024#32', 'R-BLANK', false, '2026-11-01T02:00:00Z'),
      ans('2023#31', 'R-BLANK', true, '2026-11-03T01:00:00Z'), ans('2023#32', 'R-BLANK', true, '2026-11-03T02:00:00Z'),
    ]
    expect(pastItemEvidence(E2, crit(E2), base, AT)?.status).toBe('pending_delayed')
    expect(pastItemEvidence(E2, crit(E2), [...base, ans('2022#31', 'R-BLANK', true, '2026-11-05T01:00:00Z')], AT)?.status).toBe('resolved')
  })
  it('최근 6문항 창: 한 회차 7문항 중 2 틀림 = 확정(같은 시각의 답안은 가르지 않는다)', () => {
    const at = '2026-11-05T02:00:00Z'
    const rows = [20, 22, 23, 24, 41, 40, 18].map((no, i) => ans(`2025#${no}`, 'R-GIST', i !== 0 && i !== 3, at, { source: 'exam_response' }))
    expect(pastItemEvidence(R5, crit(R5), rows, AT)).toMatchObject({ status: 'verified', items: 7, wrong: 2, recentWrong: 2 })
  })
  it('최근 6문항 창: 35문항 중 초반 2 틀림 = 확정 아님 — 창 밖의 막힌 문항은 기록 수에만', () => {
    const rows = Array.from({ length: 35 }, (_, i) => ans(`E${i}#22`, 'R-GIST', i >= 2, new Date(Date.parse('2026-09-01T01:00:00Z') + i * 86_400_000).toISOString()))
    expect(pastItemEvidence(R5, crit(R5), rows, AT)).toMatchObject({ status: 'unverified', items: 35, wrong: 2, recentWrong: 0, uncertain: false })
    expect(asIsMap({ asOf: AT.toISOString(), sessions: [], axisProxy: null, checks: [], attempts: [], pastItems: rows }).tasks[R5]).toMatchObject({ status: 'checking', reason: 'past_item_checking' })
  })
  it('최근 6문항 창: 창 안 1문항 + 창 밖 1문항 = 불확실', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ans(`F${i}#22`, 'R-GIST', i !== 0 && i !== 8, new Date(Date.parse('2026-10-01T01:00:00Z') + i * 86_400_000).toISOString()))
    expect(pastItemEvidence(R5, crit(R5), rows, AT)).toMatchObject({ status: 'unverified', wrong: 2, recentWrong: 1, uncertain: true })
  })
  it('내가 잃은 배점 = 최근 창 안에서 막힌 문항의 배점 합(창 밖 · 배점 모름은 0)', () => {
    const rows = Array.from({ length: 9 }, (_, i) => ans(`G${i}#31`, 'R-BLANK', ![0, 5, 7].includes(i), new Date(Date.parse('2026-10-01T01:00:00Z') + i * 86_400_000).toISOString(), { points: i === 7 ? null : 3 }))
    expect(pastItemEvidence(E2, crit(E2), rows, AT)).toMatchObject({ wrong: 3, recentWrong: 2, lostPoints: 3 })
  })
  it('관찰 제한 항목(E3 · R2)은 기출 풀이로도 요구를 확정하지 않는다 — 기록 수만', () => {
    const e = pastItemEvidence('e.option_correspondence', crit('e.option_correspondence'), [
      ans('2024#26', 'R-FACT', false, '2026-11-01T01:00:00Z'), ans('2024#27', 'R-NOTICE', false, '2026-11-02T01:00:00Z'), ans('2024#25', 'R-CHART', false, '2026-11-03T01:00:00Z'),
    ], AT)
    expect(e).toMatchObject({ status: 'unverified', observationOnly: true, uncertain: false, items: 3, wrong: 3 })
  })
  it('기준 시점 뒤의 풀이 · 귀속하지 않는 유형 · 보조 항목은 세지 않는다', () => {
    const rows = [ans('2024#35', 'R-IRRELEVANT', false, '2026-11-01T01:00:00Z'), ans('2024#19', 'R-MOOD', false, '2026-11-01T01:00:00Z'), ans('2024#31', 'R-BLANK', false, '2026-11-20T01:00:00Z'), ans('2024#32', 'R-BLANK', false, '2026-11-02T01:00:00Z')]
    expect(pastItemsOfTask(E2, rows, AT).map((a) => a.itemRef)).toEqual(['2024#32'])
    expect(pastItemEvidence('r.relation', crit('r.relation'), rows, AT)).toBeNull()
    expect(pastItemEvidence('r.inference', crit('r.inference'), rows, AT)).toBeNull()
  })
})

describe('As-Is 지도에 싣기', () => {
  const input = (pastItems?: PastItemAnswer[]): AsIsInput => ({ asOf: AT.toISOString(), sessions: [], axisProxy: null, checks: [], attempts: [], ...(pastItems ? { pastItems } : {}) })
  const twoWrong = [ans('2024#23', 'R-TOPIC', false, '2026-11-02T01:00:00Z'), ans('2024#24', 'R-TITLE', false, '2026-11-03T01:00:00Z')]
  it('입력이 없으면 기존 결과 그대로', () => {
    const m = asIsMap(input())
    expect(m.tasks[R5]).toMatchObject({ status: 'unmeasured', basis: 'none' })
    expect(m.tasks[R5].pastItems).toBeUndefined()
  })
  it('기출 풀이로 확정되면 출처가 「기출 풀이 기준」(past_item)으로 실린다', () => {
    const t = asIsMap(input(twoWrong)).tasks[R5]
    expect(t).toMatchObject({ status: 'verified_need', basis: 'past_item', reason: 'past_item_verified_need', check: null })
    expect(t.sources).toEqual([{ kind: 'past_items', count: 2 }])
  })
  it('확정 전에는 진행 중 — 이유 코드로 불확실 · 막힌 곳 없음을 가른다', () => {
    expect(asIsMap(input([twoWrong[0]])).tasks[R5]).toMatchObject({ status: 'checking', basis: 'past_item', reason: 'past_item_uncertain' })
    expect(asIsMap(input([ans('2024#22', 'R-GIST', true, '2026-11-01T01:00:00Z')])).tasks[R5]).toMatchObject({ status: 'checking', reason: 'past_item_no_block' })
  })
  it('확인 과제 결과가 있으면 그쪽이 우선 — 기출 풀이는 기록 수로만 남는다', () => {
    const attempt = (itemRef: string, isCorrect: boolean, answeredAt: string) => ({ itemRef, taskKey: 'claim-support', answeredAt, userId: 'u', phase: 'practice' as const, activity: 'theater', isCorrect, synthetic: false, helpLevel: 'independent', afterViewedFirst: false, afterExplanation: false, sessionId: 's', contentHash: 'h', expectedContentHash: 'h' })
    const m = asIsMap({
      ...input(twoWrong),
      checks: [{ taskKey: 'claim-support', items: ['c#1', 'c#2', 'c#3'] }],
      attempts: [attempt('c#1', true, '2026-11-04T01:00:00Z')],
    })
    expect(m.tasks[R5]).toMatchObject({ status: 'checking', basis: 'direct_check' })
    expect(m.tasks[R5].pastItems).toMatchObject({ status: 'verified', items: 2 })
  })
  it('보류 항목(듣기 · 실전)은 기출 풀이를 받지 않는다', () => {
    expect(asIsMap(input(twoWrong)).tasks['l.sound']).toMatchObject({ status: 'unmeasurable', basis: 'none' })
  })
})

describe('항목별 안 본 기출 문항', () => {
  const c = (itemRef: string, typeId: string | null, held: number) => ({ itemRef, examId: itemRef.split('#')[0], typeId, held, label: `${itemRef} 문항` })
  const pool = [c('2026#31', 'R-BLANK', 202511), c('2025#31', 'R-BLANK', 202411), c('2025#32', 'R-BLANK', 202411), c('2024#31', 'R-BLANK', 202311), c('2023#31', 'R-BLANK', 202211), c('2025#35', 'R-IRRELEVANT', 202411), c('2025#22', 'R-GIST', 202411), c('2025#19', null, 202411)]
  it('귀속 유형의 문항을 최근 회차부터 2개 — 남겨 둘 회차 · 이미 본 문항 · 한 회차 두 문항은 뺀다', () => {
    const t = unseenTargetsByTask(pool, new Set(['2024#31']), new Set(['2026']))
    expect(t[E2].map((x) => x.itemRef)).toEqual(['2025#31', '2023#31'])
    expect(t[R5].map((x) => x.itemRef)).toEqual(['2025#22'])
  })
  it('한 회차에서는 모든 항목을 합쳐 2문항까지 — 묶음마다 같은 회차를 열지 않는다', () => {
    const types = ['R-BLANK', 'R-GIST', 'R-ORDER', 'R-VOCAB', 'R-GRAMMAR', 'R-IMPLY']
    const many = ['2025', '2024', '2023', '2022'].flatMap((exam, e) => types.map((t, i) => c(`${exam}#${20 + i}`, t, 202411 - e * 100)))
    const t = unseenTargetsByTask(many, new Set(), new Set())
    const firsts = Object.values(t).map((list) => list[0].itemRef.split('#')[0])
    const perExam = new Map<string, number>()
    for (const x of Object.values(t).flat()) perExam.set(x.itemRef.split('#')[0], (perExam.get(x.itemRef.split('#')[0]) ?? 0) + 1)
    expect(Math.max(...perExam.values())).toBeLessThanOrEqual(2)
    expect(new Set(firsts).size).toBeGreaterThanOrEqual(3)
    expect(Object.keys(t)).toHaveLength(6)
  })
  it('귀속하지 않는 유형 · 유형 없는 문항은 어느 항목에도 들어가지 않는다', () => {
    const t = unseenTargetsByTask(pool, new Set(), new Set())
    expect(Object.values(t).flat().map((x) => x.itemRef)).not.toContain('2025#35')
    expect(Object.values(t).flat().map((x) => x.itemRef)).not.toContain('2025#19')
  })
})
