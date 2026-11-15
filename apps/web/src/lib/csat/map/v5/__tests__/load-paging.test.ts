// apps/web/src/lib/csat/map/v5/__tests__/load-paging.test.ts
// 기록 로더의 읽기 규칙(S15 · 저장소 가드 offset-paging-budget · row-cap-lies).
//   · 전량 읽기는 고유 키 커서로 — 뒤 페이지가 앞을 다시 훑는 `.range()` 를 쓰지 않는다
//   · 상한을 둔 읽기가 상한에 닿으면 「없음」 이 아니라 오류다(잘린 채로 쓰지 않는다)
//   · 입력할 수 있는 회차 목록(loadExamCatalog)이 1,000행을 넘는 표에서도 빠짐없이 나온다

import fs from 'node:fs'
import path from 'node:path'

import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/csat/embargo-gate', () => ({ examEmbargoDecision: async () => ({ held: new Set<string>(), failed: false }) }))

type Row = Record<string, unknown>
const SRC = fs.readFileSync(path.resolve(__dirname, '../load.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1')

describe('소스 — 가드가 보는 모양', () => {
  it('`.range(` 가 없다 · `.limit(N)` 의 N 은 1,000 이하다', () => {
    expect(SRC).not.toMatch(/\.range\(/)
    for (const m of SRC.matchAll(/\.limit\((\d+)\)/g)) expect(Number(m[1]), m[0]).toBeLessThanOrEqual(1000)
    expect(SRC).not.toMatch(/readAll\(/)
  })
  it('응답 · 배점 · 듣기 통계 · 시험 기록 · 계획 · 점검 · 한 것 표시 · 점수 기록 · 기준 — 상한에 닿으면 던지는 읽기다', () => {
    for (const what of ['응답', '배점', '학력평가 듣기 통계', '시험 기록', '계획', '점검', '한 것 표시', '점수 기록', '기준']) expect(SRC, what).toMatch(new RegExp(`capped\\([^\\n]*'${what}'\\)`))
  })
})

describe('capped — 상한에 닿으면 오류', () => {
  it('상한 미만이면 그대로 · 상한에 닿으면 던진다(잘렸을 수 있다)', async () => {
    const { capped } = await import('../load')
    expect(capped([1, 2, 3], 4, '응답')).toEqual([1, 2, 3])
    expect(() => capped(Array(1000).fill(0), 1000, '응답')).toThrow('응답 조회가 상한(1000행)에 닿았어요 — 잘렸을 수 있어 쓰지 않아요')
  })
})

describe('readByCursor — 고유 키 커서로 끝까지', () => {
  const rows = Array.from({ length: 2345 }, (_, i) => ({ k: String(i).padStart(5, '0') }))
  it('앞 페이지의 마지막 키 뒤부터 이어 읽어 전부 받는다(겹침 · 빠짐 없음)', async () => {
    const { readByCursor } = await import('../load')
    const asked: (string | null)[] = []
    const out = await readByCursor('표', (after) => { asked.push(after ? String(after.k) : null); const from = after ? rows.findIndex((r) => r.k > String(after.k)) : 0; return Promise.resolve({ data: from < 0 ? [] : rows.slice(from, from + 1000), error: null }) }, (r) => String(r.k))
    expect(out).toHaveLength(2345)
    expect(new Set(out.map((r) => r.k)).size).toBe(2345)
    expect(asked).toEqual([null, '00999', '01999'])
  })
  it('딱 1,000행이면 한 번 더 물어 끝을 확인한다', async () => {
    const { readByCursor } = await import('../load')
    let calls = 0
    const out = await readByCursor('표', (after) => { calls++; return Promise.resolve({ data: after ? [] : rows.slice(0, 1000), error: null }) }, (r) => String(r.k))
    expect([out.length, calls]).toEqual([1000, 2])
  })
  it('커서가 나아가지 않으면(같은 페이지를 되풀이) 던진다 · 조회 오류도 던진다', async () => {
    const { readByCursor } = await import('../load')
    await expect(readByCursor('표', () => Promise.resolve({ data: rows.slice(0, 1000), error: null }), (r) => String(r.k))).rejects.toThrow('표 조회의 커서가 나아가지 않아요')
    await expect(readByCursor('표', () => Promise.resolve({ data: null, error: { message: 'boom' } }), (r) => String(r.k))).rejects.toThrow(/boom/)
  })
})

describe('loadExamCatalog — 1,000행을 넘는 표에서도 빠짐없이', () => {
  /** PostgREST 흉내 — order · limit · or(커서) 만 안다. or 문자열은 실제 코드가 만드는 모양만 해석한다 */
  function fakeDb(tables: Record<string, Row[]>, log: string[]) {
    const unq = (v: string) => v.replace(/^"|"$/g, '').replace(/\\(.)/g, '$1')
    return {
      from(table: string) {
        let rows = [...(tables[table] ?? [])]
        const orders: string[] = []
        let limit = Infinity
        const q = {
          select: () => q,
          not: (col: string) => { rows = rows.filter((r) => r[col] != null); return q },
          order: (col: string) => { orders.push(col); return q },
          limit: (n: number) => { limit = n; return q },
          or: (expr: string) => {
            log.push(`${table}: ${expr}`)
            const m = /^(\w+)\.gt\.(.+),and\(\1\.eq\.(.+),(\w+)\.gt\.(.+)\)$/.exec(expr)
            if (!m) throw new Error(`모르는 커서: ${expr}`)
            const [, a, av, , b, bv] = m
            const A = unq(av), B = /^\d+$/.test(bv) ? Number(bv) : unq(bv)
            rows = rows.filter((r) => String(r[a]) > A || (String(r[a]) === A && (typeof B === 'number' ? Number(r[b]) > B : String(r[b]) > B)))
            return q
          },
          then: (ok: (v: { data: Row[]; error: null }) => unknown) => {
            const sorted = [...rows].sort((x, y) => { for (const c of orders) { const p = typeof x[c] === 'number' ? Number(x[c]) - Number(y[c]) : String(x[c]) < String(y[c]) ? -1 : String(x[c]) > String(y[c]) ? 1 : 0; if (p) return p } return 0 })
            return Promise.resolve({ data: sorted.slice(0, Math.min(limit, 1000)), error: null }).then(ok)
          },
        }
        return q
      },
    } as unknown as SupabaseClient
  }
  it('정답표 5,400행 · 대응표 3,000행 — 회차 120개가 모두 나오고 칸별 문항 수가 맞다', async () => {
    const { loadExamCatalog } = await import('../load')
    const exams = Array.from({ length: 120 }, (_, i) => `M${String(1000 + i)}`)
    const keys = exams.flatMap((e) => Array.from({ length: 45 }, (_, n) => ({ exam_id: e, no: n + 1 })))
    // 한 회차는 44문항뿐(목록에 나오면 안 된다) · 문항 id 에 `#` 이 든다(필터에서 따옴표로 감싼다)
    keys.push(...Array.from({ length: 44 }, (_, n) => ({ exam_id: 'M9999', no: n + 1 })))
    const map = exams.flatMap((e) => Array.from({ length: 25 }, (_, n) => ({ item_id: `${e}#${n + 18}`, codebook_rev: 'v5-draft-3', primary_task: 'R3', level: (n % 4) + 1 })))
    const log: string[] = []
    const out = await loadExamCatalog(fakeDb({ csat_dx_answer_key: keys, csat_skeleton_item_map: map }, log), new Map())
    expect(out.map((e) => e.id).sort()).toEqual([...exams].sort())
    for (const e of out) expect(Object.values(e.cells).reduce((a, b) => a + b, 0), e.id).toBe(25)
    // 커서로 이어 읽었다 — 정답표 5,444행 = 6쪽(커서 5번) · 대응표 3,000행 = 4쪽(커서 3번: 딱 3,000이라 끝 확인 한 번 포함)
    expect(log.filter((l) => l.startsWith('csat_dx_answer_key')).length).toBe(5)
    expect(log.filter((l) => l.startsWith('csat_skeleton_item_map')).length).toBe(3)
    // 고1 · 고2 학력평가 듣기(1~17번)의 대응표 행은 과제별 칸으로 세지 않는다(한 덩어리로 받는다 · S15). 고3 학력평가 듣기는 과제 칸에 들어가므로 센다(S17)
    const hak = Array.from({ length: 45 }, (_, n) => ({ exam_id: 'H2610G3', no: n + 1 }))
    const hakMap = [...Array.from({ length: 17 }, (_, n) => ({ item_id: `H2610G3#${n + 1}`, codebook_rev: 'v5-proposal-2', primary_task: 'L2', level: 1 })), { item_id: 'H2610G3#20', codebook_rev: 'v5-proposal-2', primary_task: 'R3', level: 2 }]
    const kiceMap = Array.from({ length: 17 }, (_, n) => ({ item_id: `M1000#${n + 1}`, codebook_rev: 'v5-draft-3', primary_task: 'L2', level: 1 }))
    const both = await loadExamCatalog(fakeDb({ csat_dx_answer_key: [...keys, ...hak], csat_skeleton_item_map: [...map, ...hakMap, ...kiceMap] }, []), new Map())
    expect(both.find((e) => e.id === 'H2610G3')!.cells).toEqual({ 'L2-D1': 17, 'R3-D2': 1 })
    const g1 = Array.from({ length: 45 }, (_, n) => ({ exam_id: 'H2606G1', no: n + 1 }))
    const g1Map = [...Array.from({ length: 17 }, (_, n) => ({ item_id: `H2606G1#${n + 1}`, codebook_rev: 'v5-proposal-2', primary_task: 'L2', level: 1 })), { item_id: 'H2606G1#20', codebook_rev: 'v5-proposal-2', primary_task: 'R3', level: 2 }]
    const withG1 = await loadExamCatalog(fakeDb({ csat_dx_answer_key: [...keys, ...g1], csat_skeleton_item_map: [...map, ...g1Map] }, []), new Map())
    expect(withG1.find((e) => e.id === 'H2606G1')!.cells).toEqual({ 'R3-D2': 1 })
    expect(both.find((e) => e.id === 'M1000')!.cells['L2-D1']).toBe(17)
    expect(log.find((l) => l.startsWith('csat_skeleton_item_map'))).toMatch(/item_id\.gt\."M\d+#\d+",and\(item_id\.eq\."M\d+#\d+",codebook_rev\.gt\."v5-draft-3"\)/)
  })
})
