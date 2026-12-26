// scripts/csat/work-f/a4-insert.mjs
//
// **작업 F · A-4 — 학평 분석 초안을 csat_item_analyses 에 「새 행 insert」 로만 올린다(기본 미리보기 · --commit 으로만 쓴다).**
//
// 왜 analysis-drain-import.mjs 를 쓰지 않나: 학평 집합에서 그 적재기는 새 행을 **draft 로 넣은 뒤 같은 행을 in_review 로 UPDATE** 하고,
// 같은 실행에서 유형 리포트(csat_type_reports)를 upsert 할 수 있다. 작업 F 규칙(기존 행 UPDATE · 덮어쓰기 금지)에 맞춰
// 처음부터 status in_review 로 insert 만 한다. 발행 · 검수 행 · 유형 리포트는 건드리지 않는다.
//
// 지키는 것
//   · 새 version = 그 문항 **모든 행의 최대 + 1**(분석이 없던 문항은 1) — 넣기 직전에 다시 읽는다
//   · 근거 단위: 초안의 units_hash 가 지금 DB 목록과 다르면 넣지 않는다
//   · 원문 · 정답: 입력 청크의 input_hash · answer_hash 가 지금 DB 값과 다르면 넣지 않는다(초안을 쓴 뒤 문항이 바뀌었다)
//   · 게이트: drafts 폴더를 cwd 로 analysis-drain-validate --set hakpyeong 을 돌려 **오류 0** 일 때만 진행
//   · --exclude 로 뺄 문항(기본 H1906G1#32 — 선지 ① 정정 결정 대기)
//   · 같은 analyst_run 의 행이 이미 있으면 건너뛴다(재실행 안전)
//
// 실행(저장소 루트): node scripts/csat/work-f/a4-insert.mjs [--root D:/workspace/projects/_workspace-materials/work-f-data/research/a4/drafts] [--exclude H1906G1#32] [--commit]

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createScriptClient } from '../../lib/supabase-client.mjs'
import { loadCurrentAnswerHashes, loadCurrentUnits } from '../lib-units-db.mjs'

const argv = process.argv.slice(2)
const arg = (n, d = null) => {
  const i = argv.indexOf(`--${n}`)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d
}
const ROOT = path.resolve(arg('root', 'D:/workspace/projects/_workspace-materials/work-f-data/research/a4/drafts'))
const EXCLUDE = new Set(String(arg('exclude', 'H1906G1#32')).split(',').map((s) => s.trim()).filter(Boolean))
const COMMIT = argv.includes('--commit')
const SOURCE = 'a4-fill-20261117'
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
for (const line of fs.existsSync(path.join(REPO, 'apps/web/.env.local')) ? fs.readFileSync(path.join(REPO, 'apps/web/.env.local'), 'utf8').split(/\r?\n/) : []) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createScriptClient({ quiet: false })
const WORK = path.join(ROOT, 'scripts/csat/analysis-drain-hakpyeong')

// ① 게이트
let out = ''
try {
  out = execFileSync(process.execPath, [path.join(REPO, 'scripts/csat/analysis-drain-validate.mjs'), '--set', 'hakpyeong'], { cwd: ROOT, encoding: 'utf8', env: process.env })
} catch (e) {
  out = String(e.stdout ?? '') + String(e.stderr ?? '')
}
const errors = out.split('\n').filter((l) => l.includes('✗'))
if (errors.length) {
  console.log(`✗ 게이트 오류 ${errors.length} — 넣지 않는다`)
  for (const l of errors.slice(0, 20)) console.log('  ' + l.trim())
  process.exit(1)
}
console.log('게이트: 오류 0')

// ② 초안 · 입력 해시
const drafts = []
const inputOf = new Map()
for (const f of fs.readdirSync(WORK).filter((x) => x.startsWith('chunk-') && x.endsWith('.json') && !x.endsWith('.out.json')).sort()) {
  for (const it of JSON.parse(fs.readFileSync(path.join(WORK, f), 'utf8')).items) inputOf.set(it.item_id, it)
}
for (const f of fs.readdirSync(WORK).filter((x) => x.endsWith('.out.json')).sort()) {
  const j = JSON.parse(fs.readFileSync(path.join(WORK, f), 'utf8'))
  for (const a of j.analyses) drafts.push({ file: f, a: { ...a, analyst_run: a.analyst_run ?? j.analyst_run } })
}
const ids = drafts.map((d) => d.a.item_id)
const { data: existing, error } = await db.from('csat_item_analyses').select('item_id,version,status,analyst_run').in('item_id', ids).limit(500)
if (error) throw new Error(error.message)
const units = await loadCurrentUnits(db, ids)
const answers = await loadCurrentAnswerHashes(db, ids)

const plan = []
const skipped = []
for (const { file, a } of drafts) {
  const id = a.item_id
  if (EXCLUDE.has(id)) { skipped.push({ item_id: id, reason: '제외 목록(--exclude)' }); continue }
  const mine = existing.filter((r) => r.item_id === id)
  if (mine.some((r) => r.analyst_run === a.analyst_run)) { skipped.push({ item_id: id, reason: '같은 analyst_run 행이 이미 있다(재실행)' }); continue }
  const u = units.get(id)
  const inp = inputOf.get(id)
  if (!u || u.units_hash !== a.units_hash) { skipped.push({ item_id: id, reason: '근거 단위 목록이 바뀌었다' }); continue }
  if (!inp || inp.input_hash !== u.input_hash) { skipped.push({ item_id: id, reason: '초안을 쓴 뒤 원문이 바뀌었다' }); continue }
  if (inp.answer_hash !== answers.get(id)) { skipped.push({ item_id: id, reason: '초안을 쓴 뒤 정답이 바뀌었다' }); continue }
  plan.push({
    file,
    row: {
      item_id: id,
      version: Math.max(0, ...mine.map((r) => r.version)) + 1,
      status: 'in_review',
      source: SOURCE,
      analyst_run: a.analyst_run,
      measured_ability: a.measured_ability,
      design_intent: a.design_intent,
      answer_locus: a.answer_locus ?? null,
      choice_analysis: a.choices ?? [],
      solve_procedure: a.solve_procedure ?? [],
      time_budget_sec: a.time_budget_sec ?? null,
      difficulty: a.difficulty ?? null,
      required_vocab: a.required_vocab ?? [],
      answer_unknown: a.answer_unknown === true,
      body_recovered: a.body_recovered === true,
      units_version: a.units_version,
      units_hash: a.units_hash,
    },
  })
}
const report = { mode: COMMIT ? 'commit' : 'preview', planned: plan.map((p) => ({ item_id: p.row.item_id, version: p.row.version })), skipped, inserted: [] }
console.log(`넣을 초안 ${plan.length} · 건너뜀 ${skipped.length}`)
for (const p of plan) console.log(`  ${p.row.item_id} → v${p.row.version} in_review`)
for (const s of skipped) console.log(`  · ${s.item_id}: ${s.reason}`)
if (COMMIT) {
  for (const p of plan) {
    const { data, error: e } = await db.from('csat_item_analyses').insert(p.row).select('id,item_id,version,status').single()
    if (e) { report.error = `${p.row.item_id}: ${e.message}`; console.log(`✗ ${report.error} — 멈춘다`); break }
    report.inserted.push(data)
  }
  console.log(`넣음 ${report.inserted.length}행(status in_review · source ${SOURCE})`)
} else console.log('미리보기 — 아무것도 쓰지 않았다. 넣으려면 --commit')
fs.writeFileSync(path.join(path.dirname(ROOT), 'a4-insert-report.json'), JSON.stringify(report, null, 2))
if (report.error) process.exit(1)
