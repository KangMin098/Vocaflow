// scripts/textbook/ledger-band-load.mjs
//
// **원장 구간의 「실제 시험 띠」 적재(S43).** 표 source_ledger_span_band(20261118150000) · 규칙 ./_ledger-band.mjs(순수 · 시험).
// 입력: G3 의 ledger-band.ndjson. 원장(where = ledger)이고 띠 판정이 있는 행만 · 지금 원장 구간과 해시가 같을 때만.
//
// 실행:
//   pnpm dlx tsx scripts/textbook/ledger-band-load.mjs --file <ledger-band.ndjson> [--judged-at <ISO>]           미리보기(쓰지 않음)
//   … --commit    넣는다(500행씩) · … --verify  표 행 수 · 띠 분포 · 해시 대조
// judged_at 은 행에 없어 --judged-at(없으면 파일의 마지막 수정 시각)으로 적는다.
// 재실행 안전: (span_id, ruler_version) 유일 — 이미 있는 행은 건너뛴다(다시 넣으면 0).

import fs from 'node:fs'

import { arg, serviceDb } from './_bank.mjs'
import { planBandRows } from './_ledger-band.mjs'

const file = arg('file')
if (!file) {
  console.error('--file <ledger-band.ndjson> 이 필요하다')
  process.exit(2)
}
const COMMIT = process.argv.includes('--commit')
const VERIFY = process.argv.includes('--verify')
const judgedAt = arg('judged-at') ?? fs.statSync(file).mtime.toISOString()
const rows = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim()).map((l) => JSON.parse(l))

const db = await serviceDb()
async function readAll(table, columns) {
  const out = []
  for (let last = null; ; ) {
    let q = db.from(table).select(columns).order('id').limit(1000)
    if (last) q = q.gt('id', last)
    const { data, error } = await q
    if (error) throw new Error(`${table}: ${error.message}`)
    out.push(...data)
    if (data.length < 1000) break
    last = data[data.length - 1].id
  }
  return out
}
const ledgers = await readAll('source_ledger', 'id, article_id, rubric_version')
const spans = await readAll('source_ledger_span', 'id, ledger_id, span_index, span_content_sha256')
const bands = await readAll('source_ledger_span_band', 'id, span_id, ruler_version, span_content_sha256, exam_band, band_fit')
const ledgerBy = new Map()
for (const l of ledgers) (ledgerBy.get(`${l.article_id}|${l.rubric_version}`) ?? ledgerBy.set(`${l.article_id}|${l.rubric_version}`, []).get(`${l.article_id}|${l.rubric_version}`)).push(l.id)
const spanBy = new Map(spans.map((s) => [`${s.ledger_id}|${s.span_index}`, s]))
// 같은 글 · 같은 판에 원장 행이 여럿이면(본문이 바뀌어 다시 판정) 해시가 맞는 구간을 고른다
const findSpan = (articleId, rubric, idx) => (ledgerBy.get(`${articleId}|${rubric}`) ?? []).map((lid) => spanBy.get(`${lid}|${idx}`)).find(Boolean) ?? null
const findSpanExact = (articleId, rubric, idx, sha) => (ledgerBy.get(`${articleId}|${rubric}`) ?? []).map((lid) => spanBy.get(`${lid}|${idx}`)).find((s) => s?.span_content_sha256 === sha) ?? findSpan(articleId, rubric, idx)

if (VERIFY) {
  const spanById = new Map(spans.map((s) => [s.id, s]))
  const mismatch = bands.filter((b) => spanById.get(b.span_id)?.span_content_sha256 !== b.span_content_sha256).length
  const dist = bands.reduce((m, b) => ((m[`${b.exam_band}/${b.band_fit}`] = (m[`${b.exam_band}/${b.band_fit}`] ?? 0) + 1), m), {})
  const want = rows.filter((r) => r.where === 'ledger' && r.exam_band != null).length
  console.log(`표 행 ${bands.length} · 파일의 원장 판정 행 ${want} · 해시가 지금 구간과 다른 행 ${mismatch}`)
  console.log(`  띠 분포 ${JSON.stringify(dist)}`)
  process.exit(mismatch ? 1 : 0)
}

const existing = new Set(bands.map((b) => `${b.span_id}|${b.ruler_version}`))
const rowsWithSpan = rows.map((r) => r)
const { insert, skip } = planBandRows(rowsWithSpan, (a, rb, i) => findSpanExact(a, rb, i, rows.find((x) => x.article_id === a && x.rubric_version === rb && Number(x.span_index) === i)?.span_sha256), existing, judgedAt)
const dist = insert.reduce((m, r) => ((m[`${r.exam_band}/${r.band_fit}`] = (m[`${r.exam_band}/${r.band_fit}`] ?? 0) + 1), m), {})
console.log(`파일 ${rows.length}행 → 넣을 것 ${insert.length} · 판정 시각 ${judgedAt}`)
console.log(`  띠 분포 ${JSON.stringify(dist)}`)
console.log('  건너뜀:')
for (const [k, n] of Object.entries(skip).sort((a, b) => b[1] - a[1])) console.log(`    ${String(n).padStart(6)}  ${k}`)
if (!COMMIT) {
  console.log('미리보기 — 쓰지 않았다(쓰려면 --commit)')
  process.exit(0)
}
let n = 0
for (let i = 0; i < insert.length; i += 500) {
  const { error } = await db.from('source_ledger_span_band').insert(insert.slice(i, i + 500))
  if (error) throw new Error(`넣기(${i}~): ${error.message} — 앞의 ${n}행은 들어갔다 · 다시 돌리면 들어간 것은 건너뛴다`)
  n += Math.min(500, insert.length - i)
}
console.log(`끝 — ${n}행을 넣었다. 확인: --verify`)
