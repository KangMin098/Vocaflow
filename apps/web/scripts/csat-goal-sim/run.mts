// apps/web/scripts/csat-goal-sim/run.mts
//
// 목표 도달 가상 학습자(B-1) 실행 도구 — 기준 4 × 등급대 5 × 연습 가정 3 을 돌려 「학습지도를 따르면 목표에 닿는가」 를 잰다.
// **합성 · AI 모형이며 실제 학습자가 아니다.** DB 를 읽지도 쓰지도 않는다 — 재료 파일을 읽고 결과는 파일로만 남긴다. 다시 돌리면 같은 결과(씨앗 · 시각 고정).
//   pnpm --filter web exec tsx scripts/csat-goal-sim/run.mts \
//     --materials <_v/materials> --v2 <_v/v2> --listening <_v/listening> --g3-listening <hak-g3-listening-tasks.json> --out <폴더>
//     [--per-band 8] [--cycles 5] [--start 2026-03-02T00:00:00.000Z] [--seed b1] [--criteria g1,g2,g3,suneung]
//     [--policy now|window2|window3|every4|twoLayer|twoLayerWindow3]   (S38 · 2주 점검의 칸 판정 안 · 기본 now = 지금 그대로)
// 안을 주면 결과 폴더에 policy.json(안별 수치 — 자료 부족 · 오판 · 도달 주기 · 계획 흔들림 · 하위 등급대 놓침)을 더 쓴다. 제품 계산은 그대로 부르고 감싸기만 한다(src/lib/csat/goal-sim/policy.ts).
// 변별도 묶음은 2.1판과 같게 — 듣기 문항은 과제를 넣지 않고 withB 에 넘겨 LISTEN 묶음 변별도를 받는다.
// 재료: items.jsonl(문항 · 선지 선택률 — 서버 전용 수치라 저장소에 두지 않는다) · params.json(2.1판 보정 매개변수) ·
//   평가원 듣기 과제(_v/listening) · 고3 학력평가 듣기 과제(개발 DB 문항 대응표를 조회한 파일). 계산은 src/lib/csat/goal-sim.
import fs from 'node:fs'
import path from 'node:path'

import { parseExamId } from '../../src/lib/csat/exam-id'
import { runGrid, type Profile } from '../../src/lib/csat/goal-sim/cohort'
import { runEdges } from '../../src/lib/csat/goal-sim/edges'
import { BANDS, CRITERIA, levelTable, thetaForScore, gradeRange, type CriterionId, type SimExam, type SimItem } from '../../src/lib/csat/goal-sim/model'
import { ASSUMPTIONS } from '../../src/lib/csat/goal-sim/practice'
import { policyOf } from '../../src/lib/csat/goal-sim/policy'
import type { RunResult } from '../../src/lib/csat/goal-sim/loop'
import { examCatalog } from '../../src/lib/csat/goal-sim/sheet'
import { isTaskId, levelOfWrongRate, type TaskId } from '../../src/lib/csat/map/v5/definition'
/* eslint-disable @typescript-eslint/ban-ts-comment -- 저장소 스크립트(형 선언이 없는 자바스크립트 모듈)를 가져온다 */
// @ts-ignore
import { loadListeningTasks } from '../../../../scripts/csat/virtual/materials.mjs'
// @ts-ignore
import { TYPE_OFFSETS, withB } from '../../../../scripts/csat/virtual/model.mjs'
/* eslint-enable @typescript-eslint/ban-ts-comment */

const argv = process.argv
const opt = (k: string, d?: string): string => { const i = argv.indexOf(k); if (i >= 0 && argv[i + 1]) return argv[i + 1]; if (d !== undefined) return d; throw new Error(`${k} 가 필요하다`) }
const OUT = opt('--out')
const PER_BAND = Number(opt('--per-band', '8'))
const CYCLES = Number(opt('--cycles', '5'))
const START = opt('--start', '2026-03-02T00:00:00.000Z')
const SEED = opt('--seed', 'b1')
const WANT = opt('--criteria', 'g1,g2,g3,suneung').split(',') as CriterionId[]
const POLICY = policyOf(opt('--policy', 'now'))
const GAP_RULE = opt('--gap-rule', 'all') as 'all' | 'weakOnly' // S39 §1-5 · S-6 안
const TARGET_DAYS = 84, WEEKLY = 300

const params = JSON.parse(fs.readFileSync(path.join(opt('--v2'), 'params.json'), 'utf8')) as { rev: string; a: number; c: number; mu: number; sigma: number; aByGroup?: Record<string, number> }
const LT: Map<string, { task: string | null }> = loadListeningTasks(opt('--listening'))
const G3L: Record<string, string> = JSON.parse(fs.readFileSync(opt('--g3-listening'), 'utf8')).items

interface Raw { item_id: string; exam_id: string; no: number; section: 'reading' | 'listening'; type_id: string | null; answer: number; points: number; primary_task: string | null; observed: { choice_rates?: number[] } | null }
const byExam = new Map<string, Raw[]>()
for (const line of fs.readFileSync(path.join(opt('--materials'), 'items.jsonl'), 'utf8').split('\n')) {
  if (!line.trim()) continue
  const r = JSON.parse(line) as Raw
  const list = byExam.get(r.exam_id) ?? []
  list.push(r); byExam.set(r.exam_id, list)
}
const labelOf = new Map<string, string>((JSON.parse(fs.readFileSync(path.join(opt('--materials'), 'exams.json'), 'utf8')) as { id: string; label: string }[]).map((e) => [e.id, e.label]))

/** 문항의 과제 — 독해 = 대응표 주 과제 · 평가원 듣기 = 듣기 구조화의 유형 · 고3 학평 듣기 = 문항 대응표 · 고1 · 고2 학평 듣기 = 한 덩어리(L0) */
function taskOf(r: Raw): TaskId | null {
  if (r.section === 'reading') return isTaskId(r.primary_task) ? r.primary_task : null
  if (/G[12]$/.test(r.exam_id)) return 'L0'
  const t = /G3$/.test(r.exam_id) ? G3L[r.item_id] : LT.get(r.item_id)?.task
  return isTaskId(t) ? t : null
}
const skipped: Record<string, string> = {}
function examOf(id: string): SimExam | null {
  const raw = (byExam.get(id) ?? []).slice().sort((a, b) => a.no - b.no)
  if (raw.length !== 45 || raw.some((r) => r.observed?.choice_rates?.length !== 5)) { skipped[id] = '선지 선택률 45문항이 없다'; return null }
  const pre = raw.map((r) => { const rates = r.observed!.choice_rates!; const task = taskOf(r); return { ...r, task: r.section === 'listening' ? null : task, simTask: task, prs: rates[r.answer - 1] } })
  const listening = pre.filter((r) => r.section === 'listening')
  if (listening.some((r) => r.simTask === null)) { skipped[id] = '듣기 과제 대응이 없다'; return null }
  const withAb = withB(pre, params) as (typeof pre[number] & { a: number; b: number })[]
  const items: SimItem[] = withAb.map((r) => ({ itemId: r.item_id, examId: r.exam_id, no: r.no, section: r.section, task: r.simTask, level: r.simTask ? levelOfWrongRate(1 - r.prs) : null, points: r.points, a: r.a, b: r.b }))
  return { id, label: labelOf.get(id) ?? id, items }
}
const order = (id: string) => { const p = parseExamId(id); return p ? p.examYear * 100 + p.month : 0 }

const profiles: Profile[] = Object.entries(TYPE_OFFSETS as Record<string, Record<string, number>>).map(([id, offsets]) => ({ id, offsets }))
fs.mkdirSync(OUT, { recursive: true })
const meta = {
  synthetic: true, generatedBy: 'apps/web/scripts/csat-goal-sim/run.mts', params_rev: params.rev, start: START, seed: SEED, perBand: PER_BAND, cycles: CYCLES, targetDays: TARGET_DAYS, weeklyMinutes: WEEKLY,
  note: '합성 · AI 모형이며 실제 학습자가 아니다. 문항 난도는 실제 선지 선택률(관측) · θ 척도는 평가원 등급 비율에 맞춘 매개변수(보정, 학력평가는 그대로 차용 = 가정) · 과제 치우침 · 연습 효과 · 찍음 표시 · 학습자의 선택은 가정.',
  assumptions: ASSUMPTIONS, profiles,
}
const policyRows: PolicyRow[] = []
const allSummaries: unknown[] = [], levels: unknown[] = [], edges: unknown[] = [], pools: Record<string, { exams: number; skipped: number }> = {}
for (const c of CRITERIA.filter((x) => WANT.includes(x.id))) {
  const ids = [...byExam.keys()].filter((id) => c.ofExam(id)).sort((a, b) => order(b) - order(a))
  const exams = ids.map(examOf).filter((e): e is SimExam => e !== null)
  pools[c.id] = { exams: exams.length, skipped: ids.length - exams.length }
  const catalog = examCatalog(exams)
  levels.push(...levelTable(c.id, exams, params))
  const t0 = performance.now()
  const grid = runGrid({ criterion: c, exams, catalog, params, profiles, perBand: PER_BAND, start: START, cycles: CYCLES, weeklyMinutes: WEEKLY, targetDays: TARGET_DAYS, seed: SEED, policy: POLICY, gapRule: GAP_RULE })
  policyRows.push(...policyRowsOf(c.id, grid.runs))
  allSummaries.push(...grid.summaries)
  fs.writeFileSync(path.join(OUT, `runs-${c.id}.json`), JSON.stringify(grid.runs.map((r) => ({ band: r.band, assumption: r.assumption, learner: { id: r.learner.id, profile: r.learner.profile, startScore: r.learner.startScore }, result: r.result }))))
  if (POLICY.id !== 'now' || GAP_RULE !== 'all') { console.log(`${c.label}: 회차 ${exams.length} · 안 ${POLICY.id} · ${((performance.now() - t0) / 1000).toFixed(1)}초`); continue } // 가장자리 경우는 안 0 에서만
  const mid = BANDS.find((b) => b.id === 'mid')!
  const [lo, hi] = gradeRange(mid.grade)
  edges.push({ criterion: c.id, outcomes: runEdges({ criterion: c, exams, catalog, params, ability: { theta: thetaForScore(exams, {}, (lo + hi) / 2, params), offsets: {} }, start: START, seed: SEED }) })
  console.log(`${c.label}: 회차 ${exams.length}(건너뜀 ${ids.length - exams.length}) · ${((performance.now() - t0) / 1000).toFixed(1)}초`)
}
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({ ...meta, policy: POLICY, pools, skipped }, null, 1))
fs.writeFileSync(path.join(OUT, 'policy.json'), JSON.stringify({ policy: POLICY, gapRule: GAP_RULE, rows: policyRows }, null, 1))
fs.writeFileSync(path.join(OUT, 'levels.json'), JSON.stringify(levels, null, 1))
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(allSummaries, null, 1))
fs.writeFileSync(path.join(OUT, 'edges.json'), JSON.stringify(edges, null, 1))
for (const s of allSummaries as { criterion: string; band: string; assumption: string; hitFirst: number | null; hitAll: number | null; missRate: number | null; startTrue: number | null; endTrue: number | null; targetCut: number; reachedTrue: number; learners: number; closure: number | null }[]) {
  console.log(`${s.criterion} ${s.band} ${s.assumption}: 적중 첫 ${s.hitFirst} 전체 ${s.hitAll} 놓침 ${s.missRate} · 참 점수 ${s.startTrue} → ${s.endTrue} (목표 ${s.targetCut}) · 도달 ${s.reachedTrue}/${s.learners} · 메움 ${s.closure}`)
}

/** S38 — 한 기준 · 등급대 · 가정 칸의 안별 수치(점검은 학습자의 모든 2주 점검) */
interface PolicyRow {
  criterion: string; band: string; assumption: string; learners: number
  checks: number; judged: number; insufficient: number; deferred: number; collecting: number
  /** 판정 없이 지난 점검의 비율 = (자료 부족 + 미룸 + 모으는 중) / 점검 · 그 가운데 「자료 부족」(막다른 말)만 */
  noJudgment: number | null; insufficientRate: number | null
  /** 판정한 점검 가운데 참과 어긋난 비율 — 채워짐인데 참으로 약함 · 안 채워짐인데 참으로 약하지 않음 */
  misjudge: number | null; judgedPerLearner: number | null
  /** 참 기대 점수가 처음 목표에 닿은 응답지 회차(닿은 학습자만 평균) · 닿은 수 */
  roundsToReach: number | null; reachedTrue: number
  /** 학습자당 계획 흔들림 = 점검 제안으로 방법을 바꾼 횟수 + 채울 칸이 바뀌어 계획을 다시 만든 횟수 */
  shake: number | null
  /** 목표 단계의 실제 약한 칸 가운데 지도가 안정이라 한 비율(놓침 · 모든 회차) */
  missRate: number | null
  /** 연습한 칸 × 주 가운데 그때 참으로 약한 칸의 비율(S-6) */
  practiceWeak: number | null
}
function policyRowsOf(criterion: string, runs: { band: string; assumption: string; result: RunResult }[]): PolicyRow[] {
  const r3 = (x: number) => Math.round(x * 1000) / 1000
  const mean = (xs: number[]) => (xs.length ? r3(xs.reduce((a, b) => a + b, 0) / xs.length) : null)
  const keys = [...new Set(runs.map((r) => `${r.band}|${r.assumption}`))]
  return keys.map((k) => {
    const [band, assumption] = k.split('|')
    const rs = runs.filter((r) => r.band === band && r.assumption === assumption).map((r) => r.result)
    const log = rs.flatMap((r) => r.checkLog)
    const cnt = (o: string) => log.filter((x) => x.outcome === o).length
    const judged = log.filter((x) => x.outcome === 'filled' || x.outcome === 'not_filled')
    const known = judged.filter((x) => x.trulyWeak !== null)
    const wrong = known.filter((x) => (x.outcome === 'filled') === x.trulyWeak)
    const reachRounds = rs.map((r) => r.rounds.findIndex((s, i) => i > 0 && s.trueScore >= r.targetCut)).filter((i) => i > 0)
    const miss = rs.flatMap((r) => r.rounds.filter((s) => s.weakInMargin > 0).map((s) => s.missedWeak.length / s.weakInMargin))
    return {
      criterion, band, assumption, learners: rs.length, checks: log.length, judged: judged.length, insufficient: cnt('insufficient'), deferred: cnt('deferred'), collecting: cnt('collecting'),
      noJudgment: log.length ? r3((log.length - judged.length) / log.length) : null, insufficientRate: log.length ? r3(cnt('insufficient') / log.length) : null,
      misjudge: known.length ? r3(wrong.length / known.length) : null, judgedPerLearner: mean(rs.map((r) => r.checkLog.filter((x) => x.outcome === 'filled' || x.outcome === 'not_filled').length)),
      roundsToReach: mean(reachRounds), reachedTrue: rs.filter((r) => r.reachedTrue).length,
      shake: mean(rs.map((r) => r.methodChanges + r.rebuilt)), missRate: mean(miss),
      practiceWeak: (() => { const t = rs.reduce((a, r) => a + r.practiceWeak.total, 0); return t ? r3(rs.reduce((a, r) => a + r.practiceWeak.weak, 0) / t) : null })(),
    }
  })
}
