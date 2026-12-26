// scripts/source-genre/genre-export.mjs
//
// 기출 갈래 판정 드레인 ① 내보내기 — csat_item_genre 에서 판정할 열이 남은 문항을 20문항씩 청크로 낸다.
//   scripts/source-genre/work/<run>/chunk-NN.json { run, rubric, values, items:[{ item_id, exam_id, no, type_id, type_name, stem, passage, existing, need }] }
// 기출 본문은 로컬 청크 파일에만 쓴다(외부 전송 없음 · work/ 는 gitignore).
// 재실행 안전: 이미 판정할 열이 없는 문항 · 이미 청크로 나간 문항(같은 run 폴더의 chunk-*.json)은 다시 내지 않는다. 읽기만 한다.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/genre-export.mjs --run genre-01

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { requireRunId, selectIn, serviceDb, writeJson, readJson } from '../textbook/_bank.mjs'
import { chunkList, GENRE_RUBRIC, GENRE_VALUES, missingColumns } from './_genre.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const run = requireRunId()
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
fs.mkdirSync(dir, { recursive: true })

const db = await serviceDb()
const genre = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('csat_item_genre').select('item_id, mode, field, register, words, abstraction').order('item_id').range(from, from + 999)
  if (error) throw error
  genre.push(...data)
  if (data.length < 1000) break
}
const exported = new Set()
const chunkFiles = fs.readdirSync(dir).filter((f) => /^chunk-\d+\.json$/.test(f)).sort()
for (const f of chunkFiles) for (const it of readJson(path.join(dir, f)).items) exported.add(it.item_id)

const todo = genre.filter((g) => missingColumns(g).length && !exported.has(g.item_id))
const items = await selectIn(db, 'csat_items', 'id, exam_id, no, type_id, stem, passage', 'id', todo.map((g) => g.item_id))
const types = new Map((await selectIn(db, 'csat_types', 'id, name', 'id', [...new Set(items.map((i) => i.type_id))])).map((t) => [t.id, t.name]))
const byId = new Map(items.map((i) => [i.id, i]))
const rows = todo.filter((g) => byId.has(g.item_id)).sort((a, b) => a.item_id.localeCompare(b.item_id)).map((g) => {
  const i = byId.get(g.item_id)
  return {
    item_id: g.item_id, exam_id: i.exam_id, no: i.no, type_id: i.type_id, type_name: types.get(i.type_id) ?? null,
    stem: i.stem, passage: i.passage,
    existing: { mode: g.mode, field: g.field, register: g.register, words: g.words, abstraction: g.abstraction },
    need: missingColumns(g),
  }
})
let n = chunkFiles.length
for (const part of chunkList(rows)) {
  n++
  writeJson(path.join(dir, `chunk-${String(n).padStart(2, '0')}.json`), { run, rubric: GENRE_RUBRIC, values: GENRE_VALUES, items: part })
}
console.log(JSON.stringify({ run, pending_items: todo.length, already_exported: exported.size, new_items: rows.length, new_chunks: n - chunkFiles.length, chunks_total: n, dir }))
