// scripts/source-order/read-export.mjs
//
// 읽기 주문 → census 깊은 읽기 입력. census-export1_1.mjs 의 「새 무리」 분기와 같은 산출을 낸다
// (그 도구는 다른 작업 소유라 고치지 않고, 그 도구의 도우미 모듈을 읽기만 해서 쓴다):
//   <census>/chunks/<group>/LIST.json · todo/chunk-NNNN.json · protocol/{CODEX_BRIEF.md,VALUES.json,ANCHORS.json}
//   <census>/private/<group>-bodies-1_1.json
// 입력: order-run --start 가 쓴 READ_REQUEST.json(rows {id, source_id}). 글은 셸의 SUPABASE_ACCESS_TOKEN 읽기 전용 질의로 읽는다(.env 안 읽음).
// 재실행 안전: chunks/<group> 이 이미 있으면 거절(census 도구와 같음). 목록 글이 DB 에 없거나 source_id 가 다르거나 권리 조건을 못 넘으면 멈춘다(조용히 빼지 않음).
//
// 쓰기: node scripts/source-order/read-export.mjs --request <READ_REQUEST.json> [--census <census 폴더>] [--dry-run]

import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] }
const has = (k) => process.argv.includes('--' + k)
const CENSUS = path.resolve(arg('census', 'D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_g/census'))
const reqFile = arg('request')
if (!reqFile) throw new Error('--request <READ_REQUEST.json> required')
const imp = (f) => import(pathToFileURL(path.join(CENSUS, 'tools', f)).href)
const { ROOT, PRIVATE, readJSON, writeJSON, rank, words, legallyUsable } = await imp('census-data.mjs')
const { prepareArticle } = await imp('census-sentences.mjs')
const { digest } = await imp('census-ledger-map.mjs')
const { readOnlyQuery } = await imp('census-db-token.mjs')

const req = readJSON(path.resolve(reqFile))
const group = String(req.batch ?? '')
if (!/^order-[0-9a-f]{8}-r\d+$/.test(group)) throw new Error('bad batch name: ' + group)
const target = path.join(ROOT, 'chunks', group)
if (fs.existsSync(target)) throw new Error('Refusing to overwrite group ' + group)
const want = req.rows
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
if (!Array.isArray(want) || !want.length || want.some((r) => !UUID.test(r.id))) throw new Error('rows must be {id uuid, source_id}')
if (new Set(want.map((r) => r.id)).size !== want.length) throw new Error('Duplicate request IDs')

const seed = arg('seed', 'D3-20261117-original')
const rows = []
for (let i = 0; i < want.length; i += 50) {
  const ids = want.slice(i, i + 50).map((r) => `'${r.id}'`).join(',')
  rows.push(...await readOnlyQuery(`select id,source,source_id,title,status,content,display_only,license_class,copyright_safe_in_kr from library_articles where id in (${ids}) order by id`))
}
const db = new Map(rows.map((r) => [r.id, r]))
const bad = want.filter((r) => db.get(r.id)?.source_id !== r.source_id)
if (bad.length) throw new Error(`${group}: ${bad.length} listed ids not in DB with same source_id`)
if (rows.some((a) => !legallyUsable(a))) throw new Error('Rights-blocked rows; no silent omission')

const payloads = [], metadata = [], manifestArticles = []
for (const b of rows) {
  const p = prepareArticle(b)
  p.content_sha256 = digest(b.content ?? '')
  p.sent_content_sha256 = digest(p.paragraphs.map((x) => x.text).join(String.fromCharCode(10, 10)))
  payloads.push(p)
  metadata.push({ id: b.id, status: b.status })
  manifestArticles.push({ id: b.id, source: b.source, source_id: b.source_id, stratum: b.status, sent_mode: p.sent_mode, sent_info: p.sent_info, display_only: b.display_only, license_class: b.license_class, copyright_safe_in_kr: b.copyright_safe_in_kr, content_sha256: p.content_sha256, sent_content_sha256: p.sent_content_sha256 })
}
const ordered = [...payloads].sort((a, b) => rank(a.id, seed).localeCompare(rank(b.id, seed)))
const chunks = []; let bucket = [], size = 0
for (const a of ordered) {
  const n = a.paragraphs.reduce((s, p) => s + words(p.text), 0)
  if (bucket.length && (bucket.length >= 8 || size + n > 6000)) { chunks.push(bucket); bucket = []; size = 0 }
  bucket.push(a); size += n
}
if (bucket.length) chunks.push(bucket)
const sourceCounts = {}; for (const a of payloads) sourceCounts[a.source] = (sourceCounts[a.source] ?? 0) + 1
const statuses = {}; for (const m of metadata) statuses[m.status] = (statuses[m.status] ?? 0) + 1
const empty = payloads.filter((a) => !a.paragraphs.length).map((a) => a.id)
const summary = { group, rubric: '1.1', articles: payloads.length, chunks: chunks.length, status_counts: statuses, empty_body_ids: empty.length }
if (has('dry-run')) { console.log(JSON.stringify({ dry_run: true, ...summary })); process.exit(0) }

fs.mkdirSync(path.join(target, 'todo'), { recursive: true }); fs.mkdirSync(path.join(target, 'protocol'), { recursive: true })
const protocol_hashes = {}
for (const file of ['CODEX_BRIEF.md', 'VALUES.json', 'ANCHORS.json']) {
  const source = path.join(ROOT, 'rubrics/1.1', file)
  fs.copyFileSync(source, path.join(target, 'protocol', file)); protocol_hashes[file] = digest(fs.readFileSync(source))
}
chunks.forEach((articles, i) => {
  const chunk = 'chunk-' + String(i + 1).padStart(4, '0')
  writeJSON(path.join(target, 'todo', chunk + '.json'), { chunk, rubric: '1.1', schema_version: 'census-deep-1.1', deep_required: true, articles })
})
writeJSON(path.join(target, 'LIST.json'), {
  group, rubric: '1.1', runner: 'single-shot-v1', seed, at: new Date().toISOString(), article_count: payloads.length, chunks: chunks.length, protocol_hashes, articles: manifestArticles, source_counts: sourceCounts, status_counts: statuses,
  original_samples_included: false, population: { order_id: req.order_id, source: req.source, band: req.band, target_type: req.target_type, requested: want.length }, previous_group: null, source_body_changed_since_trial: [],
  selection: `Read order ${req.order_id}: ${want.length} ids from ${path.basename(reqFile)} (source ${req.source}) · read-export.mjs (Vocaflow scripts/source-order) · read-only token query`,
  release_condition: null,
  exported_words: payloads.reduce((n, a) => n + a.paragraphs.reduce((s, p) => s + words(p.text), 0), 0), empty_body_ids: empty,
})
writeJSON(path.join(PRIVATE, group + '-bodies-1_1.json'), payloads)
console.log(JSON.stringify(summary))
