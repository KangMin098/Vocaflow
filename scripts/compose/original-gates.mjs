// scripts/compose/original-gates.mjs
//
// 원작(source='original') 글 게이트 실행기 — trg_la_require_compose_gates 가 요구하는
//   article_compose_gates 행을 정식으로 채운다. 트리거는 건드리지 않는다.
//
// 검사는 drain-gates.mjs 와 같은 재저작 6게이트(I12~I17)를 같은 재료(취재 묶음·소스·사실
//   원장·서가 대조군)로 돌린다. 재료가 없는 검사는 FAIL(미실행)로 적는다 — 통과로 적지 않는다.
//   차이: drain-gates 는 묶음 단위·사건 시각 필수, 이 실행기는 글 단위·원작만.
//   사건 시각이 비면 I15 는 정의(checkPublicationDelay)대로 「주제글」로 판정된다.
// 해시: library_articles.content_hash(트리거 비교값)를 쓰고 sha256(content) 와 다르면 멈춘다.
//
// 재실행 안전: 같은 본문이면 같은 판정, (article_id, invariant) 키로 덮어쓴다.
//
// 실행: pnpm dlx tsx scripts/compose/original-gates.mjs (--ids a,b | --from-plan <json>) [--commit]
//   기본 dry-run(DB 쓰기 0). 판정 요약은 --out <json> 으로 저장 가능.

import fs from 'node:fs'
import path from 'node:path'
import { parseIds, planOriginalGates, passesCritical, toRows } from './original-gates-core.mjs'

const envPath = path.resolve('apps/web/.env.local')
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

const argv = process.argv.slice(2)
const commit = argv.includes('--commit')
const oi = argv.indexOf('--out')
const outPath = oi >= 0 ? argv[oi + 1] : null
const ids = parseIds(argv, (p) => JSON.parse(fs.readFileSync(path.resolve(p), 'utf8')))
if (!ids.length) {
  console.error('--ids <uuid,...> 또는 --from-plan <json> 이 필요합니다.')
  process.exit(1)
}

const { createClient } = await import('@supabase/supabase-js')
const { runComposeGates, shelfRecordFrom, normalizePunctuation, reflowSoftHyphens } =
  await import('@vocaflow/library-pipeline')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

const arts = []
for (let i = 0; i < ids.length; i += 100) {
  const { data, error } = await db
    .from('library_articles')
    .select('id,title,source,status,content,content_hash,composed_spec,compose_batch_id,adapted_from_id')
    .in('id', ids.slice(i, i + 100))
  if (error) throw new Error('글 조회 실패: ' + error.message)
  arts.push(...(data ?? []))
}

// 묶음 단위 재료 캐시
const batchCache = new Map()
async function batchInputs(batchId) {
  if (!batchId) return { event: null, sources: [], facts: [], siblings: [] }
  if (batchCache.has(batchId)) return batchCache.get(batchId)
  const { data: b } = await db.from('article_compose_batches').select('id,event_occurred_at').eq('id', batchId).maybeSingle()
  const { data: srcRows } = await db.from('article_compose_sources').select('id,publisher,url,published_at,fingerprint').eq('batch_id', batchId)
  const sources = (srcRows ?? []).map((r) => ({ id: r.id, publisher: r.publisher, url: r.url, published_at: r.published_at ?? '', fingerprint: r.fingerprint }))
  const { data: factRows } = await db.from('article_fact_ledger').select('id,claim,kind,quote,quote_is_public').eq('batch_id', batchId)
  const factIds = (factRows ?? []).map((f) => f.id)
  const { data: attRows } = factIds.length
    ? await db.from('article_fact_attestation').select('fact_id,source_id,ordinal').in('fact_id', factIds)
    : { data: [] }
  const facts = (factRows ?? []).map((f) => ({
    id: f.id, claim: f.claim, kind: f.kind, quote: f.quote ?? undefined, quote_is_public: f.quote_is_public ?? undefined,
    attestations: (attRows ?? []).filter((a) => a.fact_id === f.id).map((a) => ({ source_id: a.source_id, ordinal: a.ordinal })),
  }))
  // 서가 대조군 — drain-gates 와 같은 구성: 같은 묶음의 형제 글 + 소스 URL 이 겹치는 비원작 글
  const { data: siblings } = await db.from('library_articles').select('id,title,source,content').eq('compose_batch_id', batchId)
  const urls = sources.map((s) => s.url).filter(Boolean)
  const { data: acpSame } = urls.length
    ? await db.from('library_articles').select('id,title,source,content').in('source_url', urls).neq('source', 'original')
    : { data: [] }
  const v = { event: b?.event_occurred_at ?? null, sources, facts, siblings: [...(siblings ?? []), ...(acpSame ?? [])] }
  batchCache.set(batchId, v)
  return v
}

const now = new Date()
const summary = []
let pass = 0, fail = 0, skipped = 0
const failByInv = {}
for (const a of arts) {
  if (a.source !== 'original') { console.log(`- 건너뜀(원작 아님) ${a.id}`); skipped++; continue }
  if (a.adapted_from_id) { console.log(`- 건너뜀(적응 글은 drain-adapt 경로) ${a.id}`); skipped++; continue }
  const inp = await batchInputs(a.compose_batch_id)
  const shelf = inp.siblings
    .filter((o) => o.id !== a.id)
    .map((o) => shelfRecordFrom({ id: o.id, title: o.title, source: o.source, content: o.content ?? '' }))
  const plan = planOriginalGates({
    article: a,
    text: reflowSoftHyphens(normalizePunctuation(a.content ?? '')),
    eventOccurredAt: inp.event,
    facts: inp.facts,
    sources: inp.sources,
    shelf,
    runComposeGates,
    now,
  })
  if (!plan.ok) { console.log(`✗ ${a.id} ${a.title} — ${plan.error}`); skipped++; summary.push({ id: a.id, error: plan.error }); continue }
  const ok = passesCritical(plan.results)
  ok ? pass++ : fail++
  for (const g of plan.results) if (g.verdict === 'FAIL') failByInv[g.invariant] = (failByInv[g.invariant] ?? 0) + 1
  summary.push({ id: a.id, title: a.title, pass: ok, hash: plan.hash, results: plan.results })
  if (commit) {
    const { error } = await db.from('article_compose_gates').upsert(toRows(a.id, plan.hash, plan.results), { onConflict: 'article_id,invariant' })
    if (error) throw new Error('게이트 저장 실패: ' + error.message)
  }
}

console.log(`\n대상 ${ids.length} · 조회 ${arts.length} · critical 통과 ${pass} · 차단 ${fail} · 건너뜀/오류 ${skipped}`)
console.log('FAIL 검사별:', JSON.stringify(failByInv))
console.log(commit ? '판정 저장 완료.' : 'dry-run — DB 쓰기 0. --commit 을 붙이면 판정을 저장합니다.')
if (outPath) fs.writeFileSync(path.resolve(outPath), JSON.stringify({ generated: now.toISOString(), commit, pass, fail, skipped, failByInv, items: summary }, null, 2))
