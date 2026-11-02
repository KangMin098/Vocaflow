// apps/web/src/components/csat/judgment/__tests__/type-judgment-pilot.test.tsx
// U02-ORDER-PILOT-01 — 공유 화면이 넘기는 stages={['first']} 에서 OrderTool 은 파일럿 한 문항 · 고정 판본일 때만 보인다(loader · route 와 같은 판정).
// 도구 문항은 실제 loader 가 실 입력(r-order-pilot.input.json)으로 만든 것을 그대로 쓴다.
import { renderToString } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import pilotInput from '@/lib/csat/judgment/fixtures/r-order-pilot.input.json'
import summaryInput from '@/lib/csat/judgment/fixtures/r-summary-pilot.input.json'
import { itemsOf } from '@/lib/csat/judgment/fixtures'
import type { JudgmentItem } from '@/lib/csat/judgment/types'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/csat/lecture/store', () => ({ lectureMeta: () => null }))

import { loadBoundJudgmentItem } from '@/app/api/csat/item/[slug]/judgment/bound-item'
import { TypeJudgment, hasJudgmentTool } from '../TypeJudgment'

type Input = { item: Record<string, unknown> & { id: string }; units: Record<string, unknown>; inputHash: string; analyses: unknown[] }
function db(real: Input = pilotInput as unknown as Input) {
  const q = (data: unknown) => {
    const chain: Record<string, unknown> = {}
    for (const k of ['select', 'eq', 'limit']) chain[k] = () => chain
    chain.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data, error: null }).then(ok)
    return chain
  }
  return {
    from: (t: string) => q(t === 'csat_items' ? [real.item] : real.analyses),
    rpc: async (fn: string) => (fn.startsWith('csat_ec_') ? { data: [], error: null } : fn === 'csat_current_units_many' ? { data: [real.units], error: null } : { data: real.inputHash, error: null }),
  } as never
}

let pilot: JudgmentItem
beforeAll(async () => {
  const out = await loadBoundJudgmentItem(db(), 'H2609G2#36', 1)
  if (!out.item) throw new Error('파일럿 문항을 만들지 못함')
  pilot = out.item
})
const render = (item: JudgmentItem) => renderToString(<TypeJudgment item={item} reveal={vi.fn()} stages={['first']} />)

describe('TypeJudgment — first 화면의 R-ORDER 파일럿', () => {
  it('파일럿 문항 · 고정 판본 → OrderTool(배열 6 · 선지 5 · 해설 보기) · 정답 표지 없음', () => {
    const html = render(pilot)
    expect((html.match(/data-move=/g) ?? []).length).toBe(6)
    expect((html.match(/data-choice=/g) ?? []).length).toBe(5)
    expect(html).toContain('해설 보기')
    expect(html).not.toMatch(/data-revealed|해설의 정답|해설의 순서/)
  })
  it('같은 문항이라도 판본이 다르면(분석 v2 · units 해시) → 그리지 않는다', () => {
    expect(render({ ...pilot, version: { ...pilot.version, analysisVersion: 2 } })).toBe('')
    expect(render({ ...pilot, version: { ...pilot.version, unitsHash: 'f'.repeat(64) } })).toBe('')
  })
  it('다른 R-ORDER 문항(격리 픽스처 H2609G2#37) → 그리지 않는다 · 픽스처의 #36 은 같은 고정 판본이라 그린다', () => {
    const others = itemsOf('R-ORDER').filter((x) => x.id !== 'H2609G2#36')
    expect(others.map((x) => x.id)).toEqual(['H2609G2#37'])
    for (const other of others) expect(render(other)).toBe('')
    expect(render(itemsOf('R-ORDER').find((x) => x.id === 'H2609G2#36')!)).not.toBe('')
  })
  it('기존 R-IRRELEVANT first 는 그대로 · 다른 격리 유형은 그대로 숨김', () => {
    for (const it of itemsOf('R-IRRELEVANT')) expect(render(it)).not.toBe('')
    // R-SUMMARY 격리 픽스처는 H1906G1#40 한 문항 = 같은 고정 판본(U02-SUMMARY-EXACT-PILOT) — 판본이 다르면 숨김. 다른 격리 유형은 그대로 숨김
    for (const it of itemsOf('R-SUMMARY')) {
      expect(it.id).toBe('H1906G1#40')
      expect(render({ ...it, version: { ...it.version, analysisVersion: 4 } })).toBe('')
    }
    for (const t of ['R-NOTICE', 'R-FACT', 'R-GRAMMAR', 'R-MOOD'] as const) for (const it of itemsOf(t)) expect(render(it)).toBe('')
  })
  it('isolated 단계를 직접 요청하는 격리 검증 경로는 기존과 같다', () => {
    const other = itemsOf('R-ORDER').find((x) => x.id === 'H2609G2#37')!
    expect(renderToString(<TypeJudgment item={other} reveal={vi.fn()} stages={['isolated']} />)).not.toBe('')
    expect(hasJudgmentTool('R-ORDER')).toBe(false)
  })
})

// U02-SUMMARY-EXACT-PILOT-20261101 — 실제 loader 가 실 입력(r-summary-pilot.input.json)으로 만든 문항을 공유 화면처럼 stages={['first']} 로 넘긴다
describe('TypeJudgment — first 화면의 R-SUMMARY 파일럿 H1906G1#40', () => {
  let summary: JudgmentItem
  beforeAll(async () => {
    const out = await loadBoundJudgmentItem(db(summaryInput as unknown as Input), 'H1906G1#40', 3)
    if (!out.item) throw new Error(`요약 파일럿 문항을 만들지 못함: ${out.reason}`)
    summary = out.item
  })
  it('실제 SummaryTool — 요약문 · 칸별 후보어 · 선지 5 · 해설 보기(지지/반박 작업대는 후보를 고른 뒤 — 브라우저 실행이 본다) · 정답 표지 없음 · 공개 자료 미호출', () => {
    const reveal = vi.fn()
    const html = renderToString(<TypeJudgment item={summary} reveal={reveal} stages={['first']} />)
    expect(html).toContain('data-summary="true"')
    expect(html).toContain('data-cand="A:effective"')
    expect(html).toContain('data-cand="B:success"')
    expect((html.match(/data-choice=/g) ?? []).length).toBe(5)
    expect(html).toContain('해설 보기')
    expect(html).not.toMatch(/data-reveal-body|data-reveal-choice|내 조합<|why_correct|verdict|정답/)
    expect(reveal).not.toHaveBeenCalled()
  })
  it('판본이 하나라도 다르면 그리지 않는다 · 다른 문항 id 도', () => {
    expect(render({ ...summary, version: { ...summary.version, unitsVersion: 4 } })).toBe('')
    expect(render({ ...summary, version: { ...summary.version, unitsHash: 'f'.repeat(64) } })).toBe('')
    expect(render({ ...summary, version: { ...summary.version, analysisVersion: 4 } })).toBe('')
    expect(render({ ...summary, id: 'H1906G1#41' })).toBe('')
    expect(hasJudgmentTool('R-SUMMARY')).toBe(false)
  })
})
