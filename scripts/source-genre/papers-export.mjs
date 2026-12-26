// scripts/source-genre/papers-export.mjs
//
// 원천 전수 갈래 판정 청크 — --sources 의 원장 구간 **전부**(띠 · 권리 · 판정 거름 없음)를 ledger-sample-export 와 같은 본문 복원으로 낸다.
//   work/<run>/chunk-NN.json        원본 대응(item_id=span_id · source · article_id · band(잣대 2.1 · 없으면 null) · band_fit · decision · 권리 열 · current{genre,domain,structure})
//   work/<run>-blind/chunk-NN.json  판정용(item_id · passage · need 네 열 · values · rubric — current · source · band 없음)
// 판정 출력은 <run>-blind/chunk-NN.out.json(genre-judge-1 꼴) · 비교는 ledger-sample-compare --run <run> --out-dir <run>-blind.
// 재실행 안전: <run> 폴더가 있으면 거절. 읽기만 한다.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/papers-export.mjs --run papers-170 --sources plos,frontiers,elife

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, requireRunId, selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { chunkList, GENRE_RUBRIC, GENRE_VALUES, JUDGED_COLUMNS } from './_genre.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/ledger-line.ts')).href)
const run = requireRunId()
// 판정 열 = 갈래 네 열 + self_contained(원장과 같은 닫힌 값 — 구간이 앞뒤 없이 서는가)
const NEED = [...JUDGED_COLUMNS, 'self_contained']
const VALUES = { ...GENRE_VALUES, self_contained: ['yes', 'needs_trim', 'no'] }
const sources = String(arg('sources') ?? '').split(',').map((s) => s.trim()).filter((s) => /^[a-z_]+$/.test(s))
if (!sources.length) throw new Error('--sources a,b,c 필요')
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
const blind = `${dir}-blind`
if (fs.existsSync(dir) || fs.existsSync(blind)) { console.error(`이미 있음: ${dir}`); process.exit(2) }

const db = await serviceDb()
// 원장이 있는 글만(논문 원천은 글 수가 커서 글 전체가 아니라 원장에서 거꾸로 묶는다).
const ledgers = []
for (let last = null; ;) {
  let q = db.from('source_ledger').select('id, article_id, decision, library_articles!source_ledger_article_id_fkey!inner(id, source, display_only, copyright_safe_in_kr, license_class)').in('library_articles.source', sources).order('id').limit(1000)
  if (last) q = q.gt('id', last)
  const { data, error } = await q
  if (error) throw error
  ledgers.push(...data)
  if (data.length < 1000) break
  last = data.at(-1).id
}
const artById = new Map(ledgers.map((l) => [l.article_id, l.library_articles]))
const arts = [...artById.values()]
const ledById = new Map(ledgers.map((l) => [l.id, l]))
const spans = await selectIn(db, 'source_ledger_span', 'id, ledger_id, span_index, passage, genre, domain, structure, self_contained, para_from, para_to, sentence_from, sentence_to, span_content_sha256', 'ledger_id', [...ledById.keys()], 'id')
const bands = new Map((await selectIn(db, 'source_ledger_span_band', 'span_id, exam_band, band_fit, span_content_sha256, ruler_version', 'span_id', spans.map((s) => s.id), 'span_id'))
  .filter((b) => b.ruler_version === 'exam-band-2.1').map((b) => [b.span_id, b]))
const content = new Map((await selectIn(db, 'library_articles', 'id, content', 'id', [...new Set(ledgers.map((l) => l.article_id))])).map((a) => [a.id, a.content]))

const full = [], judge = []
let missing = 0
for (const s of spans.sort((a, b) => a.id.localeCompare(b.id))) {
  const l = ledById.get(s.ledger_id), a = artById.get(l.article_id), b = bands.get(s.id)
  const text = L.ledgerSpanText(content.get(a.id) ?? '', s)
  if (!text) { missing++; continue }
  full.push({
    item_id: s.id, source: a.source, article_id: a.id, span_index: s.span_index, passage_flag: s.passage, decision: l.decision,
    band: b && b.span_content_sha256 === s.span_content_sha256 ? b.exam_band : null, band_fit: b && b.span_content_sha256 === s.span_content_sha256 ? b.band_fit : null,
    rights: { display_only: a.display_only, copyright_safe_in_kr: a.copyright_safe_in_kr, license_class: a.license_class },
    current: { genre: s.genre, domain: s.domain, structure: s.structure, self_contained: s.self_contained }, passage: text, need: NEED,
  })
  judge.push({ item_id: s.id, passage: text, need: NEED })
}
fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(blind, { recursive: true })
chunkList(full).forEach((part, i) => writeJson(path.join(dir, `chunk-${String(i + 1).padStart(2, '0')}.json`), { run, rubric: GENRE_RUBRIC, values: VALUES, kind: 'ledger', items: part }))
chunkList(judge).forEach((part, i) => writeJson(path.join(blind, `chunk-${String(i + 1).padStart(2, '0')}.json`), { run: `${run}-blind`, rubric: GENRE_RUBRIC, values: VALUES, items: part }))
const by = (k) => full.reduce((m, x) => ((m[x[k] ?? 'null'] = (m[x[k] ?? 'null'] ?? 0) + 1), m), {})
console.log(JSON.stringify({ run, sources, articles: arts.length, ledgers: ledgers.length, spans: spans.length, written: full.length, text_missing: missing, chunks: Math.ceil(full.length / 20), by_source: by('source'), by_band: by('band'), dir, blind }))
