// scripts/source-genre/p2-supply.mjs
//
// 골라 읽기(P2) 주문 후보 셈 — 지정 원천의 아직 안 쓴(bank_item 미사용) 학술/에세이 판정 구간(source_span_register · 해시 같음)이
// 띠(exam-band-2.1 in/edge) × 유형 자리의 길이 창(source_slot_spec learning_map 의 length_window)에 몇 편 드는지 센다.
// 같은 구간이 여러 유형 창에 들 수 있다(유형끼리 더하면 안 됨). 모자람(work/shortfall/shortfall.json 의 academic · essay short)과 나란히 낸다.
// 읽기만 한다(DB 쓰기 · 주문 없음). 출력: work/p2-supply/p2-supply.json · 콘솔 요약.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/p2-supply.mjs [--sources frym,frontiers,...]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, readJson, selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/ledger-line.ts')).href)
const SOURCES = (arg('sources') ?? 'frym,frontiers,europe_pmc,eia_kids,wikipedia,simple_wikipedia,usgs,noaa').split(',')
const BANDS = ['hak1', 'hak2', 'top']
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

const reg = await pages(() => db.from('source_span_register').select('span_id, span_content_sha256, register').in('register', ['academic', 'essay']).order('span_id'))
const spans = new Map((await selectIn(db, 'source_ledger_span', 'id, ledger_id, para_from, para_to, sentence_from, sentence_to, span_content_sha256', 'id', reg.map((r) => r.span_id))).map((s) => [s.id, s]))
const ledgers = new Map((await selectIn(db, 'source_ledger', 'id, article_id', 'id', [...new Set([...spans.values()].map((s) => s.ledger_id))])).map((l) => [l.id, l]))
const arts = new Map((await selectIn(db, 'library_articles', 'id, source', 'id', [...new Set([...ledgers.values()].map((l) => l.article_id))])).map((a) => [a.id, a]))
const used = new Set((await pages(() => db.from('bank_item').select('sid:review_summary->source->>span_id').not('review_summary->source->>span_id', 'is', null).order('item_id'))).map((r) => r.sid))

const drop = {}
const no = (k) => void (drop[k] = (drop[k] ?? 0) + 1)
const cand = []
for (const r of reg) {
  const s = spans.get(r.span_id)
  if (!s || s.span_content_sha256 !== r.span_content_sha256) { no('hash_or_missing'); continue }
  const art = arts.get(ledgers.get(s.ledger_id)?.article_id)
  if (!art || !SOURCES.includes(art.source)) continue
  if (used.has(s.id)) { no('used'); continue }
  cand.push({ span: s, register: r.register, source: art.source, article_id: art.id })
}
const bandRows = await selectIn(db, 'source_ledger_span_band', 'span_id, exam_band, band_fit, span_content_sha256, ruler_version', 'span_id', cand.map((c) => c.span.id), 'span_id')
const bandOf = new Map()
for (const b of bandRows) {
  if (b.ruler_version !== 'exam-band-2.1' || !['in', 'edge'].includes(b.band_fit) || !BANDS.includes(b.exam_band)) continue
  if (b.span_content_sha256 !== cand.find((c) => c.span.id === b.span_id)?.span.span_content_sha256) continue
  bandOf.set(b.span_id, b.exam_band)
}
const content = new Map((await selectIn(db, 'library_articles', 'id, content', 'id', [...new Set(cand.map((c) => c.article_id))])).map((a) => [a.id, a.content]))
for (const c of cand) {
  c.band = bandOf.get(c.span.id) ?? null
  const text = L.ledgerSpanText(content.get(c.article_id) ?? '', c.span)
  c.words = text ? text.split(/\s+/).filter(Boolean).length : null
}

const spec = await pages(() => db.from('source_slot_spec').select('band, item_type, length_window').eq('demand_source', 'learning_map').order('item_type'))
const windowOf = new Map(spec.map((s) => [`${s.band}|${s.item_type}`, s.length_window]))
const types = [...new Set(spec.map((s) => s.item_type))]
const shortfall = readJson(path.join(ROOT, 'scripts/source-genre/work/shortfall/shortfall.json'))
const shortOf = (band, type, bundle) => shortfall.slots.find((x) => x.band === band && x.type === type)?.rows.find((r) => r.bundle === bundle)?.short ?? null

const table = []
for (const band of BANDS) for (const type of types) {
  const w = windowOf.get(`${band}|${type}`)
  if (!w) continue
  const fit = cand.filter((c) => c.band === band && c.words != null && c.words >= w.min && c.words <= w.max)
  const bySource = {}
  for (const c of fit) bySource[c.source] = (bySource[c.source] ?? 0) + 1
  table.push({
    band, type, window: [w.min, w.max],
    academic: fit.filter((c) => c.register === 'academic').length, essay: fit.filter((c) => c.register === 'essay').length,
    short_academic: shortOf(band, type, 'academic'), short_essay: shortOf(band, type, 'essay'), by_source: bySource,
  })
}
const pool = {}
for (const c of cand) {
  const k = `${c.source}|${c.band ?? 'no_band'}`
  pool[k] ??= { source: c.source, band: c.band ?? 'no_band', academic: 0, essay: 0, words_missing: 0 }
  pool[k][c.register]++
  if (c.words == null) pool[k].words_missing++
}
const outDir = path.join(ROOT, 'scripts/source-genre/work/p2-supply')
fs.mkdirSync(outDir, { recursive: true })
writeJson(path.join(outDir, 'p2-supply.json'), { sources: SOURCES, candidates: cand.length, dropped: drop, pool: Object.values(pool), table })
console.log(JSON.stringify({ sources: SOURCES, candidates: cand.length, in_band: cand.filter((c) => c.band).length, dropped: drop }))
