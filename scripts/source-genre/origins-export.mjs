// scripts/source-genre/origins-export.mjs
//
// 기출 원천 서지 종류 판정 ② 내보내기 — knowledge_csat_origins 가운데 서지가 있는(source_title not null) 행을
// work/<run>/chunk-NN.json 으로 낸다. 청크에는 서지(제목 · 출판사 · 연도)만 — 기출 문장 · 문항 id · 회차는 넣지 않는다.
// item_id = passage_sha256. need = 지금 비어 있는 열(field · source_kind · audience_level · oa_status). 다 찬 행은 건너뛴다.
// 새 열(마이그레이션 20261122220000)이 아직 없으면 field 만 읽고 나머지는 비어 있는 것으로 본다.
// 재실행 안전: 폴더가 있으면 멈춘다(덮지 않음). 읽기만 한다.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/origins-export.mjs --run origins-01

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { requireRunId, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { chunkList } from './_genre.mjs'
import { ORIGIN_VALUES, ORIGINS_RUBRIC, originMissing } from './_origins.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const run = requireRunId()
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
if (fs.existsSync(dir)) { console.error(`이미 있음(덮지 않음): ${dir}`); process.exit(2) }

const db = await serviceDb()
const BASE = 'passage_sha256, source_title, source_publisher, source_year, field'
const read = async (cols) => {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('knowledge_csat_origins').select(cols).not('source_title', 'is', null).order('passage_sha256').range(from, from + 999)
    if (error) return { error }
    rows.push(...data)
    if (data.length < 1000) return { rows }
  }
}
let res = await read(`${BASE}, source_kind, audience_level, oa_status`)
let newColumns = true
if (res.error) { newColumns = false; res = await read(BASE) }
if (res.error) throw res.error

const items = []
let full = 0
for (const r of res.rows) {
  const need = originMissing(r)
  if (!need.length) { full++; continue }
  items.push({ item_id: r.passage_sha256, title: r.source_title, publisher: r.source_publisher ?? null, year: r.source_year ?? null, need })
}
const chunks = chunkList(items)
fs.mkdirSync(dir, { recursive: true })
chunks.forEach((part, i) => writeJson(path.join(dir, `chunk-${String(i + 1).padStart(2, '0')}.json`), {
  run, chunk: i + 1, rubric: ORIGINS_RUBRIC, kind: 'csat_origin_bibliography', values: ORIGIN_VALUES,
  out: { file: `chunk-${String(i + 1).padStart(2, '0')}.out.json`, shape: '{ items: [{ item_id, <need 열>, reason_ko }] }' },
  items: part,
}))
console.log(JSON.stringify({ run, titled: res.rows.length, already_full: full, written: items.length, chunks: chunks.length, new_columns_present: newColumns, dir }))
