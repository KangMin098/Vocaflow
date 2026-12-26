// scripts/play/bundle/series/judge-combine.mjs
// 조각별 판정(최종 답 JSON)을 한 판정 파일로 합친다. 판정 내용은 바꾸지 않는다.
//   node scripts/play/bundle/series/judge-combine.mjs <judge-input.json> <model> <out.json> <part-answer.txt>...
// - judge_model 은 실제로 부른 모델 이름(CLI -m 값)으로 적고, 판정자가 스스로 적은 이름은 self_reported_models 에 남긴다.
// - judged_at 은 조각 답 파일이 쓰인 실제 시각 중 가장 늦은 것(판정자가 적은 시각은 믿지 않는다).
// - 입력의 모든 묶음·책을 다뤘는지 확인하고, 빠지면 실패한다.
import fs from 'node:fs'
import { parseJudge } from './merge.mjs'

const [inPath, model, outPath, ...answers] = process.argv.slice(2)
if (!answers.length) { console.error('사용: judge-combine.mjs <judge-input> <model> <out> <answer>...'); process.exit(2) }
const input = JSON.parse(fs.readFileSync(inPath, 'utf8'))
const series = []
const selfModels = new Set()
let latest = 0
for (const f of answers) {
  const j = parseJudge(fs.readFileSync(f, 'utf8'))
  selfModels.add(j.judge_model)
  latest = Math.max(latest, fs.statSync(f).mtimeMs)
  series.push(...j.series)
}
const byId = new Map(series.map((s) => [s.series_id, s]))
const missing = []
for (const s of input.series) {
  const j = byId.get(s.series_id)
  if (!j) { missing.push(s.series_id); continue }
  const ids = new Set((j.members ?? []).map((m) => m.book_id))
  for (const m of s.members) if (!ids.has(m.book_id)) missing.push(`${s.series_id}/${m.book_id}`)
}
if (missing.length) { console.error(`빠진 판정 ${missing.length}: ${missing.slice(0, 10).join(', ')}`); process.exit(1) }
const doc = { schema: 'vocaflow/play-series-judgement@1', judge_model: model, self_reported_models: [...selfModels], judged_at: new Date(latest).toISOString(), review_kind: 'ai_review', parts: answers.length, series: input.series.map((s) => byId.get(s.series_id)) }
fs.writeFileSync(outPath, JSON.stringify(doc, null, 1) + '\n')
const acc = doc.series.filter((s) => s.verdict === 'accept')
console.log(JSON.stringify({ series: doc.series.length, accept: acc.length, reject: doc.series.length - acc.length, kept_members: acc.reduce((n, s) => n + s.members.filter((m) => m.keep).length, 0), dropped_members_in_accepted: acc.reduce((n, s) => n + s.members.filter((m) => !m.keep).length, 0) }))
