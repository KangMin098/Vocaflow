// scripts/compose/original-gates.mjs
//
// 교재 원작 게이트 O1~O6 실행기 — 정의 docs/curriculum/ORIGINAL_GATES.md.
//   trg_la_require_compose_gates 가 원작에 O 묶음을 요구하도록 바뀌는 SQL
//   (supabase/migrations/20261205290000_original_gates_trigger.sql, 승인 대기)과 짝이다.
//   그 SQL 적용 전 --commit 은 하지 않는다(NA 판정은 verdict CHECK 확장 뒤에만 저장된다).
//
// O1·O3·O4·O5 는 DB·저장소에서 계산한다. O2·O6 은 독립 에이전트 검수 파일
//   (scripts/compose/original-gates/reviews/*.json, article_id + content_hash 에 묶임)만 읽는다.
//   검수 파일이 없으면 FAIL(미실행) — 통과로 적지 않는다.
//
// 재실행 안전: 같은 본문·같은 검수 파일이면 같은 판정, (article_id, invariant) 키로 덮어쓴다.
//
// 실행: pnpm dlx tsx scripts/compose/original-gates.mjs
//         (--ids a,b | --from-plan <json>) [--low-rung] [--out <json>]
//         [--chunks <n> [--chunk-prefix <이름>]]   O2·O6 검수 청크를 scripts/compose/original-gates/chunks/ 에 쓴다(DB 쓰기 없음)
//         [--commit]       판정을 article_compose_gates 에 저장(기본 dry-run · DB 쓰기 0)

import fs from 'node:fs'
import path from 'node:path'
import {
  indexReviews, isTextbookOriginal, makeReviewChunks, parseIds, passesCritical, planOriginalGates, toRows,
} from './original-gates-core.mjs'

const envPath = path.resolve('apps/web/.env.local')
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

const HERE = path.resolve('scripts/compose/original-gates')
const argv = process.argv.slice(2)
const commit = argv.includes('--commit')
const lowRung = argv.includes('--low-rung')
const argVal = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null }
const outPath = argVal('--out')
const chunkPrefix = argVal('--chunk-prefix') ?? 'chunk'
const nChunks = argVal('--chunks') ? Number(argVal('--chunks')) : 0
const ids = parseIds(argv, (p) => JSON.parse(fs.readFileSync(path.resolve(p), 'utf8')))

const { createClient } = await import('@supabase/supabase-js')
const { checkShelfDuplication, shelfRecordFrom, normalizePunctuation, reflowSoftHyphens } =
  await import('@vocaflow/library-pipeline')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

const COLS = 'id,title,source,status,license,content,content_hash,composed_spec,compose_batch_id,adapted_from_id,age_band,readable_from_v,retargeted_v_level'

if (lowRung) {
  const { data, error } = await db.from('library_articles').select('id')
    .eq('source', 'original').eq('composed_spec->>track', 'low_rung_reading')
  if (error) throw new Error('낮은 칸 조회 실패: ' + error.message)
  for (const r of data ?? []) if (!ids.includes(r.id)) ids.push(r.id)
}
if (!ids.length) {
  console.error('--ids <uuid,...> · --from-plan <json> · --low-rung 중 하나가 필요합니다.')
  process.exit(1)
}

async function fetchIn(col, values, cols) {
  const out = []
  for (let i = 0; i < values.length; i += 100) {
    const { data, error } = await db.from('library_articles').select(cols).in(col, values.slice(i, i + 100))
    if (error) throw new Error('글 조회 실패: ' + error.message)
    out.push(...(data ?? []))
  }
  return out
}
const arts = await fetchIn('id', ids, COLS)

// 트리거와 같은 분류: 취재 소스·사실 원장이 있는 묶음의 글은 재저작(I 묶음)이다.
const batchIds = [...new Set(arts.map((a) => a.compose_batch_id).filter(Boolean))]
const srcBatches = new Set()
const factBatches = new Set()
for (let i = 0; i < batchIds.length; i += 100) {
  const part = batchIds.slice(i, i + 100)
  const { data: s, error: se } = await db.from('article_compose_sources').select('batch_id').in('batch_id', part)
  if (se) throw new Error('소스 조회 실패: ' + se.message)
  for (const r of s ?? []) srcBatches.add(r.batch_id)
  const { data: f, error: fe } = await db.from('article_fact_ledger').select('batch_id').in('batch_id', part)
  if (fe) throw new Error('사실 원장 조회 실패: ' + fe.message)
  for (const r of f ?? []) factBatches.add(r.batch_id)
}

// O3 대조군: 발행된 글 전부 + ready/published 원작 전부(자기 자신 제외).
async function pageAll(q) {
  const out = []
  for (let from = 0; ; from += 500) {
    const { data, error } = await q().range(from, from + 499)
    if (error) throw new Error('대조군 조회 실패: ' + error.message)
    out.push(...(data ?? []))
    if (!data || data.length < 500) break
  }
  return out
}
const published = await pageAll(() => db.from('library_articles').select('id,title,source,content').eq('status', 'published').order('id'))
const originals = await pageAll(() => db.from('library_articles').select('id,title,source,content').eq('source', 'original').in('status', ['ready', 'published']).order('id'))
const corpus = new Map()
for (const o of [...published, ...originals]) if (o.content) corpus.set(o.id, shelfRecordFrom({ id: o.id, title: o.title, source: o.source, content: o.content }))
console.log(`O3 대조군: 발행 ${published.length} + 원작 ready/published ${originals.length} → ${corpus.size}편`)

// O2·O6 검수 파일
const revDir = path.join(HERE, 'reviews')
const revFiles = fs.existsSync(revDir)
  ? fs.readdirSync(revDir).filter((f) => f.endsWith('.json')).map((f) => ({ name: f, doc: JSON.parse(fs.readFileSync(path.join(revDir, f), 'utf8')) }))
  : []
const { map: reviewMap, errors: revErrors } = indexReviews(revFiles)
console.log(`검수 파일 ${revFiles.length}개 · 항목 ${[...reviewMap.values()].reduce((n, v) => n + v.length, 0)} · 형식 오류 ${revErrors.length}`)
for (const e of revErrors.slice(0, 20)) console.log('  ! ' + e)

const summary = []
const targets = []
let pass = 0, fail = 0, skipped = 0
const byGate = {}
for (const a of arts) {
  if (!isTextbookOriginal(a, { hasSources: srcBatches.has(a.compose_batch_id), hasFacts: factBatches.has(a.compose_batch_id) })) {
    console.log(`- 건너뜀(교재 원작 아님 → 재저작 I 묶음 경로) ${a.id}`)
    skipped++; summary.push({ id: a.id, skipped: 'not_textbook_original' }); continue
  }
  const text = reflowSoftHyphens(normalizePunctuation(a.content ?? ''))
  const shelf = [...corpus.entries()].filter(([id]) => id !== a.id).map(([, r]) => r)
  const shelfResult = checkShelfDuplication({ text, fact_order: [], event_occurred_at: null }, shelf)
  const plan = planOriginalGates({ article: a, shelfResult,shelfSize: shelf.length, reviewMap })
  if (!plan.ok) { console.log(`✗ ${a.id} ${a.title} — ${plan.error}`); skipped++; summary.push({ id: a.id, error: plan.error }); continue }
  targets.push(a)
  const ok = passesCritical(plan.results)
  ok ? pass++ : fail++
  for (const g of plan.results) {
    const b = (byGate[g.invariant] ??= { PASS: 0, WARN: 0, NA: 0, FAIL: 0, FAIL_not_run: 0 })
    if (g.verdict === 'FAIL' && g.detail.startsWith('미실행')) b.FAIL_not_run++
    else b[g.verdict]++
  }
  summary.push({ id: a.id, title: a.title, track: a.composed_spec?.track, pass: ok, hash: plan.hash, results: plan.results })
  if (commit) {
    const { error } = await db.from('article_compose_gates').upsert(toRows(a.id, plan.hash, plan.results), { onConflict: 'article_id,invariant' })
    if (error) throw new Error('게이트 저장 실패: ' + error.message)
  }
}

if (nChunks > 0) {
  const dir = path.join(HERE, 'chunks')
  fs.mkdirSync(dir, { recursive: true })
  const chunks = makeReviewChunks(targets, nChunks)
  chunks.forEach((items, i) => {
    const nn = String(i + 1).padStart(2, '0')
    fs.writeFileSync(path.join(dir, `${chunkPrefix}-${nn}.json`), JSON.stringify({
      chunk: nn,
      gates: ['O2', 'O6'],
      definition: 'docs/curriculum/ORIGINAL_GATES.md',
      output: `scripts/compose/original-gates/reviews/${chunkPrefix}-${nn}.review.json`,
      items,
    }, null, 2))
  })
  console.log(`검수 청크 ${chunks.length}개 → ${path.relative(process.cwd(), dir)} (${chunks.map((c) => c.length).join('·')}편)`)
}

console.log(`\n대상 ${ids.length} · 조회 ${arts.length} · O 묶음 통과 ${pass} · 차단 ${fail} · 건너뜀/오류 ${skipped}`)
console.log('검사별:', JSON.stringify(byGate, null, 1))
console.log(commit ? '판정 저장 완료.' : 'dry-run — DB 쓰기 0. --commit 은 20261205290000 적용 뒤에만.')
if (outPath) fs.writeFileSync(path.resolve(outPath), JSON.stringify({ commit, pass, fail, skipped, byGate, reviewErrors: revErrors, items: summary }, null, 2))
