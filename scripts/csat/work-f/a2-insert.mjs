// scripts/csat/work-f/a2-insert.mjs
//
// **작업 F · A-2 — 교정 새 판을 csat_item_analyses 에 「새 행 insert」 로만 올린다(기본 미리보기 · --commit 으로만 쓴다).**
//
// 왜 analysis-drain-import.mjs 를 쓰지 않나: 평가원 집합에서 그 적재기는 새 행을 넣은 뒤 **3인 검수를 올리고 published 로 바꾸며**
// 유형 리포트(csat_type_reports)를 upsert 한다. 이번 새 판은 status in_review 로 넣기만 하고(리드 지시 · 작업 F 규칙: 기존 행 UPDATE 금지),
// 발행 전환 · 검수 행 · 유형 리포트는 건드리지 않는다. 학평 쪽도 같은 길로 맞춘다(draft 로 넣고 고쳐 쓰는 단계 없이 처음부터 in_review).
//
// 지키는 것
//   · 새 version = 그 문항 **모든 행의 최대 + 1**(UNIQUE(item_id, version)) — 넣기 직전에 다시 읽는다
//   · 발행 판본이 파일을 만든 뒤 바뀌었으면(base_version ≠ 지금 최신 발행) 그 문항은 넣지 않는다
//   · 학평: units_hash 가 지금 근거 단위 목록과 다르면 넣지 않는다
//   · 게이트: analysis-drain-validate 를 집합마다 돌려 **내용 규칙 오류가 0** 일 때만 진행한다.
//     「검수 소견이 틀로 찍혔다」 규칙만은 예외로 센다 — 이 새 판의 reviews 는 기계 재검사 기록이고, 발행 전 독립 검수가 따로 붙는다
//   · 이미 같은 analyst_run 으로 들어간 문항은 건너뛴다(재실행 안전)
//
// 실행(저장소 루트): node scripts/csat/work-f/a2-insert.mjs [--root D:/workspace/projects/_workspace-materials/work-f-data/research/a2/new-version] [--source a2-fix-20261117] [--commit]
// 출력: <root>/insert-report.json(미리보기 · 실제 넣은 행 id)

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createScriptClient } from '../../lib/supabase-client.mjs'
import { loadCurrentUnits } from '../lib-units-db.mjs'

const argv = process.argv.slice(2)
const ri = argv.indexOf('--root')
const ROOT = path.resolve(ri >= 0 ? argv[ri + 1] : 'D:/workspace/projects/_workspace-materials/work-f-data/research/a2/new-version')
const COMMIT = argv.includes('--commit')
const si = argv.indexOf('--source')
// 묶음 표지 — 1차 a2-fix-20261117 · 2차(독립 검수 revise 반영) a2-fix2-20261117
const SOURCE = si >= 0 ? argv[si + 1] : 'a2-fix-20261117'
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const ENV_FILE = path.join(REPO, 'apps/web/.env.local')

function loadEnv(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
loadEnv(ENV_FILE)
const db = createScriptClient({ quiet: false })
const SETS = { kice: 'analysis-drain', hakpyeong: 'analysis-drain-hakpyeong' }

// ① 게이트 — 내용 규칙 오류 0
const gate = {}
for (const set of Object.keys(SETS)) {
  let out = ''
  try {
    out = execFileSync(process.execPath, [path.join(REPO, 'scripts/csat/analysis-drain-validate.mjs'), '--set', set], { cwd: path.join(ROOT, set), encoding: 'utf8', env: process.env })
  } catch (e) {
    out = String(e.stdout ?? '') + String(e.stderr ?? '')
  }
  const errors = out.split('\n').filter((l) => l.includes('✗'))
  const content = errors.filter((l) => !l.includes('틀로 찍은'))
  gate[set] = { errors: errors.length, content_errors: content.length, template_review_errors: errors.length - content.length }
  if (content.length) {
    console.log(`✗ ${set} 게이트 내용 오류 ${content.length} — 넣지 않는다`)
    for (const l of content.slice(0, 20)) console.log('  ' + l.trim())
    process.exit(1)
  }
}
console.log('게이트(내용 규칙):', JSON.stringify(gate))

// ② 새 판 모으기
const rows = []
for (const [set, work] of Object.entries(SETS)) {
  const dir = path.join(ROOT, set, 'scripts/csat', work)
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.out.json')).sort()) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    for (const a of j.analyses) rows.push({ set, file: f, a })
  }
}
const ids = rows.map((r) => r.a.item_id)
const existing = []
for (let i = 0; i < ids.length; i += 50) {
  const { data, error } = await db.from('csat_item_analyses').select('item_id,version,status,analyst_run').in('item_id', ids.slice(i, i + 50)).limit(1000)
  if (error) throw new Error(`판본 조회: ${error.message}`)
  if ((data ?? []).length >= 1000) throw new Error('판본 조회: 한 묶음이 1000행에 닿았다')
  existing.push(...data)
}
const hakIds = ids.filter((id) => id.startsWith('H'))
const units = hakIds.length ? await loadCurrentUnits(db, hakIds) : new Map()

const plan = []
const skipped = []
for (const { set, file, a } of rows) {
  const mine = existing.filter((r) => r.item_id === a.item_id)
  const maxV = Math.max(0, ...mine.map((r) => r.version))
  const pubV = Math.max(0, ...mine.filter((r) => r.status === 'published').map((r) => r.version))
  if (mine.some((r) => r.analyst_run === a.analyst_run)) { skipped.push({ item_id: a.item_id, reason: '같은 analyst_run 행이 이미 있다(재실행)' }); continue }
  // 1차 새 판은 발행 판을 바탕으로(base_kind 없음 · 지금 최신 발행이 base 여야), 2차는 1차 새 판을 바탕으로 만들었다
  // (base_kind 'latest' · 그 뒤로 더 새 행이 생기지 않았어야 — 누가 그사이 다른 판을 넣었으면 그 판을 보지 못한 채 덮는 셈이다)
  if (a.base_kind === 'latest') {
    if (maxV !== a.base_version) { skipped.push({ item_id: a.item_id, reason: `바탕 판 뒤에 새 판이 생겼다(파일 v${a.base_version} · 지금 최대 v${maxV})` }); continue }
  } else if (pubV !== a.base_version) { skipped.push({ item_id: a.item_id, reason: `발행 판본이 바뀌었다(파일 v${a.base_version} · 지금 v${pubV})` }); continue }
  if (set === 'hakpyeong' && units.get(a.item_id)?.units_hash !== a.units_hash) { skipped.push({ item_id: a.item_id, reason: '근거 단위 목록이 바뀌었다' }); continue }
  plan.push({
    set, file,
    row: {
      item_id: a.item_id,
      version: maxV + 1,
      status: 'in_review',
      source: SOURCE, // 이 묶음을 찾는 표지(다른 교정 묶음과 같은 방식)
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
      ...(set === 'hakpyeong' ? { units_version: a.units_version, units_hash: a.units_hash } : {}),
    },
  })
}
const report = { mode: COMMIT ? 'commit' : 'preview', gate, planned: plan.length, skipped, inserted: [] }
console.log(`넣을 새 판 ${plan.length}(평가원 ${plan.filter((p) => p.set === 'kice').length} · 학평 ${plan.filter((p) => p.set === 'hakpyeong').length}) · 건너뜀 ${skipped.length}`)

if (COMMIT) {
  // 한 행씩 insert(POST 는 재시도하지 않는다 — supabase-client §멱등성). 실패하면 그 자리에서 멈추고 넣은 것까지 기록한다
  for (const p of plan) {
    const { data, error } = await db.from('csat_item_analyses').insert(p.row).select('id,item_id,version,status').single()
    if (error) {
      report.error = `${p.row.item_id} v${p.row.version}: ${error.message}`
      console.log(`✗ ${report.error} — 멈춘다(넣은 ${report.inserted.length}행은 insert-report.json)`)
      break
    }
    report.inserted.push(data)
  }
  console.log(`넣음 ${report.inserted.length}행(status in_review)`)
} else {
  report.preview = plan.map((p) => ({ item_id: p.row.item_id, version: p.row.version, set: p.set }))
  console.log('미리보기 — 아무것도 쓰지 않았다. 넣으려면 --commit')
}
fs.writeFileSync(path.join(ROOT, 'insert-report.json'), JSON.stringify(report, null, 2))
if (report.error) process.exit(1)
