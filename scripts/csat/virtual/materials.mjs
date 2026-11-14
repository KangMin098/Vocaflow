// scripts/csat/virtual/materials.mjs
// 보정 재료 읽기(트랙 A 의 _v/materials — 읽기만). 파일만 읽는다(DB · 비밀값 접근 없음).
import fs from 'node:fs'
import path from 'node:path'

export const HOLDOUT = ['2026', 'M2609', '2024', 'M2309', '2022']
const LEVEL = (wrong) => (wrong < 0.15 ? 1 : wrong < 0.35 ? 2 : wrong < 0.55 ? 3 : 4)

/** 회차별 문항(45) + 실제 등급 비율 — 절대평가 · 통계 45문항 · 비율이 모두 있는 회차만 */
export function loadExams(dir) {
  const byExam = new Map()
  for (const line of fs.readFileSync(path.join(dir, 'items.jsonl'), 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line)
    if (!r.observed || r.observed.choice_rates?.length !== 5) continue
    const rates = r.observed.choice_rates
    const prs = rates[r.answer - 1]
    const list = byExam.get(r.exam_id) ?? []
    list.push({ item_id: r.item_id, no: r.no, section: r.section, type_id: r.type_id ?? `L${r.no}`, task: r.primary_task ?? null, answer: r.answer, points: r.points, prs, rates, level: LEVEL(1 - prs), official: r.official?.error_rate ?? null, index: r.index ?? null })
    byExam.set(r.exam_id, list)
  }
  const exams = []
  for (const g of JSON.parse(fs.readFileSync(path.join(dir, 'grade-ratios.json'), 'utf8'))) {
    const items = byExam.get(g.exam_id)
    if (g.grading === 'relative' || !Array.isArray(g.ratios) || g.ratios.length !== 9 || !items || items.length !== 45) continue
    items.sort((x, y) => x.no - y.no)
    exams.push({ exam_id: g.exam_id, label: g.label, ratios: g.ratios, items, holdout: HOLDOUT.includes(g.exam_id) })
  }
  return exams
}

/** 유형 평균 정답률(보정 회차만으로) — 새 문항 · 「유형 평균만」 기준선에 쓴다 */
export function typeMeans(exams) {
  const acc = new Map()
  for (const ex of exams) for (const it of ex.items) { const a = acc.get(it.type_id) ?? [0, 0]; a[0] += it.prs; a[1]++; acc.set(it.type_id, a) }
  const all = [...acc.values()].reduce((s, a) => [s[0] + a[0], s[1] + a[1]], [0, 0])
  return { of: (type) => { const a = acc.get(type); return a ? a[0] / a[1] : all[0] / all[1] }, n: (type) => acc.get(type)?.[1] ?? 0 }
}
