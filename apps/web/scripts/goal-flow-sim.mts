// apps/web/scripts/goal-flow-sim.mts
//
// 목표 도달 관리(v5) — 가상 학습자(2.1판)로 4주 흐름이 끝까지 도는지 확인한다(S6 완료 기준 6).
// **합성 · 동작 확인용이다.** 실제 통계 · 학습자 기록과 섞지 않는다 — DB 를 읽지도 쓰지도 않고 결과는 파일로만 남긴다.
//   pnpm --filter web exec tsx scripts/goal-flow-sim.mts --materials <_v/materials> --v2 <_v/v2> --listening <_v/listening> --out <file.json>
// 흐름: 응답지 1개(찍음 표시 포함) → 지도 → 채울 칸 → 계획 저장 → 주마다 기출 풀이 → 2주 점검 → (안 채워지면 첫 제안을 고름) → 4주 차에 새 시험 → 달라진 것 · 전망.
// 가정(전부 가정값): 연습한 칸은 주마다 능력값이 +0.15 오른다 · 맞힐 확률 0.4 미만인 문항의 절반은 「찍음」 으로 표시한다.
import fs from 'node:fs'
import path from 'node:path'

import type { LearnerRecord, RecordItem } from '../src/lib/csat/map/v5/cells'
import { composeGoalReach, type ComposeInput, type GoalReachView } from '../src/lib/csat/map/v5/compose'
import type { PoolItem } from '../src/lib/csat/map/v5/check'
import { cellId, isTaskId, type CellId, type Grade, type Level, type TaskId } from '../src/lib/csat/map/v5/definition'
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
const exams: { exam_id: string; items: SimItem[] }[] = loadExams(arg('--materials')).map((e: { exam_id: string; items: SimItem[] }) => ({ exam_id: e.exam_id, items: withB(e.items, params) }))
const taskOf = (it: SimItem): TaskId | null => { const t = it.section === 'listening' ? LT.get(it.item_id)?.task ?? null : it.task; return isTaskId(t) ? t : null }
const pool: (PoolItem & { sim: SimItem })[] = exams.flatMap((e) => e.items.filter((it) => it.section === 'reading' && taskOf(it)).map((it) => ({ itemId: it.item_id, cell: cellId(taskOf(it)!, it.level as Level), examId: e.exam_id, no: it.no, sim: it })))
const byId = new Map(pool.map((p) => [p.itemId, p]))
const DAY = 86_400_000, START = Date.parse('2026-09-01T03:00:00.000Z')
const at = (d: number, h = 0) => new Date(START + d * DAY + h * 3_600_000).toISOString()
const GAIN = 0.15

function run(grade: Grade) {
  const first = exams.find((e) => e.exam_id === '2024')!, later = exams.find((e) => e.exam_id === '2026')!
  const theta: number = generateGrade({ items: first.items, grade, n: 1, seed: `flow|${grade}`, type: 'balanced', params })[0].theta
  const rand: () => number = rng(`goal-flow|${grade}`)
  const boost: Record<string, number> = {}
  const pOf = (it: SimItem) => pCorrect(theta + (boost[`${taskOf(it)}-D${it.level}`] ?? 0), it.b, it.a, params.c)
  const sheet = (ex: { exam_id: string; items: SimItem[] }, day: number): { rec: LearnerRecord; total: number } => {
    let total = 0
    const items: RecordItem[] = ex.items.map((it) => { const p = pOf(it), correct = rand() < p; if (correct) total += it.points; return { itemId: it.item_id, task: taskOf(it), level: it.level as Level, correct, mark: p < 0.4 && rand() < 0.5 ? 'guess' : 'none', seenBefore: false } })
    return { rec: { id: `exam:${ex.exam_id}`, kind: 'exam', takenAt: at(day), enteredAt: at(day, 10), marksAsked: true, items }, total }
  }
  const solve = (itemId: string, day: number, kind: 'app' | 'check'): LearnerRecord => { const it = byId.get(itemId)!.sim; return { id: `${kind}:${itemId}:${day}`, kind, takenAt: at(day, 5), enteredAt: at(day, 5), marksAsked: false, items: [{ itemId, task: taskOf(it), level: it.level as Level, correct: rand() < pOf(it), mark: 'none', seenBefore: false }] } }

  const target = (grade - 1) as Grade
  const t0 = sheet(first, 0)
  const records: LearnerRecord[] = [t0.rec]
  const scores: ComposeInput['scores'] = [{ takenAt: t0.rec.takenAt, total: t0.total, grade: null, source: 'sheet' }]
  let choices: PlanChoice[] = [], planAsOf: string | null = null
  const methodHistory: Record<string, MethodId[]> = {}
  const checks: ComposeInput['checks'] = []
  const solved = new Set<string>(first.items.map((i) => i.item_id))
  const view = (day: number): GoalReachView => composeGoalReach({ asOf: at(day, 12), goal: { targetGrade: target, targetDate: at(56).slice(0, 10), weeklyMinutes: 300 }, records, scores, choices, dailyBasics: false, planAsOf, methodHistory, pool, solved: [...solved], checks })

  const log: Record<string, unknown>[] = []
  const snap = (label: string, v: GoalReachView) => log.push({ label, stage: v.stage, currentGrade: v.current.grade, score: v.current.score, toFill: v.gap?.order.length ?? null, firstCells: v.gap?.order.slice(0, 4).map((g) => `${g.cell} ${g.status.correct}/${g.status.n} ${g.status.state}`), coverage: v.alloc ? +v.alloc.coverage.toFixed(2) : null, outlook: v.outlook?.level ?? null, reasons: v.outlook?.reasons ?? [], progress: v.progress, todo: v.todo.map((t) => `${t.cell}:${t.items.length}/${t.planned}`), dueChecks: v.dueChecks.map((d) => d.cell), checks: v.checks.map((c) => `${c.cell}:${c.result.outcome}`), changes: v.changes.cells.length })
  let v = view(0)
  snap('0일 — 응답지 1개', v)
  planAsOf = at(0, 12); v = view(0)
  snap('0일 — 계획 저장(운영 기준량 그대로)', v)
  const outcomes: string[] = [], adjustments: string[] = []
  let nextCheckId = 1
  for (let week = 1; week <= 4; week++) {
    v = view((week - 1) * 7)
    const slot = v.alloc?.weeks.find((w) => w.week === week)
    for (const cell of slot?.cells ?? []) {
      const line = v.lines.find((l) => l.cell === cell)!
      // 화면이 주는 「이번 주에 풀 기출」 그대로(점검용으로 남겨 둔 문항은 빠져 있다)
      const fresh = v.todo.find((t) => t.cell === cell)?.items ?? []
      void line
      fresh.forEach((p, i) => { records.push(solve(p.itemId, (week - 1) * 7 + 1 + (i % 5), 'app')); solved.add(p.itemId) })
      boost[cell] = (boost[cell] ?? 0) + GAIN
    }
    v = view(week * 7 - 1)
    for (const due of v.dueChecks) {
      const id = nextCheckId++
      checks.push({ id, kind: due.kind, cell: due.cell, method: v.lines.find((l) => l.cell === due.cell)?.method ?? 'basic', dueOn: due.dueOn, items: due.items.map((i) => i.itemId), shortOfItems: due.shortOfItems, createdAt: at(week * 7 - 1, 12), resolved: false })
      for (const it of due.items) { const r = solve(it.itemId, week * 7 - 1, 'check'); r.takenAt = at(week * 7 - 1, 13); r.enteredAt = r.takenAt; records.push(r); solved.add(it.itemId) }
    }
    v = view(week * 7)
    for (const c of v.checks) {
      const saved = checks.find((x) => x.id === c.id)!
      if (saved.resolved || c.result.outcome === 'pending') continue
      saved.resolved = true
      outcomes.push(`${week}주 ${c.cell} ${c.result.outcome} (${c.result.after.count[0]}/${c.result.after.count[1]})`)
      if (c.result.outcome === 'not_filled' && c.result.proposals.length) {
        const pick = c.result.proposals[0]
        methodHistory[c.cell] = [...(methodHistory[c.cell] ?? []), (saved.method ?? 'basic') as MethodId]
        if (pick.method) choices = [...choices.filter((x) => x.cell !== c.cell), { cell: c.cell as CellId, method: pick.method }]
        adjustments.push(`${c.cell}: ${pick.label}`)
      }
    }
    if (week === 4) { const t1 = sheet(later, 27); records.push(t1.rec); scores.push({ takenAt: t1.rec.takenAt, total: t1.total, grade: null, source: 'sheet' }) }
    v = view(week * 7)
    snap(`${week}주 끝`, v)
  }
  // 지난 시험을 나중에 넣기 — 2주 차 날짜의 응답지를 4주 뒤에 입력해도 그 자리에 들어가는가
  const mid = exams.find((e) => e.exam_id === 'M2609')!
  const beforeLate = view(28)
  const lateSheet = sheet(mid, 10)
  lateSheet.rec.enteredAt = at(29)
  records.push(lateSheet.rec)
  const afterLate = view(28)
  return {
    grade, target, theta, firstScore: t0.total, log, outcomes, adjustments,
    lateEntry: { enteredAt: lateSheet.rec.enteredAt, takenAt: lateSheet.rec.takenAt, windowRecordsBefore: beforeLate.map.window.records, windowRecordsAfter: afterLate.map.window.records, cellsChanged: Object.keys(afterLate.map.cells).filter((c) => JSON.stringify(afterLate.map.cells[c]) !== JSON.stringify(beforeLate.map.cells[c])).length },
    ranToEnd: log.length === 6 && log.every((l) => l.stage === 'ready'),
  }
}

const out = { synthetic: true, note: '합성 · 동작 확인용. 실제 통계 · 학습자 기록과 분리 저장(파일만 · DB 미사용). 능력 상승 0.15/주와 찍음 표시 비율은 가정값이다.', generatedBy: 'apps/web/scripts/goal-flow-sim.mts', runs: ([2, 3, 5] as Grade[]).map(run) }
fs.writeFileSync(arg('--out'), JSON.stringify(out, null, 1))
for (const r of out.runs) {
  console.log(`== ${r.grade}등급 → 목표 ${r.target}등급 · 첫 시험 ${r.firstScore}점 · 끝까지 돎: ${r.ranToEnd}`)
  for (const l of r.log) console.log(`  ${l.label}: 등급 ${l.currentGrade}(${l.score}점) · 채울 칸 ${l.toFill} · 배분 ${l.coverage} · 전망 ${l.outlook} · 점검 ${(l.checks as string[]).join(' ') || '-'} · 달라진 칸 ${l.changes}`)
  console.log(`  점검 결과: ${r.outcomes.join(' / ') || '-'}`)
  console.log(`  조정: ${r.adjustments.join(' / ') || '-'}`)
  console.log(`  지난 시험 나중 입력: 창 기록 ${r.lateEntry.windowRecordsBefore} → ${r.lateEntry.windowRecordsAfter} · 값이 바뀐 칸 ${r.lateEntry.cellsChanged}`)
}
