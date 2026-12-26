// scripts/source-genre/seed-origin-import.mjs
//
// 씨앗 원천 ① 들여오기 — 조사 파일(기본 work/seed-origin/seed-origin.json · 배열 또는 { items: [...] }) → public.source_seed_origin.
// 한 줄 꼴: { title, authors(배열 또는 「;」 로 이은 글), publisher, year, series?, field?, source_kind?, audience_level?, closeness 0~5,
//            closeness_tier? 1~4, public_scope, rights_bundle?(없으면 C), url(또는 source_url · evidence_url), from_origin_id?, basis? }
// 거부: 비공식 사본 호스트 주소(_host-class 규칙 · unofficial_copy) · 닫힌 값 밖. 같은 제목 + 저자(성)가 DB · 파일 안에 있으면 건너뜀(재실행 안전 · 덮지 않음).
// 서지만 다룬다(본문 없음). 기본 dry-run, --commit 이면 넣는다. 건너뛴 수를 사유별로 찍는다.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/seed-origin-import.mjs [--file <json>] [--run seed-origin-01] [--commit]

import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { arg, flag, readJson, serviceDb } from '../textbook/_bank.mjs'
import { originKey, originRow } from './_seed.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const file = path.resolve(arg('file') ?? path.join(ROOT, 'scripts/source-genre/work/seed-origin/seed-origin.json'))
const run = arg('run') ?? 'seed-origin-01'
const commit = flag('commit')

const raw = readJson(file)
const items = Array.isArray(raw) ? raw : raw.items ?? []
const db = await serviceDb()
const existing = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('source_seed_origin').select('title, authors').order('id').range(from, from + 999)
  if (error) throw error
  existing.push(...data)
  if (data.length < 1000) break
}
const seen = new Set(existing.map((r) => originKey(r.title, r.authors)))
const skip = {}
const no = (k) => void (skip[k] = (skip[k] ?? 0) + 1)
const rows = []
for (const it of items) {
  const { row, problem } = originRow(it, run)
  if (problem) { no(problem); continue }
  const key = originKey(row.title, row.authors)
  if (seen.has(key)) { no('already_exists'); continue }
  seen.add(key)
  rows.push(row)
}
let inserted = null
if (commit && rows.length) {
  const { data, error } = await db.from('source_seed_origin').insert(rows).select('id')
  if (error) throw error
  inserted = data.length
}
const by = (k) => rows.reduce((o, r) => ({ ...o, [r[k] ?? 'null']: (o[r[k] ?? 'null'] ?? 0) + 1 }), {})
console.log(JSON.stringify({ file, run, commit, items: items.length, to_insert: rows.length, inserted, skipped: skip, public_scope: by('public_scope'), closeness: by('closeness') }))
