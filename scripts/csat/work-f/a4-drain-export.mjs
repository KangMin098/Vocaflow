// scripts/csat/work-f/a4-drain-export.mjs
//
// **작업 F · A-4 — 학평 분석 빈 곳을 기존 분석 드레인과 같은 청크 형식으로 뽑는다(조회만 · 파일만).**
//
// 왜 기존 `analysis-drain-export.mjs --set hakpyeong` 를 그대로 쓰지 않나:
//   · 그 스크립트는 원장 `scripts/csat/data/corpus-hakpyeong.json` 과 작업 폴더 `analysis-drain-hakpyeong/` 를
//     **실행 위치 기준**으로 읽고 쓴다(lib-drain-set). 둘 다 gitignore 이고 main-serving 의 원장은 파일럿 6문항뿐이라
//     이번 대상 13문항이 없다. main-serving 에는 쓰지 않는다(작업 F 규칙).
//   · 그래서 원장을 **DB(csat_items) 에서 대상 문항만** 만들고, 기존 드레인과 같은 상대 경로 구조를 `--root` 아래에 만든다:
//       <root>/scripts/csat/data/corpus-hakpyeong.json           (대상 문항만의 원장 — validate 의 건초더미)
//       <root>/scripts/csat/analysis-drain-hakpyeong/chunk-*.json (드레인 입력 · 같은 필드)
//     그러면 기존 validate 를 `cwd=<root>` 로 그대로 돌릴 수 있다(코드 경로는 저장소, 파일 경로는 root).
//   · 근거 단위는 기존 export 와 같은 함수(`loadVerifiedExportUnits` · `unitsForAgent` · `exportAnswerHash`)로 싣는다 —
//     적재기가 DB 현재 목록과 대조하는 값(units_version · units_hash · input_hash · answer_hash)이 같아진다.
//
// 청크 묶음은 기존 export 규칙: 유형별 · 최신 회차 먼저 · 다시 뽑는 문항(--redo)은 이름에 `redo-<시각>` 을 끼워 따로.
// raw_block 은 DB 값(이번 대상은 모두 비어 있다). body_ok=false 문항은 원문 PDF 와 대조한 결과를 분석의
// confirmed_at.note · body_recovered 로 남긴다(학습자 칸에는 쓰지 않는다).
//
// 실행(저장소 루트):
//   node scripts/csat/work-f/a4-drain-export.mjs --now 2026-11-17T09:00:00Z \
//     --items H1906G1#31,... --redo H1806G2#28,... [--supersedes <id>=<옛 out 파일>,...] [--root D:/workspace/projects/_workspace-materials/work-f-data/research/a4/drafts]
// 쓰기 = root 아래 파일만. DB 쓰기 없음. 재실행하면 같은 이름의 입력 청크를 덮는다(.out.json 은 건드리지 않는다).

import fs from 'node:fs'
import path from 'node:path'
import { createScriptClient } from '../../lib/supabase-client.mjs'
import { exportAnswerHash, loadVerifiedExportUnits, unitsForAgent } from '../lib-units-db.mjs'

const argv = process.argv.slice(2)
const arg = (n, d = null) => {
  const i = argv.indexOf(`--${n}`)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d
}
const list = (s) => String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean)
const NOW = arg('now')
if (!NOW || Number.isNaN(Date.parse(NOW))) throw new Error('--now <ISO 시각> 이 필요하다(시각은 주입한다)')
const ROOT = path.resolve(arg('root', 'D:/workspace/projects/_workspace-materials/work-f-data/research/a4/drafts'))
const REDO = new Set(list(arg('redo')))
const IDS = [...new Set([...list(arg('items')), ...REDO])]
if (!IDS.length) throw new Error('--items 또는 --redo 가 필요하다')
const SUPERSEDES = new Map(list(arg('supersedes')).map((kv) => kv.split('=')))
const REDO_TAG = NOW.replace(/[-:.]/g, '')

function loadEnv(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
loadEnv('apps/web/.env.local')
const db = createScriptClient({ quiet: false })

const must = (r, label) => {
  if (r.error) throw new Error(`${label}: ${r.error.message}`)
  if (!Array.isArray(r.data)) throw new Error(`${label}: 응답이 배열이 아니다`)
  return r.data
}
const rows = must(await db.from('csat_items').select('id,exam_id,no,section,in_scope,type_id,stem,passage,choices,answer,answers,points,high_score,body_ok,raw_block').in('id', IDS).limit(200), '문항')
const missing = IDS.filter((id) => !rows.some((r) => r.id === id))
if (missing.length) throw new Error(`DB 에 없는 문항: ${missing.join(', ')}`)
const exams = must(await db.from('csat_exams').select('id,label,year,month').in('id', [...new Set(rows.map((r) => r.exam_id))]).limit(200), '시험')
const types = must(await db.from('csat_types').select('id,name').limit(200), '유형')
const examOf = new Map(exams.map((e) => [e.id, e]))
const typeName = new Map(types.map((t) => [t.id, t.name]))

// 원장 — main-serving 의 corpus-hakpyeong.json 과 같은 필드(id · exam · exam_label · year · month …)
const corpusItems = rows.map((r) => ({
  id: r.id,
  exam: r.exam_id,
  exam_label: examOf.get(r.exam_id)?.label ?? r.exam_id,
  exam_kind: 'hakpyeong',
  year: examOf.get(r.exam_id)?.year ?? null,
  month: examOf.get(r.exam_id)?.month ?? null,
  no: r.no,
  section: r.section,
  type_id: r.type_id,
  type_name: typeName.get(r.type_id) ?? r.type_id,
  stem: r.stem,
  passage: r.passage,
  choices: r.choices,
  answer: r.answer,
  answers: r.answers,
  points: r.points,
  high_score: r.high_score,
  rescued: false,
  body_suspect: r.body_ok !== true,
  in_scope: r.in_scope,
  raw_block: r.raw_block ?? null,
})).sort((a, b) => a.id.localeCompare(b.id))

// 유형 전체 정답 분포(학평 · 사정권) — 기존 export 의 answerDist 와 같은 뜻 · 분모(keyed)를 함께
async function answerDist(typeId) {
  const all = []
  let last = null
  for (;;) {
    let q = db.from('csat_items').select('id,answer').eq('type_id', typeId).eq('in_scope', true).like('id', 'H%').order('id').limit(1000)
    if (last) q = q.gt('id', last)
    const data = must(await q, '정답 분포')
    all.push(...data)
    if (data.length < 1000) break
    last = data[data.length - 1].id
  }
  const keyed = all.filter((it) => it.answer != null)
  const by = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  for (const it of keyed) by[it.answer] = (by[it.answer] ?? 0) + 1
  return { in_scope: all.length, keyed: keyed.length, by_choice: by, note: '이 유형(학평) **전체**의 실측이다. 청크 안의 분포와 헷갈리지 말 것. 「N회」 주장은 반드시 keyed 를 분모로 쓴다.' }
}

const units = await loadVerifiedExportUnits(db, corpusItems)
const pack = (it) => {
  const u = units.get(it.id)
  if (!u) throw new Error(`${it.id}: 현재 근거 단위 목록이 없다`)
  return {
    item_id: it.id, exam: it.exam, exam_label: it.exam_label, exam_kind: it.exam_kind, no: it.no, section: it.section,
    type_id: it.type_id, type_name: it.type_name, stem: it.stem, passage: it.passage, choices: it.choices, answer: it.answer,
    points: it.points, answer_known: it.answer != null, body_ok: !it.body_suspect, raw_block: it.body_suspect ? it.raw_block : null,
    units_version: u.units_version, units_hash: u.units_hash, input_hash: u.input_hash, answer_hash: exportAnswerHash(it), units: unitsForAgent(u.units),
  }
}

const CORPUS = path.join(ROOT, 'scripts/csat/data/corpus-hakpyeong.json')
const WORK = path.join(ROOT, 'scripts/csat/analysis-drain-hakpyeong')
fs.mkdirSync(path.dirname(CORPUS), { recursive: true })
fs.mkdirSync(WORK, { recursive: true })
fs.writeFileSync(CORPUS, JSON.stringify({ report: { built_at: NOW, source: 'DB csat_items (scripts/csat/work-f/a4-drain-export.mjs)', items: corpusItems.length }, items: corpusItems }, null, 1))

const groups = new Map()
for (const it of corpusItems) {
  const key = `${REDO.has(it.id) ? 'redo' : 'new'}|${it.type_id}`
  if (!groups.has(key)) groups.set(key, [])
  groups.get(key).push(it)
}
const manifest = []
let n = 0
for (const [key, items] of [...groups.entries()].sort()) {
  const [kind, typeId] = key.split('|')
  items.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || (b.month ?? 0) - (a.month ?? 0) || a.no - b.no)
  n += 1
  const name = `chunk-${kind === 'redo' ? `redo-${REDO_TAG}-` : ''}${typeId}-${items[0].id.replace('#', '-')}.json`
  const payload = {
    chunk: n,
    corpus_built_at: NOW,
    exported_at: NOW,
    supersedes: [...new Set(items.map((it) => SUPERSEDES.get(it.id)).filter(Boolean))],
    type_id: typeId,
    type_name: items[0].type_name,
    count: items.length,
    type_answer_distribution: await answerDist(typeId),
    items: items.map(pack),
  }
  fs.writeFileSync(path.join(WORK, name), JSON.stringify(payload, null, 1))
  manifest.push({ seq: n, file: name, type_id: typeId, type_name: items[0].type_name, count: items.length, items: items.map((it) => it.id) })
}
fs.writeFileSync(path.join(WORK, '_MANIFEST.json'), JSON.stringify({ built_at: NOW, chunks: manifest }, null, 1))
console.log(`원장 ${corpusItems.length}문항 → ${CORPUS}`)
for (const m of manifest) console.log(`  ${m.file} · ${m.count}문항 · ${m.items.join(' ')}`)
