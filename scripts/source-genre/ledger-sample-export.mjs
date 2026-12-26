// scripts/source-genre/ledger-sample-export.mjs
//
// 원장 갈래 정확도 표본 — 띠 안(hak1 · hak2 · top · in/edge · 잣대 exam-band-2.1 · 구간 해시 일치) 지문 구간 가운데
// 권리상 법적 사용 가능(display_only 아님 · copyright_safe_in_kr · license_class public_domain|cc0|cc_by|cc_by_sa) · 판정 use/adapt 인 것에서
// (원천 × 띠) 층화 비례 표본 N(기본 300)을 고정 seed 순서(sha256(seed + span_id))로 뽑아, 기출 갈래 판정과 같은 청크 꼴로 낸다:
//   scripts/source-genre/work/<run>/chunk-NN.json { run, rubric, values, kind:'ledger', items:[{ item_id(=span_id), source, band, passage, current, need }] }
//   + SAMPLE.json(모집단 · 층별 수 · 뽑은 수 · seed)
// need 는 네 열 전부(지금 값과 견주려고 판정자는 지금 값을 보지 않고 판정한다 — current 는 비교 스크립트만 읽는다).
// 재실행 안전: run 폴더에 SAMPLE.json 이 있으면 거절(같은 seed 면 같은 표본).
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/ledger-sample-export.mjs --run ledger-300 [--n 300] [--seed genre-ledger-1] [--dry-run]

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, flag, requireRunId, selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { chunkList, GENRE_RUBRIC, GENRE_VALUES, JUDGED_COLUMNS } from './_genre.mjs'
import { allocate } from './_ledger-map.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/ledger-line.ts')).href)
const run = requireRunId()
const N = Number(arg('n') ?? 300)
const seed = arg('seed') ?? 'genre-ledger-1'
const dry = flag('dry-run')
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
if (fs.existsSync(path.join(dir, 'SAMPLE.json'))) { console.error(`이미 있음: ${dir}/SAMPLE.json`); process.exit(2) }
const BANDS = ['hak1', 'hak2', 'top']
const LEGAL = ['public_domain', 'cc0', 'cc_by', 'cc_by_sa']

const db = await serviceDb()
const bands = []
for (let last = null; ;) {
  let q = db.from('source_ledger_span_band').select('span_id, exam_band, band_fit, span_content_sha256')
    .eq('ruler_version', 'exam-band-2.1').in('exam_band', BANDS).in('band_fit', ['in', 'edge']).order('span_id').limit(1000)
  if (last) q = q.gt('span_id', last)
  const { data, error } = await q
  if (error) throw error
  bands.push(...data)
  if (data.length < 1000) break
  last = data.at(-1).span_id
}
const spans = new Map((await selectIn(db, 'source_ledger_span', 'id, ledger_id, passage, genre, domain, structure, para_from, para_to, sentence_from, sentence_to, span_content_sha256', 'id', [...new Set(bands.map((b) => b.span_id))])).map((s) => [s.id, s]))
const ledgers = new Map((await selectIn(db, 'source_ledger', 'id, article_id, decision', 'id', [...new Set([...spans.values()].map((s) => s.ledger_id))])).map((l) => [l.id, l]))
const arts = new Map((await selectIn(db, 'library_articles', 'id, source, display_only, copyright_safe_in_kr, license_class', 'id', [...new Set([...ledgers.values()].map((l) => l.article_id))])).map((a) => [a.id, a]))

const drop = {}
const no = (k) => void (drop[k] = (drop[k] ?? 0) + 1)
const pop = []
for (const b of bands) {
  const s = spans.get(b.span_id)
  if (!s || s.span_content_sha256 !== b.span_content_sha256) { no('hash_mismatch'); continue }
  if (!s.passage) { no('not_passage'); continue }
  const l = ledgers.get(s.ledger_id)
  if (!l || !['use', 'adapt'].includes(l.decision)) { no('decision'); continue }
  const a = arts.get(l.article_id)
  if (!a || a.display_only === true || a.copyright_safe_in_kr !== true || !LEGAL.includes(a.license_class)) { no('rights'); continue }
  pop.push({ span: s, band: b.exam_band, article_id: a.id, source: a.source, key: `${a.source}|${b.exam_band}`, rank: crypto.createHash('sha256').update(`${seed}\0${s.id}`).digest('hex') })
}
const strata = new Map()
for (const p of pop) strata.set(p.key, [...(strata.get(p.key) ?? []), p])
const alloc = allocate([...strata.entries()].map(([key, list]) => ({ key, n: list.length })), N)
const picked = []
for (const [key, list] of strata) picked.push(...list.sort((a, b) => a.rank.localeCompare(b.rank)).slice(0, alloc.get(key) ?? 0))
picked.sort((a, b) => a.rank.localeCompare(b.rank))

const summary = { run, seed, n: N, population: pop.length, dropped: drop, picked: picked.length, strata: Object.fromEntries([...strata.entries()].map(([k, v]) => [k, { population: v.length, picked: alloc.get(k) ?? 0 }])) }
if (dry) { console.log(JSON.stringify({ dry_run: true, ...summary })); process.exit(0) }

const content = new Map((await selectIn(db, 'library_articles', 'id, content', 'id', [...new Set(picked.map((p) => p.article_id))])).map((a) => [a.id, a.content]))
const items = []
for (const p of picked) {
  const text = L.ledgerSpanText(content.get(p.article_id) ?? '', p.span)
  if (!text) { no('span_text_missing'); continue }
  items.push({ item_id: p.span.id, source: p.source, band: p.band, passage: text, current: { genre: p.span.genre, domain: p.span.domain, structure: p.span.structure }, need: JUDGED_COLUMNS })
}
fs.mkdirSync(dir, { recursive: true })
chunkList(items).forEach((part, i) => writeJson(path.join(dir, `chunk-${String(i + 1).padStart(2, '0')}.json`), { run, rubric: GENRE_RUBRIC, values: GENRE_VALUES, kind: 'ledger', items: part }))
writeJson(path.join(dir, 'SAMPLE.json'), { ...summary, written: items.length, dropped: drop, at: new Date().toISOString() })
console.log(JSON.stringify({ ...summary, written: items.length, chunks: Math.ceil(items.length / 20), dir }))
