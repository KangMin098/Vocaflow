// scripts/textbook/newtext-articles.mjs
//
// **새 지문(작업 E 집필)을 library_articles 에 넣는 길 — 지금은 미리보기만(S39).** 넣지 않는다.
// 원장(source_ledger)은 library_articles 의 글을 가리킨다. 작업 E 의 통과 지문을 교재 재료로 쓰려면 먼저 글 행이 있어야 하고,
// 그 뒤 원장 판정은 작업 D 의 1.1 길(census-export1_1 → 실행 → census-ledger-export → source-ledger-load.mjs)을 그대로 탄다.
// 설계 · 권장: vocaflow-csat-redesign-20261114/_f/s39/NEWTEXT_LEDGER_PATH.md · 규칙: ./_newtext.mjs(순수 · 시험)
//
// 만드는 것(미리보기 파일에만): article_compose_batches 한 행(무리마다) · library_articles 한 행(글마다) —
//   source 'original'(제약 chk_original_needs_batch: compose_batch_id · composed_spec 필수) · id 는 source_id 에서 정해지는 UUID.
// 거르는 것: 되읽기 판정이 use 가 아님 · 되읽기한 본문과 다름 · 「직접 검수 전 사용 금지」 깃발 · 같은 source_id · 같은 본문(기존 자체 작성 글).
// 쓰일 자리(g1 · g2 · kice3)는 원장 판정 뒤에 정해진다 — 여기서는 되읽기 수준 · 작업 E 의 낱말 평균으로 어림만 한다.
//
// 실행(조회만 · DB 쓰기 없음):
//   pnpm dlx tsx scripts/textbook/newtext-articles.mjs --batch-dir <…/_h/write/out/batch1> --out <미리보기.json>
//   --commit 은 열리지 않았다(검수 세션이 설계를 본 뒤 연다).
// 재실행 안전: 같은 입력 → 같은 미리보기(id · 차례 고정).

import fs from 'node:fs'
import path from 'node:path'

import { arg, serviceDb, writeJson } from './_bank.mjs'
import { planNewtextArticle, sha256, stableUuid } from './_newtext.mjs'

if (process.argv.includes('--commit')) {
  console.error('--commit 은 아직 열지 않았다(S39 — 미리보기까지 · 검수 세션이 _f/s39/NEWTEXT_LEDGER_PATH.md 를 본 뒤)')
  process.exit(2)
}
const dir = arg('batch-dir')
const out = arg('out')
if (!dir || !out) {
  console.error('--batch-dir <작업 E out/batchN> --out <미리보기.json> 이 필요하다')
  process.exit(2)
}

const group = path.basename(path.resolve(dir))
const judge = JSON.parse(fs.readFileSync(path.join(dir, 'JUDGE.json'), 'utf8'))
const dedup = fs.existsSync(path.join(dir, 'DEDUP.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'DEDUP.json'), 'utf8')) : null
const judged = new Map(judge.results.map((r) => [r.slot_id, r]))
const files = fs.readdirSync(path.join(dir, 'articles')).filter((f) => f.endsWith('.article.json')).sort()

// 기존 자체 작성 글(같은 source_id · 같은 본문) — 조회만
const db = await serviceDb()
const existing = []
for (let last = null; ; ) {
  let q = db.from('library_articles').select('id, source_id, content').eq('source', 'original').order('id').limit(500)
  if (last) q = q.gt('id', last)
  const { data, error } = await q
  if (error) throw new Error(`library_articles: ${error.message}`)
  existing.push(...data)
  if (data.length < 500) break
  last = data[data.length - 1].id
}
const existingIds = new Set(existing.map((a) => a.source_id))
const existingBodies = new Set(existing.map((a) => sha256(String(a.content ?? ''))))

const batchId = stableUuid(`batch|${group}`)
const rows = []
const dropped = []
const runs = new Set()
for (const f of files) {
  const doc = JSON.parse(fs.readFileSync(path.join(dir, 'articles', f), 'utf8'))
  const p = planNewtextArticle({ doc, judged: judged.get(doc.article?.slot_id), group, batchId, rubric: judge.rubric, mode: judge.mode, existingIds, existingBodies })
  if (p.dropped) dropped.push(p.dropped)
  else {
    rows.push(p.row)
    runs.add(doc.provenance?.run ?? null)
  }
}

const count = (xs, k) => xs.reduce((m, x) => ((m[k(x)] = (m[k(x)] ?? 0) + 1), m), {})
const summary = {
  group,
  articles: files.length,
  insert_rows: rows.length,
  dropped: dropped.length,
  dropped_reasons: count(dropped.flatMap((d) => d.why), (w) => w.replace(/\(.*\)$/, '')),
  by_judged_level: count(rows, (r) => r.estimate.judged_level),
  by_target_vs_judged: count(rows, (r) => `${r.estimate.target_level}>${r.estimate.judged_level}`),
  by_bank_type: count(rows, (r) => `${r.estimate.bank_type}${r.estimate.ledger_type_ok ? '' : '(원장 길 아님)'}`),
  basis_in_range: count(rows.flatMap((r) => r.estimate.basis), (b) => `${b.basis}:${b.in_range ? 'in' : 'out'}`),
  middle_school_rows: rows.filter((r) => ['M1', 'M2'].includes(r.estimate.judged_level)).length,
  dedup: dedup ? { method: dedup.method, pairs: dedup.pairs?.length ?? null, existing_originals: dedup.existing_originals ?? null } : null,
  runs: [...runs],
}
writeJson(out, {
  note: '미리보기 — DB 에 쓰지 않았다(S39). --commit 은 검수 세션 확인 뒤 연다.',
  compose_batch: { id: batchId, topic: `작업 E 집필 ${group} — ${rows.length}편(원장 판정 전)`, status: 'done' },
  summary,
  dropped,
  rows,
})
console.log(JSON.stringify(summary, null, 1))
console.log(`  → ${out}`)
