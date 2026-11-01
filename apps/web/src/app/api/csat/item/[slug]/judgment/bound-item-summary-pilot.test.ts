// apps/web/src/app/api/csat/item/[slug]/judgment/bound-item-summary-pilot.test.ts
//
// U02-SUMMARY-EXACT-PILOT-20261101 — R-SUMMARY 는 파일럿 한 문항(H1906G1#40) · 고정 판본 · 고정 공식 정답 집합 {2} 에서만 도구 문항을 만든다.
// 실 입력: lib/csat/judgment/fixtures/r-summary-pilot.input.json = 읽기 전용 dev SELECT 스냅숏(u02-summary-current-readonly-20261101.json) 그대로.
// 반례: 문항 · 유형 · 원문 해시 · units 판본 · units 해시 · 분석 판본 각각의 변경, 정답 2→3 을 일관되게 바꾸고 분석은 옛 v3(첫 DTO 전에 닫힘),
// 어긋난 옛 행(answer ≠ answers) · 복수 정답 행. 닫힌 응답에는 정답 값이 없다. 기존 ORDER 파일럿 · 다른 R-SUMMARY 는 그대로.
import { beforeEach, describe, expect, it, vi } from 'vitest'

import pilotInput from '@/lib/csat/judgment/fixtures/r-summary-pilot.input.json'
import orderInput from '@/lib/csat/judgment/fixtures/r-order-pilot.input.json'
import { leakedAnswerKeys } from '@/lib/csat/judgment/evidence'
import { parseChoices, summarySource } from '@/lib/csat/judgment/r-summary'

vi.mock('server-only', () => ({}))
const st = vi.hoisted(() => ({ lecture: false, held: false, calls: [] as string[] }))
vi.mock('@/lib/csat/lecture/store', () => ({ lectureMeta: () => (st.lecture ? { sec: 60, cues: 3 } : null) }))

import { loadBoundJudgmentItem } from './bound-item'

type Input = { item: Record<string, unknown> & { id: string }; units: Record<string, unknown>; inputHash: string; analyses: Array<Record<string, unknown>> }
const real = pilotInput as unknown as Input
const PILOT = 'H1906G1#40'
const V3 = { unitsVersion: 3, unitsHash: 'b327bacbc55987542a4d54f4079b2450bc87f20f6667944a2b51a995d9ef8c72', analysisVersion: 3 }

function db(src: Input, over: { item?: Record<string, unknown>; units?: Record<string, unknown> | null; inputHash?: string; analyses?: Array<Record<string, unknown>> } = {}) {
  const item = { ...src.item, ...(over.item ?? {}) }
  const q = (t: string, data: unknown) => {
    const chain: Record<string, unknown> = {}
    for (const k of ['select', 'eq', 'limit']) chain[k] = () => chain
    chain.then = (ok: (v: unknown) => unknown) => {
      st.calls.push(`from:${t}`)
      return Promise.resolve({ data, error: null }).then(ok)
    }
    return chain
  }
  const units = over.units === undefined ? { ...src.units, item_id: item.id } : over.units
  return {
    from: (t: string) => q(t, t === 'csat_items' ? [item] : over.analyses ?? src.analyses),
    rpc: async (fn: string) => {
      st.calls.push(`rpc:${fn}`)
      return fn === 'csat_ec_embargoed_items'
        ? { data: st.held ? [item.id] : [], error: null }
        : fn === 'csat_ec_embargoed_exams'
          ? { data: [], error: null }
          : fn === 'csat_current_units_many'
            ? { data: units ? [units] : [], error: null }
            : { data: over.inputHash ?? src.inputHash, error: null }
    },
  } as never
}
const load = (over: Parameters<typeof db>[1] = {}, id = PILOT, v: number | null = 3) => loadBoundJudgmentItem(db(real, over), id, v)
/** 결속(units · 분석)을 읽었는가 — 정답 고정 반례는 그 전에 닫혀야 한다 */
const readBinding = () => st.calls.some((c) => c === 'rpc:csat_current_units_many' || c === 'from:csat_item_analyses')

beforeEach(() => {
  st.lecture = false
  st.held = false
  st.calls = []
})

describe('파일럿 H1906G1#40 R-SUMMARY — 실 입력', () => {
  it('도구 문항을 만든다 — 고정 판본 · 10 단위 · 5 선지 · 요약 모델 성립 · 초기 DTO 에 정답 · 분석 없음', async () => {
    const out = await load()
    expect(out.item).not.toBeNull()
    const item = out.item!
    expect(item.typeId).toBe('R-SUMMARY')
    expect(item.version).toEqual(V3)
    expect(item.units).toHaveLength(10)
    expect(item.choices).toHaveLength(5)
    expect(summarySource(item.units).summary).not.toBeNull()
    expect(parseChoices(item.choices)).not.toBeNull()
    expect(leakedAnswerKeys(item)).toEqual([])
    expect(JSON.stringify(item)).not.toMatch(/"answer"|"answers"|answerHash|choice_analysis|answer_locus|design_intent|why_correct|verdict/)
    expect(JSON.stringify(item)).not.toContain('28fcf8f3')
  })
})

describe('판본 · 식별자 반례 — 하나라도 바뀌면 닫힌다', () => {
  it('다른 문항 id(같은 자료) → no_tool(결속을 읽지 않는다)', async () => {
    expect(await load({ item: { id: 'H1906G1#41', no: 41 } }, 'H1906G1#41')).toEqual({ item: null, reason: 'no_tool' })
    expect(readBinding()).toBe(false)
  })
  it('같은 id 인데 유형이 바뀜(R-ORDER · R-MOOD) → 결속을 읽기 전 닫힘', async () => {
    for (const type_id of ['R-ORDER', 'R-MOOD']) expect(await load({ item: { type_id } })).toEqual({ item: null, reason: 'pilot_version' })
    expect(readBinding()).toBe(false)
  })
  it('Root r1 반례: 같은 원문 · units v3 · 분석 v3 · 정답 2 에서 유형만 R-IRRELEVANT(전역 first) → 결속 · DTO 전에 닫힘', async () => {
    const out = await load({ item: { type_id: 'R-IRRELEVANT' } })
    expect(out).toEqual({ item: null, reason: 'pilot_version' })
    expect(readBinding()).toBe(false)
  })
  it('원문이 바뀜(원문 해시 불일치) → 닫힘', async () => {
    const out = await load({ item: { passage: `${String(real.item.passage)} ` }, units: null, inputHash: 'e'.repeat(64) })
    expect(out.item).toBeNull()
  })
  it('원문 해시만 바뀜(units 도 같은 새 해시) → pilot_version', async () => {
    const out = await load({ units: { ...real.units, item_id: PILOT, input_hash: 'e'.repeat(64) }, inputHash: 'e'.repeat(64) })
    expect(out.item).toBeNull()
  })
  it('units 판본이 바뀜(units_version 4 · 분석도 4 단위) → 닫힘', async () => {
    const units = { ...real.units, item_id: PILOT, units_version: 4 }
    const analyses = real.analyses.map((a) => ({ ...a, units_version: 4 }))
    expect((await load({ units, analyses })).item).toBeNull()
  })
  it('units 해시가 바뀜 → 닫힘', async () => {
    const units = { ...real.units, item_id: PILOT, units_hash: 'f'.repeat(64) }
    const analyses = real.analyses.map((a) => ({ ...a, units_hash: 'f'.repeat(64) }))
    expect((await load({ units, analyses })).item).toBeNull()
  })
  it('분석 판본이 바뀜(published v4 · 같은 단위) → pilot_version', async () => {
    const v4 = real.analyses.map((a) => ({ ...a, version: 4 }))
    expect(await load({ analyses: v4 }, PILOT, 4)).toEqual({ item: null, reason: 'pilot_version' })
  })
  it('극장 판본과 다름(expectedVersion 4) → 닫힘', async () => {
    expect((await load({}, PILOT, 4)).item).toBeNull()
  })
})

describe('공식 정답 집합 고정 {2} — 첫 DTO 전에 닫힌다(서버 전용)', () => {
  it('answer 2→3 · answers [3] 로 일관되게 바뀌고 분석은 옛 v3 그대로 → pilot_version · 결속을 읽기 전 · 응답에 정답 값 없음', async () => {
    const out = await load({ item: { answer: 3, answers: [3] } })
    expect(out).toEqual({ item: null, reason: 'pilot_version' })
    expect(readBinding()).toBe(false)
    expect(JSON.stringify(out)).not.toMatch(/[23]/)
  })
  it('어긋난 옛 행(answer 2 · answers [3]) · (answer 3 · answers [2]) → pilot_version', async () => {
    expect(await load({ item: { answer: 2, answers: [3] } })).toEqual({ item: null, reason: 'pilot_version' })
    expect(await load({ item: { answer: 3, answers: [2] } })).toEqual({ item: null, reason: 'pilot_version' })
    expect(readBinding()).toBe(false)
  })
  it('복수 정답 행(answers [2,3]) · 정답 열 없음 · 집합 없음 → pilot_version', async () => {
    expect(await load({ item: { answer: 2, answers: [2, 3] } })).toEqual({ item: null, reason: 'pilot_version' })
    expect(await load({ item: { answer: null, answers: [2] } })).toEqual({ item: null, reason: 'pilot_version' })
    expect(await load({ item: { answer: 2, answers: null } })).toEqual({ item: null, reason: 'pilot_version' })
    expect(readBinding()).toBe(false)
  })
  it('보류 · 강의 · 분석 없음 관문은 그대로 먼저/함께 지킨다', async () => {
    st.held = true
    expect(await load()).toEqual({ item: null, reason: 'held' })
    st.held = false
    st.lecture = true
    expect(await load()).toEqual({ item: null, reason: 'lecture_present' })
    st.lecture = false
    expect(await load({}, PILOT, null)).toEqual({ item: null, reason: 'no_analysis' })
  })
})

describe('기존 범위는 그대로', () => {
  it('고정 문항이 아닌 R-IRRELEVANT(first)는 기존처럼 결속 단계까지 간다(다른 id 로 같은 자료)', async () => {
    const out = await load({ item: { id: 'H1906G1#41', no: 41, type_id: 'R-IRRELEVANT' } }, 'H1906G1#41')
    const reason = 'reason' in out ? out.reason : null
    expect(reason).not.toBe('pilot_version')
    expect(reason).not.toBe('no_tool')
    expect(readBinding()).toBe(true)
  })
  it('ORDER 파일럿 H2609G2#36 은 여전히 열린다(정답 고정 대상 아님)', async () => {
    const order = orderInput as unknown as Input
    const out = await loadBoundJudgmentItem(db(order), 'H2609G2#36', 1)
    expect(out.item?.typeId).toBe('R-ORDER')
  })
})
