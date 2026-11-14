// apps/web/src/lib/csat/attempts/__tests__/apply-server.test.ts
//
// 적용 문항 로더 — 이미 본 문항을 빼고, 검수된 쌍 → 같은 유형 순으로 하나를 고른다. 조회 실패면 권하지 않는다. 정답률은 반환값에 없다.
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/csat/embargo-gate', () => ({ canRevealSession: async () => true }))
vi.mock('@/lib/csat/inquiry/compare-v3', () => ({ v3PairPartners: () => [{ id: '2022#32', type: 'R-BLANK' }] }))
vi.mock('@/lib/csat/judgment/pilot', () => ({ judgmentToolInScope: (t: string | null) => t === 'R-IRRELEVANT' }))

import { loadApplyCandidate } from '../answer-server'

type Rows = Record<string, unknown>[]
const st = { pages: [] as string[] }
const db = (t: { exposures?: Rows; sessions?: Rows; attempts?: Rows; stats?: Rows; applied?: Rows; fail?: string }) => ({
  from: (table: string) => {
    const rows = table === 'learning_exposures' ? t.exposures : table === 'learning_sessions' ? t.sessions : table === 'learning_task_attempts' ? t.attempts : t.stats
    let all = (rows ?? []).map((r, i) => ({ id: i + 1, ...r }))
    let after = 0
    const q: Record<string, unknown> = {
      select: () => q, in: () => q, order: () => q,
      // 「이 문항에서 출발한 적용 시도」 조회(phase = transfer)는 따로 준 행으로 답한다
      eq: (col: string) => { if (col === 'phase') all = (t.applied ?? []).map((r, i) => ({ id: i + 1, ...r })); return q },
      gt: (_col: string, v: number) => { after = v; return q },
      limit: async (n: number) => {
        st.pages.push(`${table}:${after}`)
        return t.fail === table ? { data: null, error: { code: 'XX' } } : { data: all.filter((r) => r.id > after).slice(0, n), error: null }
      },
    }
    return q
  },
}) as never

const item = { id: '2026#34', type_id: 'R-BLANK' }
const pairs = [{ otherSlug: '2022-32', otherLabel: '2022 수능 32번' }]
const siblings = [
  { id: '2026#34', slug: '2026-34', exam_label: '2026 수능', no: 34 },
  { id: '2025#33', slug: '2025-33', exam_label: '2025 수능', no: 33 },
  { id: '2024#34', slug: '2024-34', exam_label: '2024 수능', no: 34 },
]
const stats = [
  { exam_id: '2026', no: 34, correct_rate: 0.45 },
  { exam_id: '2025', no: 33, correct_rate: 0.85 },
  { exam_id: '2024', no: 34, correct_rate: 0.5 },
]

describe('loadApplyCandidate', () => {
  it('검수된 비교 쌍의 상대가 먼저', async () => {
    expect(await loadApplyCandidate(db({ stats }), 'u1', item, pairs, siblings)).toEqual({ slug: '2022-32', label: '2022 수능 32번', kind: 'pair' })
  })

  it('쌍의 상대를 이미 봤으면 같은 유형 · 같은 정답률 구간의 문항', async () => {
    const r = await loadApplyCandidate(db({ stats, exposures: [{ item_ref: '2022#32' }] }), 'u1', item, pairs, siblings)
    expect(r).toEqual({ slug: '2024-34', label: '2024 수능 34번', kind: 'type' })
    expect(JSON.stringify(r)).not.toMatch(/0\.\d|rate|band/)
  })

  it('시도 · 노출 · 학습 세션 어디에든 있으면 본 문항이다', async () => {
    const r = await loadApplyCandidate(db({ stats, exposures: [{ item_ref: '2022#32' }], sessions: [{ item_ref: '2024#34' }], attempts: [{ item_ref: '2025#33' }] }), 'u1', item, pairs, siblings)
    expect(r).toBeNull()
  })

  it('본 문항 조회가 하나라도 실패하면 권하지 않는다', async () => {
    for (const fail of ['learning_exposures', 'learning_sessions', 'learning_task_attempts'])
      expect(await loadApplyCandidate(db({ stats, fail }), 'u1', item, pairs, siblings)).toBeNull()
  })

  it('정답률 통계를 못 읽어도 후보는 고른다(구간 없이)', async () => {
    expect(await loadApplyCandidate(db({ fail: 'csat_item_response_stats' }), 'u1', item, [], siblings)).toEqual({ slug: '2025-33', label: '2025 수능 33번', kind: 'type' })
  })

  it('학력평가 문항은 권하지 않는다(플래그 꺼짐)', async () => {
    const hak = [{ id: 'H2503G3#34', slug: 'H2503G3-34', exam_label: '2025 3월 고3', no: 34 }]
    expect(await loadApplyCandidate(db({}), 'u1', item, [], hak)).toBeNull()
  })
})

describe('loadApplyCandidate — 1,000행 상한', () => {
  it('본 문항이 1,000행을 넘어도 끝까지 읽는다(커서로 다음 쪽)', async () => {
    st.pages.length = 0
    // 1,000행은 다른 문항, 1,001번째 행에 쌍의 상대 · 1,002번째에 같은 구간 문항
    const many = [...Array.from({ length: 1000 }, (_, i) => ({ item_ref: `X${i}#1` })), { item_ref: '2022#32' }, { item_ref: '2024#34' }]
    const r = await loadApplyCandidate(db({ stats, exposures: many }), 'u1', item, pairs, siblings)
    expect(st.pages.filter((x) => x.startsWith('learning_exposures'))).toEqual(['learning_exposures:0', 'learning_exposures:1000'])
    expect(r).toEqual({ slug: '2025-33', label: '2025 수능 33번', kind: 'type' })
  })
})

describe('loadApplyCandidate — 이미 적용을 푼 문항', () => {
  it('이 문항에서 출발한 적용 시도가 있으면 또 권하지 않는다', async () => {
    expect(await loadApplyCandidate(db({ stats, applied: [{ item_ref: '2017#33' }] }), 'u1', item, pairs, siblings)).toBeNull()
  })
})
