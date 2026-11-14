// apps/web/src/lib/csat/map/v62/__tests__/node-line.test.ts
import { describe, expect, it } from 'vitest'

import { asIsMap } from '../../v4/as-is'
import { tasks } from '../../v4/definition'
import type { PastItemAnswer } from '../../v4/past-item-evidence'
import { MATERIAL_PENDING, nodeLine } from '../node-line'

const AT = '2026-11-14T03:00:00.000Z'
let n = 0
const ans = (itemRef: string, typeId: string, isCorrect: boolean, day: number): PastItemAnswer =>
  ({ itemRef, typeId, isCorrect, answeredAt: `2026-11-${String(day).padStart(2, '0')}T01:00:00Z`, passageKey: `p${++n}`, source: 'item_answer' })
const map = (pastItems: PastItemAnswer[] = []) => asIsMap({ asOf: AT, sessions: [], axisProxy: null, checks: [], attempts: [], pastItems })

describe('관계도 노드 한 줄', () => {
  it('기출 풀이가 상태를 정하면 내 기록 수와 「기출 풀이 기준」을 붙인다', () => {
    const m = map([ans('2024#22', 'R-GIST', true, 1), ans('2024#23', 'R-TOPIC', false, 2), ans('2024#24', 'R-TITLE', false, 3)])
    const l = nodeLine('r.central_meaning', m, '이 조건에서 보완 필요')
    expect(l.text).toBe('이 조건에서 보완 필요 · 내 기록 3문항 중 1 맞음 · 기출 풀이 기준')
    expect(l.short).toBe('3문항 중 1 맞음')
  })
  it('기록이 없어도 풀 문항이 있는 항목은 기본 말 그대로', () => {
    const l = nodeLine('e.evidence_location', map(), '아직 푼 문항이 없어요')
    expect(l).toMatchObject({ text: '아직 푼 문항이 없어요', record: null, source: null })
  })
  it('기록을 만들 문항이 없는 항목은 숨기지 않고 「자료 준비 중」', () => {
    const m = map()
    for (const id of ['v.multiword', 'v.semantic_relation', 's.sentence_core', 's.chunk_boundary', 's.attachment', 's.structural_relation', 'e.task_demand']) {
      expect(nodeLine(id, m, '아직 푼 문항이 없어요').text, id).toBe(MATERIAL_PENDING)
    }
  })
  it('통합 관찰 항목은 구성 항목의 기록을 모아 요약한다(새 판정 아님)', () => {
    const m = map([ans('2024#22', 'R-GIST', true, 1), ans('2024#21', 'R-IMPLY', true, 2)])
    const l = nodeLine('r.o.global_meaning_model', m, '아직 푼 문항이 없어요')
    expect(l.parts?.withRecord).toBe(2)
    expect(l.text).toBe(`구성 항목 ${l.parts?.total}개 중 2개에 내 기록`)
    expect(l.short).toBe(`구성 ${l.parts?.total}개 중 2개 기록`)
    expect(m.tasks['r.o.global_meaning_model'].status).toBe('unmeasured')
  })
  it('다른 모듈 수행량은 덧붙이기만 — 상태 · 근거 출처를 바꾸지 않는다', () => {
    const effort = { vocabReviews: 12, syntax: { items: 5, correct: 3 } }
    const v1 = nodeLine('v.core_meaning', map(), '아직 푼 문항이 없어요', effort)
    expect(v1).toMatchObject({ state: MATERIAL_PENDING, source: null, record: null, short: '단어 복습 12회' })
    expect(v1.text).toBe('자료 준비 중 · 단어 복습 12회(수행량)')
    expect(nodeLine('r.relation', map(), '아직 푼 문항이 없어요', effort).text).toBe('아직 푼 문항이 없어요 · 구문 연습 5문항 중 3 맞음')
    expect(nodeLine('r.central_meaning', map(), '아직 푼 문항이 없어요', effort).text).toBe('아직 푼 문항이 없어요')
    expect(nodeLine('v.core_meaning', map(), 'x', { vocabReviews: 0, syntax: { items: 0, correct: 0 } }).text).toBe(MATERIAL_PENDING)
  })
  it('보류 항목은 기본 말 그대로', () => {
    expect(nodeLine('l.sound', map(), '확인 활동 준비 중').text).toBe('확인 활동 준비 중')
  })
  it('보류가 아닌 21개 모두 한 줄이 나온다 — 빈 줄 없음', () => {
    const m = map()
    const live = tasks().filter((t) => t.status !== 'hold')
    expect(live).toHaveLength(21)
    for (const t of live) expect(nodeLine(t.id, m, '아직 푼 문항이 없어요').text.length).toBeGreaterThan(0)
    expect(live.filter((t) => nodeLine(t.id, m, 'x').state === MATERIAL_PENDING).map((t) => t.display).sort()).toEqual(['E1', 'R3', 'R4', 'S1', 'S2', 'S3', 'S4', 'V1', 'V3', 'V4']) // 확인 과제 링크가 없는 입력 — 실제 지도에서는 확인 과제가 있는 항목(R3 · R4)이 빠진다
  })
})
