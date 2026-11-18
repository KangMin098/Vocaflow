// apps/web/scripts/csat-goal-sim/materials.mts
//
// 가상 학습자 재료 읽기(run.mts 에서 떼어 냄 · LONG_B 2단계의 long-loop.mts 와 같이 쓴다) — 동작은 run.mts 의 것 그대로.
// 재료: items.jsonl(문항 · 선지 선택률 — 서버 전용 수치라 저장소에 두지 않는다) · params.json(2.1판 보정 매개변수) ·
//   평가원 듣기 과제(_v/listening) · 고3 학력평가 듣기 과제(개발 DB 문항 대응표를 조회한 파일).
import fs from 'node:fs'
import path from 'node:path'

import { parseExamId } from '../../src/lib/csat/exam-id'
import type { Profile } from '../../src/lib/csat/goal-sim/cohort'
import type { Criterion, SimExam, SimItem } from '../../src/lib/csat/goal-sim/model'
import { isTaskId, levelOfWrongRate, type TaskId } from '../../src/lib/csat/map/v5/definition'
/* eslint-disable @typescript-eslint/ban-ts-comment -- 저장소 스크립트(형 선언이 없는 자바스크립트 모듈)를 가져온다 */
// @ts-ignore
import { loadListeningTasks } from '../../../../scripts/csat/virtual/materials.mjs'
// @ts-ignore
import { TYPE_OFFSETS, withB } from '../../../../scripts/csat/virtual/model.mjs'
/* eslint-enable @typescript-eslint/ban-ts-comment */

export interface SimParams { rev: string; a: number; c: number; mu: number; sigma: number; aByGroup?: Record<string, number> }
export interface Materials {
  params: SimParams
  profiles: Profile[]
  /** 그 기준의 회차(최근 것부터) · 건너뛴 회차 수 */
  examsOf: (c: Criterion) => { exams: SimExam[]; skipped: number }
  skipped: Record<string, string>
}

interface Raw { item_id: string; exam_id: string; no: number; section: 'reading' | 'listening'; type_id: string | null; answer: number; points: number; primary_task: string | null; observed: { choice_rates?: number[] } | null }

export function loadMaterials(dirs: { materials: string; v2: string; listening: string; g3Listening: string }): Materials {
  const params = JSON.parse(fs.readFileSync(path.join(dirs.v2, 'params.json'), 'utf8')) as SimParams
  const LT: Map<string, { task: string | null }> = loadListeningTasks(dirs.listening)
  const G3L: Record<string, string> = JSON.parse(fs.readFileSync(dirs.g3Listening, 'utf8')).items
  const byExam = new Map<string, Raw[]>()
  for (const line of fs.readFileSync(path.join(dirs.materials, 'items.jsonl'), 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line) as Raw
    const list = byExam.get(r.exam_id) ?? []
    list.push(r); byExam.set(r.exam_id, list)
  }
  const labelOf = new Map<string, string>((JSON.parse(fs.readFileSync(path.join(dirs.materials, 'exams.json'), 'utf8')) as { id: string; label: string }[]).map((e) => [e.id, e.label]))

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
  return {
    params, profiles, skipped,
    examsOf: (c) => {
      const ids = [...byExam.keys()].filter((id) => c.ofExam(id)).sort((a, b) => order(b) - order(a))
      const exams = ids.map(examOf).filter((e): e is SimExam => e !== null)
      return { exams, skipped: ids.length - exams.length }
    },
  }
}
