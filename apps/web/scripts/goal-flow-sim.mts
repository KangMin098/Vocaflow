// apps/web/scripts/goal-flow-sim.mts
//
// 목표 도달 관리(v5) — 가상 학습자(2.1판)로 흐름이 끝까지 도는지 확인한다(S6 완료 기준 6 · S7 「결과 입력만」 반영).
// **합성 · 동작 확인용이다.** 실제 통계 · 학습자 기록과 섞지 않는다 — DB 를 읽지도 쓰지도 않고 결과는 파일로만 남긴다.
//   pnpm --filter web exec tsx scripts/goal-flow-sim.mts --materials <_v/materials> --v2 <_v/v2> --listening <_v/listening> --out <file.json>
// 흐름(학습지도는 문항을 내지 않는다): 응답지 1개 → 지도 → 채울 칸 → 안내 → 계획 저장 → 주마다 「한 것 표시」 →
//   2주마다 **추천받은 회차를 밖에서 풀고 응답지를 넣는다** → 2주 점검 판정 → (제안이 있으면 첫 제안을 고름) → 6주 끝.
// 가정(전부 가정값): 연습한 칸은 주마다 능력값이 +0.15 오른다 · 맞힐 확률 0.4 미만인 문항의 절반은 「찍음」 으로 표시한다.
import fs from 'node:fs'
import path from 'node:path'

import type { LearnerRecord, RecordItem } from '../src/lib/csat/map/v5/cells'
import { composeGoalReach, type ComposeInput, type FrozenPlan, type GoalReachView } from '../src/lib/csat/map/v5/compose'
import { cellId, isTaskId, type CellId, type Grade, type Level, type TaskId } from '../src/lib/csat/map/v5/definition'
import type { ExamInfo } from '../src/lib/csat/map/v5/input-only'
import type { MethodId, PlanChoice } from '../src/lib/csat/map/v5/plan'
/* eslint-disable @typescript-eslint/ban-ts-comment -- 저장소 스크립트(형 선언이 없는 자바스크립트 모듈)를 가져온다 */
// @ts-ignore
import { rng } from '../../../scripts/csat/virtual/lib.mjs'
// @ts-ignore
import { loadExams, loadListeningTasks } from '../../../scripts/csat/virtual/materials.mjs'
// @ts-ignore
import { generateGrade, pCorrect, withB } from '../../../scripts/csat/virtual/model.mjs'

const arg = (k: string) => process.argv[process.argv.indexOf(k) + 1]
const params = JSON.parse(fs.readFileSync(path.join(arg('--v2'), 'params.json'), 'utf8'))
const LT: Map<string, { task: string | null }> = loadListeningTasks(arg('--listening'))
interface SimItem { item_id: string; no: number; section: string; task: string | null; level: number; b: number; a: number; answer: number; points: number }
const exams: { exam_id: string; label: string; items: SimItem[] }[] = loadExams(arg('--materials')).map((e: { exam_id: string; label: string; items: SimItem[] }) => ({ exam_id: e.exam_id, label: e.label ?? e.exam_id, items: withB(e.items, params) }))
const taskOf = (it: SimItem): TaskId | null => { const t = it.section === 'listening' ? LT.get(it.item_id)?.task ?? null : it.task; return isTaskId(t) ? t : null }
const catalog: ExamInfo[] = exams.map((e) => { const cells: Record<string, number> = {}; for (const it of e.items) { const t = taskOf(it); if (t) { const c = cellId(t, it.level as Level); cells[c] = (cells[c] ?? 0) + 1 } } return { id: e.exam_id, label: e.label, cells } })
const DAY = 86_400_000, START = Date.parse('2026-09-01T03:00:00.000Z')
const at = (d: number, h = 0) => new Date(START + d * DAY + h * 3_600_000).toISOString()
const GAIN = 0.15, WEEKS = 6

function run(grade: Grade) {
  const first = exams.find((e) => e.exam_id === '2024')!
  const theta: number = generateGrade({ items: first.items, grade, n: 1, seed: `flow|${grade}`, type: 'balanced', params })[0].theta
  const rand: () => number = rng(`goal-flow|${grade}`)
  const boost: Record<string, number> = {}
  const pOf = (it: SimItem) => pCorrect(theta + (boost[`${taskOf(it)}-D${it.level}`] ?? 0), it.b, it.a, params.c)
  const sheet = (ex: { exam_id: string; items: SimItem[] }, day: number): { rec: LearnerRecord; total: number } => {
    let total = 0
    const items: RecordItem[] = ex.items.map((it) => { const p = pOf(it), correct = rand() < p; if (correct) total += it.points; return { itemId: it.item_id, task: taskOf(it), level: it.level as Level, correct, mark: p < 0.4 && rand() < 0.5 ? 'guess' : 'none', seenBefore: false } })
    return { rec: { id: `exam:${ex.exam_id}`, kind: 'exam', takenAt: at(day), enteredAt: at(day, 10), marksAsked: true, items }, total }
  }
  const target = (grade - 1) as Grade
  const t0 = sheet(first, 0)
  const records: LearnerRecord[] = [t0.rec]
  const scores: ComposeInput['scores'] = [{ takenAt: t0.rec.takenAt, total: t0.total, grade: null, source: 'sheet' }]
  const taken: string[] = [first.exam_id]
  let choices: PlanChoice[] = [], planAsOf: string | null = null, frozen: FrozenPlan | null = null
  let rebuilt = 0
  const methodHistory: Record<string, MethodId[]> = {}
  const done: ComposeInput['done'] = [], decided: ComposeInput['decided'] = []
  const view = (day: number, draft?: ComposeInput['draft']): GoalReachView => composeGoalReach({ frozen, draft, asOf: at(day, 12), goal: { targetGrade: target, targetDate: at(84).slice(0, 10), weeklyMinutes: 300 }, records, scores, choices, dailyBasics: false, planAsOf, methodHistory, exams: catalog, takenExamIds: taken, done, decided })

  const log: Record<string, unknown>[] = []
  const snap = (label: string, v: GoalReachView) => log.push({ label, stage: v.stage, currentGrade: v.current.grade, score: v.current.score, toFill: v.gap?.order.length ?? null, guidanceWithFacts: v.guidance.filter((g) => !g.lacking).length, guidanceLacking: v.guidance.filter((g) => g.lacking).length, coverage: v.alloc ? +v.alloc.coverage.toFixed(2) : null, outlook: v.outlook?.level ?? null, progress: v.progress ? `${v.progress.done}/${v.progress.planned}` : null, recommend: v.recommend.slice(0, 2).map((r) => r.examId), checkpoints: v.checkpoints.map((c) => `${c.cell}:${c.result.outcome}(${c.result.newItems[0]}/${c.result.newItems[1]})`), changes: v.changes.cells.length })
  let v = view(0)
  snap('0일 — 응답지 1개', v)
  planAsOf = at(0, 12); v = view(0)
  // 저장한 계획은 굳는다 — 학습자가 고칠 때만 다시 만든다(S8 §0-2)
  const save = (day: number, draft?: ComposeInput['draft']) => { const x = view(day, draft); frozen = { savedAt: at(day, 12), goalVersionId: null, lines: x.lines, alloc: x.alloc! } }
  save(0)
  snap('0일 — 계획 저장(운영 기준량 그대로)', v)
  const outcomes: string[] = [], adjustments: string[] = [], inputs: string[] = []
  for (let week = 1; week <= WEEKS; week++) {
    v = view((week - 1) * 7 + 1)
    // 이번 주 계획한 칸을 앱 밖에서 연습하고 「한 것 표시」
    for (const c of v.progress?.cells ?? []) { done.push({ cell: c.cell, week, done: true }); boost[c.cell] = (boost[c.cell] ?? 0) + GAIN }
    // 2주마다: 추천받은 회차를 밖에서 풀고 응답지를 넣는다(학습지도는 문항을 주지 않는다)
    if (week % 2 === 0) {
      const pick = view(week * 7 - 2).recommend[0]
      const ex = pick && exams.find((e) => e.exam_id === pick.examId)
      if (ex) { const s = sheet(ex, week * 7 - 1); records.push(s.rec); scores.push({ takenAt: s.rec.takenAt, total: s.total, grade: null, source: 'sheet' }); taken.push(ex.exam_id); inputs.push(`${week}주 ${ex.exam_id}(${s.total}점)`) }
    }
    v = view(week * 7)
    for (const c of v.checkpoints) {
      outcomes.push(`${week}주 ${c.cell} ${c.result.outcome} (${c.result.newItems[0]}/${c.result.newItems[1]})`)
      decided.push({ cell: c.cell, dueOn: c.dueOn })
      const pick = c.result.proposals[0]
      if (!pick) continue
      methodHistory[c.cell] = [...(methodHistory[c.cell] ?? []), c.method]
      if (pick.kind !== 'keep_basic' && pick.method) choices = [...choices.filter((x) => x.cell !== c.cell), { cell: c.cell as CellId, method: pick.method }]
      adjustments.push(`${c.cell}: ${pick.label}`)
      save(week * 7, { mode: 'edit', again: [c.cell as CellId] })
    }
    // 채울 칸이 바뀌었다고 알리면 합성 학습자는 고친다고 고른다
    if (view(week * 7).planChange) { save(week * 7, { mode: 'rebuild' }); rebuilt++ }
    v = view(week * 7)
    snap(`${week}주 끝`, v)
  }
  // 지난 시험을 나중에 넣기 — 2주 차 날짜의 응답지를 6주 뒤에 입력해도 그 자리에 들어가는가
  const midEx = exams.find((e) => !taken.includes(e.exam_id))!
  const before = view(WEEKS * 7)
  const late = sheet(midEx, 10)
  late.rec.enteredAt = at(WEEKS * 7 + 1)
  records.push(late.rec)
  const after = view(WEEKS * 7)
  return {
    grade, target, theta, firstScore: t0.total, log, inputs, outcomes, adjustments, rebuilt,
    lateEntry: { exam: midEx.exam_id, takenAt: late.rec.takenAt, enteredAt: late.rec.enteredAt, cellsChanged: [...new Set([...Object.keys(before.map.cells), ...Object.keys(after.map.cells)])].filter((c) => JSON.stringify(after.map.cells[c]) !== JSON.stringify(before.map.cells[c])).length },
    ranToEnd: log.length === WEEKS + 2 && log.every((l) => l.stage === 'ready'),
  }
}

const out = { synthetic: true, note: '합성 · 동작 확인용. 실제 통계 · 학습자 기록과 분리 저장(파일만 · DB 미사용). 학습지도는 문항을 내지 않는다 — 합성 학습자가 추천 회차를 밖에서 풀고 응답지를 넣는다. 능력 상승 0.15/주와 찍음 표시 비율은 가정값이다.', generatedBy: 'apps/web/scripts/goal-flow-sim.mts', runs: ([2, 3, 5] as Grade[]).map(run) }
fs.writeFileSync(arg('--out'), JSON.stringify(out, null, 1))
for (const r of out.runs) {
  console.log(`== ${r.grade}등급 → 목표 ${r.target}등급 · 첫 시험 ${r.firstScore}점 · 끝까지 돎: ${r.ranToEnd}`)
  for (const l of r.log) console.log(`  ${l.label}: 등급 ${l.currentGrade}(${l.score}점) · 채울 칸 ${l.toFill} · 안내 근거 있음 ${l.guidanceWithFacts}/자료 부족 ${l.guidanceLacking} · 배분 ${l.coverage} · 한 것 ${l.progress ?? '-'} · 전망 ${l.outlook} · 추천 ${(l.recommend as string[]).join(',')} · 점검 ${(l.checkpoints as string[]).length}`)
  console.log(`  넣은 응답지: ${r.inputs.join(' / ') || '-'}`)
  console.log(`  점검 판정: ${r.outcomes.join(' / ') || '-'}`)
  console.log(`  조정: ${r.adjustments.join(' / ') || '-'} · 채울 칸이 바뀌어 계획을 고친 횟수 ${r.rebuilt}`)
  console.log(`  지난 시험 나중 입력(${r.lateEntry.exam}): 값이 바뀐 칸 ${r.lateEntry.cellsChanged}`)
}
