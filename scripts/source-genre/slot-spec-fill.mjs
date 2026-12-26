// scripts/source-genre/slot-spec-fill.mjs
//
// 자리 규격 기본값(W2 · SOURCE_DESIGN_demand-first §2) — source_slot_spec 한 행 = 수요원 × 띠 × 유형(DEMAND_SOURCES 의 bands × types).
//   genre_mix      = 그 유형의 기출 갈래(csat_item_genre · 평가원 in_scope) mode × register × field 몫. 띠별 기출 갈래 표가 없어(평가원 고3 802문항뿐) 모든 띠가 같은 값.
//   source_kind_mix · decade_mix · audience_mix = 그 유형 지문의 기출 출처 서지(knowledge_csat_origins · 서지 있는 것). 유형 표본 < MIN_ORIGINS 면 전체 유형 값(scope=all).
//   length_window  = 그 유형 기출 지문 낱말 수 10 ~ 90 백분위.
//   authored_only  = 그 유형 원전(서지 있는 원천) 0건 → true(처음부터 집필 · 출처 몫은 null).
//   structure_req  = 설계 §2 표의 유형별 요건 코드. edit_rules_ref = docs/source-admin/EXAM_EDIT_RULES.md. status = proposed · basis 한 줄.
// 유형 대응 = bank FACTORY_TYPE(공장 유형 → 평가원 type_id). 기출 문장은 읽지 않는다(집계 값만).
// 기본 dry-run(행 수 · 표본 출력 · work/slot-spec/rows.json). --commit 이면 넣되 이미 있는 행(키 같음)은 건드리지 않는다(사용자 확정 값 보호).
//
// 실행(cwd = D:/workspace/projects/vocaflow/main · '@/' 경로 때문에 tsconfig 를 준다):
//   pnpm dlx tsx --tsconfig D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/apps/web/tsconfig.json D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/slot-spec-fill.mjs [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { flag, selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { decadeOf } from './_origins.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const web = (p) => import(pathToFileURL(path.join(ROOT, 'apps/web/src', p)).href)
const { DEMAND_SOURCES } = await web('lib/factory/source-slots/demand-sources.ts')
const { SLOT_TYPES } = await web('lib/factory/source-slots/definition.ts')
const { FACTORY_TYPE } = await web('lib/csat/map/v5/bank.ts')

const MIN_ORIGINS = 5
const EDIT_RULES_REF = 'docs/source-admin/EXAM_EDIT_RULES.md'
const STRUCTURE_REQ = {
  order_choice: ['first_sentence_cue'],
  insert: ['reference_connective_cue'],
  implication: ['unexplained_metaphor'],
  blank: ['general_statement_slot'],
  long_reference: ['referent_chain'],
  purpose: ['letter_notice'],
  mood: ['emotion_shift_episode'],
}
const commit = flag('commit')
const db = await serviceDb()
const pages = async (build) => {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999)
    if (error) throw error
    out.push(...data)
    if (data.length < 1000) return out
  }
}
const round = (x) => Math.round(x * 1000) / 1000
const shares = (counts, n) => Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, c]) => [k, round(c / n)]))
const inc = (o, k) => { o[k] = (o[k] ?? 0) + 1 }
const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * p)))]

// 1) 기출 갈래 — 평가원 in_scope
const kice = new Set((await pages(() => db.from('csat_exams').select('id').eq('organizer', 'kice').order('id'))).map((e) => e.id))
const genre = (await pages(() => db.from('csat_item_genre').select('item_id, mode, field, register, words, csat_items!inner(type_id, exam_id, in_scope)').eq('csat_items.in_scope', true).order('item_id')))
  .filter((r) => kice.has(r.csat_items.exam_id))
const genreByType = new Map()
for (const r of genre) {
  const t = r.csat_items.type_id
  if (!genreByType.has(t)) genreByType.set(t, { n: 0, cells: {}, words: [] })
  const g = genreByType.get(t)
  if (r.mode && r.register && r.field) { g.n++; inc(g.cells, `${r.mode}|${r.register}|${r.field}`) }
  if (Number.isInteger(r.words)) g.words.push(r.words)
}

// 2) 기출 출처 서지 — 유형별(지문의 item_ids → type_id · 한 지문은 유형마다 한 번)
const origins = await pages(() => db.from('knowledge_csat_origins').select('passage_sha256, item_ids, source_year, source_kind, audience_level').not('source_title', 'is', null).order('passage_sha256'))
const typeOfItem = new Map((await selectIn(db, 'csat_items', 'id, type_id', 'id', [...new Set(origins.flatMap((o) => o.item_ids))])).map((r) => [r.id, r.type_id]))
const blankMix = () => ({ n: 0, kind: {}, decade: {}, audience: {} })
const originAll = blankMix()
const originByType = new Map()
for (const o of origins) {
  const types = new Set(o.item_ids.map((id) => typeOfItem.get(id)).filter(Boolean))
  for (const m of [originAll, ...[...types].map((t) => { if (!originByType.has(t)) originByType.set(t, blankMix()); return originByType.get(t) })]) {
    m.n++
    inc(m.kind, o.source_kind ?? 'unjudged')
    inc(m.decade, decadeOf(o.source_year))
    inc(m.audience, o.audience_level ?? 'unjudged')
  }
}

// 3) 자리 행
const specOfType = new Map()
for (const t of SLOT_TYPES) {
  const kt = FACTORY_TYPE[t]
  const g = genreByType.get(kt)
  const o = originByType.get(kt)
  const authored = !o || o.n === 0
  const scope = !authored && o.n < MIN_ORIGINS ? 'all' : 'type'
  const src = scope === 'all' ? originAll : o
  const mix = (key) => (authored ? null : { n: src.n, scope, shares: shares(src[key], src.n) })
  const words = (g?.words ?? []).slice().sort((a, b) => a - b)
  specOfType.set(t, {
    genre_mix: g?.n ? { n: g.n, cells: Object.entries(g.cells).sort((a, b) => b[1] - a[1]).map(([k, c]) => { const [mode, register, field] = k.split('|'); return { mode, register, field, share: round(c / g.n) } }) } : null,
    source_kind_mix: mix('kind'),
    decade_mix: mix('decade'),
    audience_mix: mix('audience'),
    length_window: words.length >= 5 ? { min: pct(words, 0.1), max: pct(words, 0.9), basis: `평가원 ${kt} 지문 ${words.length}개 낱말 수 10~90 백분위` } : null,
    structure_req: STRUCTURE_REQ[t] ?? [],
    edit_rules_ref: EDIT_RULES_REF,
    authored_only: authored,
    basis: `기본값(slot-spec-fill) — 갈래 = 평가원 ${kt} ${g?.n ?? 0}문항(csat_item_genre · 띠 구분 없음) · 출처 = ${authored ? `${kt} 원전 0건 → 처음부터 집필` : `서지 ${src.n}원천(${scope === 'all' ? `${kt} ${o.n}건 < ${MIN_ORIGINS} → 전체 유형` : kt})`} · 구조 요건 = 설계 §2`,
  })
}
const rows = []
for (const s of DEMAND_SOURCES) {
  const types = s.types === 'all' ? SLOT_TYPES : (s.types ?? [])
  for (const band of s.bands) for (const t of types) rows.push({ demand_source: s.id, band, item_type: t, ...specOfType.get(t), status: 'proposed' })
}

const outDir = path.join(ROOT, 'scripts/source-genre/work/slot-spec')
fs.mkdirSync(outDir, { recursive: true })
writeJson(path.join(outDir, 'rows.json'), rows)

let inserted = 0
if (commit) {
  for (let i = 0; i < rows.length; i += 200) {
    const { data, error } = await db.from('source_slot_spec').upsert(rows.slice(i, i + 200), { onConflict: 'demand_source,band,item_type', ignoreDuplicates: true }).select('item_type')
    if (error) throw error
    inserted += data.length
  }
}
const bySource = {}
for (const r of rows) inc(bySource, r.demand_source)
console.log(JSON.stringify({
  commit, rows: rows.length, by_source: bySource, inserted: commit ? inserted : null,
  authored_only: [...specOfType].filter(([, v]) => v.authored_only).map(([t]) => t),
  origin_scope_all: [...specOfType].filter(([, v]) => v.source_kind_mix?.scope === 'all').map(([t]) => t),
  no_genre: [...specOfType].filter(([, v]) => !v.genre_mix).map(([t]) => t),
  out: path.join(outDir, 'rows.json'),
}))
