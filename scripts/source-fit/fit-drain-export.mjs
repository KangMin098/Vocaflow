// scripts/source-fit/fit-drain-export.mjs
//
// 유형 적합 표시 드레인 ① 내보내기 — 띠 안 구간을 청크로 낸다(DB 쓰기 없음).
// 고르는 구간: 시험 띠(exam-band-2.1 · band_fit in/edge · 해시 일치) 가운데 --band 의 띠 ·
//   권리 사용 가능(library_articles.copyright_safe_in_kr = true 이고 원장 decision use/adapt) ·
//   그 유형의 적합 표시가 아직 없음(같은 rubric) · 교재에 아직 안 쓴(bank_item.review_summary.source.span_id) 구간.
// 순서: 그 유형의 as_type 구간 먼저, 나머지는 quality 높은 순(_fit.mjs orderCandidates).
// 본문: 구간 글자를 지금 본문에서 다시 꺼내(ledgerSpanText) 원장 해시와 같을 때만 싣는다.
// 재실행 안전: 같은 --run 의 청크를 덮어쓴다(아직 표시 없는 구간을 다시 고름). 기준 정의: docs/source-admin/FIT_RULES.md.
//
// 실행:
//   pnpm dlx tsx --env-file=apps/web/.env.local scripts/source-fit/fit-drain-export.mjs --type implication --band top,hak2 --limit 200 --run fit-impl-01 [--rubric fit-implication-1] [--chunk 20]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, requireRunId, selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { AS_TYPE_TO_FIT, FIT_TYPES, chunkList, orderCandidates } from './_fit.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/ledger-line.ts')).href)

const RULER = 'exam-band-2.1'
const type = arg('type')
const bands = String(arg('band') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
const limit = Number(arg('limit') ?? 200)
const chunkSize = Number(arg('chunk') ?? 20)
const run = requireRunId()
const rubric = arg('rubric') ?? `fit-${type}-1`
if (!FIT_TYPES.includes(type) || !bands.length || !bands.every((b) => ['hak1', 'hak2', 'top'].includes(b)) || !(limit > 0) || !(chunkSize > 0)) {
  console.error('--type <공장 유형> --band <hak1|hak2|top,…> --limit <수> 가 필요하다')
  process.exit(2)
}

const db = await serviceDb()
async function readAll(table, columns, filter, key = 'id') {
  const rows = []
  let last = null
  for (;;) {
    let q = filter(db.from(table).select(columns)).order(key).limit(1000)
    if (last) q = q.gt(key, last)
    const { data, error } = await q
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...data)
    if (data.length < 1000) break
    last = data[data.length - 1][key]
  }
  return rows
}

const bandRows = await readAll('source_ledger_span_band', 'id, span_id, span_content_sha256, exam_band, band_fit, as_type',
  (q) => q.eq('ruler_version', RULER).in('exam_band', bands).in('band_fit', ['in', 'edge']))
const fitted = new Set((await readAll('source_span_fit', 'id, span_id', (q) => q.eq('type', type).eq('rubric', rubric))).map((r) => r.span_id))
const used = new Set((await readAll('bank_item', 'item_id, sid:review_summary->source->>span_id', (q) => q.not('review_summary->source->>span_id', 'is', null), 'item_id')).map((r) => r.sid))

const drop = {}
const no = (k) => void (drop[k] = (drop[k] ?? 0) + 1)
const pre = bandRows.filter((b) => (fitted.has(b.span_id) ? (no('이미 표시'), false) : used.has(b.span_id) ? (no('교재에 쓰임'), false) : true))
const spans = new Map((await selectIn(db, 'source_ledger_span', 'id, ledger_id, para_from, para_to, sentence_from, sentence_to, span_content_sha256, quality, level, word_count, genre, structure, passage', 'id', pre.map((b) => b.span_id))).map((s) => [s.id, s]))
const ledger = new Map((await selectIn(db, 'source_ledger', 'id, article_id, decision, content_sha256', 'id', [...new Set([...spans.values()].map((s) => s.ledger_id))])).map((l) => [l.id, l]))

const cands = []
for (const b of pre) {
  const s = spans.get(b.span_id)
  if (!s || s.span_content_sha256 !== b.span_content_sha256) { no('띠 해시 불일치'); continue }
  if (!s.passage) { no('지문 구간 아님'); continue }
  const l = ledger.get(s.ledger_id)
  if (!l || !['use', 'adapt'].includes(l.decision)) { no('원장 판정 use/adapt 아님'); continue }
  cands.push({ span_id: s.id, as_type: b.as_type, quality: s.quality, band: b.exam_band, band_fit: b.band_fit, span: s, ledger: l })
}
const ordered = orderCandidates(cands, type)

// 본문은 앞에서부터 100개씩만 읽는다(필요한 만큼).
const picked = []
for (let i = 0; i < ordered.length && picked.length < limit; i += 100) {
  const part = ordered.slice(i, i + 100)
  const arts = new Map((await selectIn(db, 'library_articles', 'id, title, source, content, copyright_safe_in_kr, license_class, status', 'id', [...new Set(part.map((c) => c.ledger.article_id))])).map((a) => [a.id, a]))
  for (const c of part) {
    if (picked.length >= limit) break
    const a = arts.get(c.ledger.article_id)
    if (!a || a.copyright_safe_in_kr !== true) { no('권리 사용 불가'); continue }
    if (a.status === 'archived') { no('보관 글'); continue }
    if (L.sha256Hex(String(a.content ?? '')) !== c.ledger.content_sha256) { no('본문이 판정 뒤에 바뀜'); continue }
    const text = L.ledgerSpanText(a.content, c.span)
    if (!text || L.sha256Hex(text) !== c.span.span_content_sha256) { no('구간 글자가 원장과 다름'); continue }
    picked.push({
      span_id: c.span_id, span_content_sha256: c.span.span_content_sha256, article_id: a.id, title: a.title, source: a.source,
      license_class: a.license_class, band: c.band, band_fit: c.band_fit, as_type: c.as_type, quality: c.quality,
      level: c.span.level, word_count: c.span.word_count, genre: c.span.genre, structure: c.span.structure, text,
    })
  }
}

const dir = path.join(ROOT, 'scripts/source-fit/work', run)
fs.mkdirSync(dir, { recursive: true })
for (const f of fs.readdirSync(dir)) if (/^chunk-\d+\.json$/.test(f)) fs.rmSync(path.join(dir, f))
const chunks = chunkList(picked, chunkSize)
chunks.forEach((spansOut, i) => {
  const id = String(i + 1).padStart(2, '0')
  writeJson(path.join(dir, `chunk-${id}.json`), {
    run, rubric, type, chunk: id, rules: 'docs/source-admin/FIT_RULES.md',
    output: `chunk-${id}.out.json = { "rows": [{ span_id, span_content_sha256, fits: yes|no|unsure, reason_ko, anchor_en }] }`,
    spans: spansOut,
  })
})
const asTyped = picked.filter((p) => AS_TYPE_TO_FIT[p.as_type] === type).length
console.log(JSON.stringify({ run, rubric, type, bands, candidates: cands.length, picked: picked.length, chunks: chunks.length, as_type_first: asTyped, dir: path.relative(ROOT, dir), dropped: drop }, null, 2))
