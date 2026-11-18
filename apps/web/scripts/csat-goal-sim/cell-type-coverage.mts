// apps/web/scripts/csat-goal-sim/cell-type-coverage.mts
//
// S47 — 「정확히 맞는 교재 유형이 없는 칸」 표. 칸마다 (1) 공장 유형이 정확히 닿는가 / 이웃만 / 없음(지금 규칙 = 평가원 유형 평균 단계)
// (2) 그 칸의 실제 기출 문항이 어떤 유형으로 이루어졌나(cell-type-mix.data.json) (3) 가상 학습자(S37 · S38 과 같은 설정 · 480명)의 채울 칸에 드는 비율.
// **합성 · AI 모형이며 실제 학습자가 아니다.** DB 를 읽지 않는다 — 가상 학습자 결과 폴더(run.mts --out)만 읽는다.
//   pnpm --filter web exec tsx scripts/csat-goal-sim/cell-type-coverage.mts --runs <run.mts 결과 폴더> --out <json> [--by-basis]
//   --by-basis = 교재 맞춤에 기준별 유형 평균표(v5-canon-1.15 · S48 · CSAT_MAP_CELL_MIX=1 과 같은 규칙)
import fs from 'node:fs'
import path from 'node:path'

import { cellTypeMix, FACTORY_TYPE, itemTypesForCell, itemTypesNearCell, typeLabel } from '../../src/lib/csat/map/v5/bank'
import { cellId, tasksOf, type Basis, type CellId, type Level } from '../../src/lib/csat/map/v5/definition'

const argv = process.argv
const opt = (k: string): string => { const i = argv.indexOf(k); if (i >= 0 && argv[i + 1]) return argv[i + 1]; throw new Error(`${k} 가 필요하다`) }
const RUNS = opt('--runs'), OUT = opt('--out')
const BY_BASIS = argv.includes('--by-basis')

interface Run { band: string; assumption: string; result: { rounds: { stage: string; pointed: { cell: string }[] }[] } }
const CRIT: Record<Basis, string[]> = { g1: ['g1'], g2: ['g2'], kice3: ['g3', 'suneung'] }
const KICE_TO_FACTORY = new Map(Object.entries(FACTORY_TYPE).map(([f, k]) => [k, f]))

const rows: unknown[] = []
for (const basis of ['g1', 'g2', 'kice3'] as Basis[]) {
  const runs: Run[] = CRIT[basis].flatMap((c) => JSON.parse(fs.readFileSync(path.join(RUNS, `runs-${c}.json`), 'utf8')) as Run[])
  const first = new Map<string, number>(), any = new Map<string, number>()
  for (const r of runs) {
    const ready = r.result.rounds.filter((s) => s.stage === 'ready')
    for (const c of new Set(ready[0]?.pointed.map((p) => p.cell) ?? [])) first.set(c, (first.get(c) ?? 0) + 1)
    for (const c of new Set(ready.flatMap((s) => s.pointed.map((p) => p.cell)))) any.set(c, (any.get(c) ?? 0) + 1)
  }
  for (const t of tasksOf(basis)) {
    for (const lv of [1, 2, 3, 4] as Level[]) {
      const cell: CellId = cellId(t.id, lv)
      const rule = BY_BASIS ? ({ basis, byBasis: true } as const) : null
      const exact = itemTypesForCell(cell, rule)
      const near = itemTypesNearCell(cell, rule).filter((x) => !exact.includes(x))
      const mix = cellTypeMix(basis, cell)
      const examItems = mix.reduce((a, m) => a + m.n, 0)
      const factoryShare = examItems ? mix.filter((m) => KICE_TO_FACTORY.has(m.type)).reduce((a, m) => a + m.n, 0) / examItems : null
      const cls = exact.length ? 'exact' : near.length ? 'neighbor' : 'none'
      rows.push({
        basis, cell, task: t.name, cls, exact: exact.map(typeLabel), neighbor: near.map(typeLabel),
        examItems, mix: mix.map((m) => ({ type: m.type, n: m.n, share: +m.share.toFixed(3), factory: KICE_TO_FACTORY.get(m.type) ?? null })),
        factoryShare: factoryShare === null ? null : +factoryShare.toFixed(3),
        learners: runs.length, firstGap: +((first.get(cell) ?? 0) / runs.length).toFixed(3), anyGap: +((any.get(cell) ?? 0) / runs.length).toFixed(3),
      })
    }
  }
}
// 정확 교재가 닿을 수 있는 채울 칸 비율 — 독해 채울 칸의 첫 진단 빈도로 무게(듣기는 공장 유형이 없어 뺀다)
const reach: Record<string, number> = {}
for (const basis of ['g1', 'g2', 'kice3']) {
  const rs = (rows as { basis: string; cell: string; cls: string; firstGap: number }[]).filter((r) => r.basis === basis && !r.cell.startsWith('L') && r.firstGap > 0)
  const tot = rs.reduce((a, r) => a + r.firstGap, 0)
  reach[basis] = tot ? +(rs.filter((r) => r.cls === 'exact').reduce((a, r) => a + r.firstGap, 0) / tot).toFixed(3) : 0
}
fs.writeFileSync(OUT, JSON.stringify({ synthetic: true, generatedBy: 'apps/web/scripts/csat-goal-sim/cell-type-coverage.mts', runs: RUNS, byBasis: BY_BASIS, reach, rows }, null, 1))
console.log(`칸 ${rows.length} · 정확 교재가 닿는 채울 칸 ${JSON.stringify(reach)} · ${OUT}`)
