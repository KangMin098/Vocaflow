// scripts/source-genre/origins-summary.mjs
//
// 기출 원천 서지 집계 ④ — 「유형 × 원천 종류 × 분야 × 출간 연대」. 서지가 있는(source_title not null) 원천 행만.
// 유형 = 그 지문의 item_ids → csat_items.type_id. 한 지문이 여러 문항(장문 세트)이면 유형마다 한 번씩 센다(같은 유형은 한 번).
// 비어 있는 판정 값은 'unjudged', 연도 없음은 'unknown'. 읽기만 한다(DB 쓰기 없음 · 기출 문장 안 읽음).
// 출력: --out <dir>(기본 scripts/source-genre/work/origins-summary) 에 origins-summary.json · origins-summary.md.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/origins-summary.mjs [--out <dir>]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { arg, selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { decadeOf } from './_origins.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const outDir = arg('out') ?? path.join(ROOT, 'scripts/source-genre/work/origins-summary')

const db = await serviceDb()
const read = async (cols) => {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('knowledge_csat_origins').select(cols).not('source_title', 'is', null).order('passage_sha256').range(from, from + 999)
    if (error) return { error }
    rows.push(...data)
    if (data.length < 1000) return { rows }
  }
}
const BASE = 'passage_sha256, item_ids, status, source_year, field'
let res = await read(`${BASE}, source_kind, audience_level, oa_status`)
const newColumns = !res.error
if (res.error) res = await read(BASE)
if (res.error) throw res.error
const origins = res.rows

const itemIds = [...new Set(origins.flatMap((o) => o.item_ids))]
const typeOf = new Map((await selectIn(db, 'csat_items', 'id, type_id', 'id', itemIds)).map((r) => [r.id, r.type_id]))

const U = (v) => v ?? 'unjudged'
const cube = new Map() // type|kind|field|decade → n
const margin = { type: {}, source_kind: {}, field: {}, decade: {}, audience_level: {}, oa_status: {}, status: {} }
const inc = (o, k) => { o[k] = (o[k] ?? 0) + 1 }
let noType = 0
for (const o of origins) {
  const types = [...new Set(o.item_ids.map((id) => typeOf.get(id)).filter(Boolean))]
  if (!types.length) { noType++; types.push('unknown_type') }
  const kind = U(o.source_kind), field = U(o.field), decade = decadeOf(o.source_year)
  for (const k of ['source_kind', 'field', 'audience_level', 'oa_status', 'status']) inc(margin[k], U(o[k]))
  inc(margin.decade, decade)
  for (const t of types) {
    inc(margin.type, t)
    const key = [t, kind, field, decade].join('|')
    cube.set(key, (cube.get(key) ?? 0) + 1)
  }
}
const rows = [...cube].map(([k, n]) => { const [type, source_kind, field, decade] = k.split('|'); return { type, source_kind, field, decade, n } })
  .sort((a, b) => a.type.localeCompare(b.type) || b.n - a.n || a.source_kind.localeCompare(b.source_kind))

fs.mkdirSync(outDir, { recursive: true })
writeJson(path.join(outDir, 'origins-summary.json'), { origins: origins.length, new_columns_present: newColumns, no_type: noType, margin, rows })
const fmt = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' · ')
const md = [
  `<!-- origins-summary.mjs ${new Date().toISOString()} · 서지 있는 원천 ${origins.length} · 새 열 ${newColumns ? '있음' : '없음(판정 열 unjudged)'} -->`,
  `- 원천 종류: ${fmt(margin.source_kind)}`,
  `- 분야: ${fmt(margin.field)}`,
  `- 출간 연대: ${fmt(margin.decade)}`,
  `- 독자 수준: ${fmt(margin.audience_level)} / 공개: ${fmt(margin.oa_status)} / 확인 정도: ${fmt(margin.status)}`,
  `- 유형(지문 × 유형): ${fmt(margin.type)}${noType ? ` · 유형 못 찾음 ${noType}` : ''}`,
  '',
  '| 유형 | 원천 종류 | 분야 | 연대 | n |',
  '|---|---|---|---|---:|',
  ...rows.map((r) => `| ${r.type} | ${r.source_kind} | ${r.field} | ${r.decade} | ${r.n} |`),
  '',
].join('\n')
fs.writeFileSync(path.join(outDir, 'origins-summary.md'), md)
console.log(JSON.stringify({ out: outDir, origins: origins.length, cells: rows.length, no_type: noType, new_columns_present: newColumns }))
