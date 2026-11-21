// apps/web/scripts/csat-goal-sim/long-loop.mts
//
// LONG_B 2단계 — 긴 평가 고리: 합성 학습자 12명(기준 3 × 실력 4: 5 → 3 · 4 → 2 · 3 → 1 · 2 → 1 등급 목표) × 6바퀴(12주 · 2주마다 응답지).
// 학습지도 계산은 goal-sim loop(= v5 composeGoalReach 그대로)를 부르고, 그 위에 **교재 공급**을 장부로 얹는다:
//   바퀴마다 지도가 가리킨 독해 칸에 교재 한 권(8꼭지 = 주 4꼭지 × 2주)을 놓는다고 보고 — 화면과 같은 규칙(offersForCell · 정확 먼저 · 다 푼 교재는 뒤로)으로
//   고를 수 있는 안 푼 교재가 있으면 쓴다 · 없으면 「교재 떨어짐」(전에 쓴 적 있음) / 「교재 없음」(처음부터 없음).
//   ⚠️ 교재 장부는 세기만 한다 — 가상 학습자의 연습 효과는 loop 의 가정(practice.ts) 그대로이고 교재 유무로 바뀌지 않는다.
// **합성 · AI 모형이며 실제 학습자가 아니다.** DB 를 읽지도 쓰지도 않는다(교재 목록은 조회해 둔 파일).
//   pnpm --filter web exec tsx scripts/csat-goal-sim/long-loop.mts --materials <_v/materials> --v2 <_v/v2> --listening <_v/listening> \
//     --g3-listening <hak-g3-listening-tasks.json> --products <products.json> --out <폴더> [--cycles 6] [--with-drafts] [--seed long1]
import fs from 'node:fs'
import path from 'node:path'

import { cohortOf } from '../../src/lib/csat/goal-sim/cohort'
import { runLearner, type RunResult } from '../../src/lib/csat/goal-sim/loop'
import { criterionOf, gradeRange, type CriterionId } from '../../src/lib/csat/goal-sim/model'
import { ASSUMPTIONS } from '../../src/lib/csat/goal-sim/practice'
import { examCatalog } from '../../src/lib/csat/goal-sim/sheet'
import { itemTypesNearCell, offerOf, offersForCell, type BankOffer } from '../../src/lib/csat/map/v5/bank'
import { exactCells, parseCell, taskOf, type Basis, type CellId, type Grade } from '../../src/lib/csat/map/v5/definition'

import { loadMaterials } from './materials.mts'

const argv = process.argv
const opt = (k: string, d?: string): string => { const i = argv.indexOf(k); if (i >= 0 && argv[i + 1]) return argv[i + 1]; if (d !== undefined) return d; throw new Error(`${k} 가 필요하다`) }
const OUT = opt('--out'), CYCLES = Number(opt('--cycles', '6')), SEED = opt('--seed', 'long1'), WITH_DRAFTS = argv.includes('--with-drafts')
const STALL = argv.includes('--stall') // S52 — 전망 중간 신호(스위치 CSAT_MAP_OUTLOOK_STALL 과 같은 길)를 세어 회차마다 남긴다
const REACH = opt('--reach-rule', 'now') as 'now' | 'few_full' | 'long_window' | 'judgeable' | 'judgeable2' | 'judgeable3' // LONG_B 3단계 — 도달 최소선 규칙(스위치 CSAT_MAP_REACH_RULE 와 같은 값)
const START = '2026-03-02T00:00:00.000Z', WEEKLY = 300, TARGET_DAYS = CYCLES * 14
const M = loadMaterials({ materials: opt('--materials'), v2: opt('--v2'), listening: opt('--listening'), g3Listening: opt('--g3-listening') })
const products = (JSON.parse(fs.readFileSync(opt('--products'), 'utf8')) as { rows: Record<string, unknown>[] }).rows
  .filter((r) => r.state === 'open' || (WITH_DRAFTS && r.state === 'draft')).map((r) => offerOf(r)).filter((o): o is BankOffer => o !== null)

const BASES: { basis: Basis; criterion: CriterionId }[] = [{ basis: 'g1', criterion: 'g1' }, { basis: 'g2', criterion: 'g2' }, { basis: 'kice3', criterion: 'suneung' }]
const LEVELS: { start: Grade; target: Grade }[] = [{ start: 5, target: 3 }, { start: 4, target: 2 }, { start: 3, target: 1 }, { start: 2, target: 1 }]

type BookUse = 'exact' | 'neighbor' | 'ran_out' | 'none'
interface Row {
  basis: Basis; start: Grade; target: Grade; assumption: string; startTrue: number; endTrue: number; targetCut: number
  /** 지도의 도달 표시가 처음 나온 응답지 회차(0 = 첫 응답지) · 없으면 null */
  trueByRound: boolean[]; shownByRound: boolean[]; cellsByRound: boolean[]
  reachedRound: number | null; scoreMetRound: number | null; cellsMetRound: number | null; trueReachRound: number | null
  /** S50 — 회차마다 목표 등급 딱 맞춘 판 칸 가운데 채울 칸으로 남은 것 · 그 칸에 그 바퀴 교재가 놓였는지(정확 · 이웃) — 교재 보조 신호 비교(aux-compare.mts)용 */
  rounds: { round: number; stall: boolean; grade: Grade | null; score: number | null; trueScore: number; exactLeft: { cell: CellId; state: string; n: number; trueP: number | null; book: 'exact' | 'neighbor' | null }[]; toFill: number; byState: Record<string, number>; outlook: string | null; reason: string | null; reached: string; checkpoints: number; planChange: boolean; books: Record<BookUse, number>; ranOut: string[]; noBook: string[] }[]
  /** 끝났을 때 남은 칸의 까닭 — 자료 부족(응답지 문항 < 문턱) · 흔들림 · 비어 있음 */
  endLeft: Record<string, number>
  /** 끝났을 때 남은 칸 — 칸 · 상태 · 그 칸의 응답 문항 수 · 참 정답 확률 */
  endCells: { cell: CellId; state: string; n: number; trueP: number | null }[]
}

/** 한 학습자의 교재 장부 — 바퀴마다 가리킨 독해 칸에 안 푼 교재 한 권 */
function books(basis: Basis, r: RunResult): { perRound: { books: Record<BookUse, number>; ranOut: string[]; noBook: string[]; placed: Record<string, 'exact' | 'neighbor'> }[] } {
  const finished = new Set<string>(), everHad = new Set<string>()
  const perRound = r.rounds.map((s) => {
    const out: Record<BookUse, number> = { exact: 0, neighbor: 0, ran_out: 0, none: 0 }
    const ranOut: string[] = [], noBook: string[] = [], usedNow: string[] = [], placed: Record<string, 'exact' | 'neighbor'> = {}
    for (const p of s.pointed) {
      const c = parseCell(p.cell)
      if (!c || taskOf(c.task).section !== 'reading' || p.state === 'stable') continue
      const types = itemTypesNearCell(p.cell)
      const found = products.filter((o) => o.basis === basis && o.mapTask === c.task && o.itemTypes.some((t) => types.includes(t)))
      const pick = offersForCell(found, basis, p.cell, finished).find((o) => !o.finished && !usedNow.includes(o.id))
      if (pick) { out[pick.tier] += 1; usedNow.push(pick.id); everHad.add(p.cell); placed[p.cell] = pick.tier } else if (everHad.has(p.cell)) { out.ran_out += 1; ranOut.push(p.cell) } else { out.none += 1; noBook.push(p.cell) }
    }
    for (const id of usedNow) finished.add(id) // 그 바퀴(2주)에 다 푼다
    return { books: out, ranOut, noBook, placed }
  })
  return { perRound }
}

const rows: Row[] = []
for (const b of BASES) {
  const criterion = criterionOf(b.criterion)
  const { exams } = M.examsOf(criterion)
  const catalog = examCatalog(exams)
  for (const lv of LEVELS) {
    const learner = cohortOf(lv.start, exams, M.params, M.profiles, 1)[0]
    for (const a of ASSUMPTIONS) {
      const r = runLearner({ criterion, exams, catalog, params: M.params, ability: { theta: learner.theta, offsets: learner.offsets }, assumption: a, targetGrade: lv.target, start: START, cycles: CYCLES, sheetEveryWeeks: 2, weeklyMinutes: WEEKLY, targetDays: TARGET_DAYS, seed: `${SEED}|${b.criterion}|${lv.start}`, reachRule: REACH, outlookStall: STALL })
      const bk = books(b.basis, r)
      const exact = new Set<string>(exactCells(lv.target, b.basis))
      const first = (f: (s: RunResult['rounds'][number]) => boolean) => { const i = r.rounds.findIndex(f); return i >= 0 ? r.rounds[i].round : null }
      const last = r.rounds[r.rounds.length - 1]
      const endLeft: Record<string, number> = {}
      for (const p of last.pointed) endLeft[p.state] = (endLeft[p.state] ?? 0) + 1
      rows.push({
        basis: b.basis, start: lv.start, target: lv.target, assumption: a.id, startTrue: +r.startTrueScore.toFixed(1), endTrue: +r.endTrueScore.toFixed(1), targetCut: r.targetCut,
        trueByRound: r.rounds.map((s) => s.trueScore >= r.targetCut), shownByRound: r.rounds.map((s) => s.reached.cellsMet && s.reached.scoreMet === true), cellsByRound: r.rounds.map((s) => s.reached.cellsMet),
        reachedRound: first((s) => s.reached.cellsMet && s.reached.scoreMet === true), scoreMetRound: first((s) => s.reached.scoreMet === true), cellsMetRound: first((s) => s.reached.cellsMet),
        trueReachRound: first((s) => s.trueScore >= r.targetCut),
        rounds: r.rounds.map((s, i) => {
          const byState: Record<string, number> = {}
          for (const p of s.pointed) byState[p.state] = (byState[p.state] ?? 0) + 1
          const { placed, ...ledger } = bk.perRound[i]
          const exactLeft = s.pointed.filter((p) => exact.has(p.cell)).map((p) => ({ cell: p.cell, state: p.state, n: p.n, trueP: p.trueP, book: placed[p.cell] ?? null }))
          return { round: s.round, stall: s.stall, grade: s.observedGrade, score: s.observedScore, trueScore: +s.trueScore.toFixed(1), exactLeft, toFill: s.pointed.length, byState, outlook: s.outlook, reason: s.outlookReasons[0] ?? null, reached: `${s.reached.cellsMet ? '칸○' : '칸×'}${s.reached.scoreMet === null ? '' : s.reached.scoreMet ? '점수○' : '점수×'}`, checkpoints: s.checkpoints.length, planChange: s.planChange, ...ledger }
        }),
        endLeft, endCells: last.pointed.map((p) => ({ cell: p.cell, state: p.state, n: p.n, trueP: p.trueP === null ? null : +p.trueP.toFixed(2) })),
      })
    }
  }
  console.log(`${criterion.label}: 회차 ${exams.length}`)
}
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, `long-loop${WITH_DRAFTS ? '-drafts' : ''}${REACH !== 'now' ? `-${REACH}` : ''}${STALL ? '-stall' : ''}.json`), JSON.stringify({ synthetic: true, reachRule: REACH, cycles: CYCLES, start: START, weeklyMinutes: WEEKLY, targetDays: TARGET_DAYS, seed: SEED, withDrafts: WITH_DRAFTS, products: products.map((p) => p.id.slice(0, 8)), rows }, null, 1))
for (const r of rows.filter((x) => x.assumption === 'middle')) {
  console.log(`${r.basis} ${r.start}→${r.target} 참 ${r.startTrue}→${r.endTrue}(목표 ${r.targetCut}) 도달표시 ${r.reachedRound ?? '-'} 점수 ${r.scoreMetRound ?? '-'} 칸 ${r.cellsMetRound ?? '-'} 참도달 ${r.trueReachRound ?? '-'} · 남은 칸 ${JSON.stringify(r.endLeft)} · 교재 떨어짐 ${r.rounds.reduce((a, x) => a + x.books.ran_out, 0)} 없음 ${r.rounds.reduce((a, x) => a + x.books.none, 0)}`)
}
void gradeRange
