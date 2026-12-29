// scripts/source-genre/seed-rewrite-import.mjs
//
// 재작업 길(P4R) ③ 들여오기 — work/<run>/chunk-NN.out.json { passages:[{ card_id, title, content, structure_notes }] }
//   → 꼴 검사(길이 창 · 문장 수) → 표현 유사도 검사 → 통과분만 보유(library_articles · source='original' · composed_spec.seed_card_id).
// 유사도: apps/web checkSimilarity(8낱말 연속 · 5% 덮기 · 구조 20%)를 그대로 쓴다. 원문은 저장하지 않으므로 검사 순간에만
//   카드의 source_url 을 정당한 주소(urlBlock 통과 — 비공식 사본 호스트는 열지 않음)로 읽어 메모리에 둔다. 원문은 파일 · DB · 로그 · 예외에 넣지 않는다.
//   원문을 못 읽으면(주소 없음 · 막힘 · PDF · 너무 짧음 · 오류) 검사를 못 했으므로 넣지 않는다(source_unread).
// 넣지 않는 것은 이유별 수를 찍는다. 재실행 안전: source_id(original:seed-<카드>-<띠>-<유형>) 가 이미 있으면 건너뛴다 · 덮지 않는다.
// 기본은 미리보기 — 넣으려면 --commit(배치 한 행 article_compose_batches + 글 행들 · status ready · 발행은 사람 판단).
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/seed-rewrite-import.mjs --run seed-rewrite-01 [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { flag, readJson, requireRunId, selectIn, serviceDb } from '../textbook/_bank.mjs'
import { urlBlock } from './_seed.mjs'
import { BANDS_KEY, bandFit, draftProblem, holdingRow, htmlToText, similaritySummary, sourceIdOf, wordCount } from './_seed-rewrite.mjs'
import { checkSimilarity } from '../../apps/web/src/lib/factory/source-slots/similarity.ts'

// 띠 측정(보고만 · 거르지 않음) — 작업 G 의 측정기(census-band-features · BANDS.json 을 만든 같은 자)를 고치지 않고 불러 쓴다.
//   G 폴더가 없거나 불러오기에 실패하면 측정을 건너뛰고 band_measure: unavailable 로 찍는다(적재 판단에는 쓰지 않으므로 멈추지 않는다).
const G_CENSUS = process.env.G_CENSUS_DIR ?? 'D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_g/census'
let measure = null
try {
  const F = await import(pathToFileURL(path.join(G_CENSUS, 'tools/census-band-features.mjs')).href)
  const ctx = await F.prepare()
  const bands = JSON.parse(fs.readFileSync(path.join(G_CENSUS, 'out/exam-band/BANDS.json'), 'utf8')).bands
  measure = { features: (t) => F.features(t, ctx), prose: (band) => bands[BANDS_KEY[band]]?.prose ?? null }
} catch (e) {
  console.error(`띠 측정기 불러오기 실패 — 측정 없이 진행: ${e.message}`)
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const run = requireRunId()
const COMMIT = flag('commit')
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
if (!fs.existsSync(dir)) { console.error(`폴더 없음: ${dir}`); process.exit(2) }
const MIN_SOURCE_WORDS = 150
const UA = { 'User-Agent': 'seed-rewrite-check/1.0 (similarity check)' }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const GAP_MS = Number(process.env.SEED_REWRITE_GAP_MS ?? 1500)
let lastAt = 0
/** 요청 속도 지키기 — 요청 사이 GAP_MS · 429/503 은 Retry-After(없으면 2·4·8·16초) 기다려 다시(최대 5번). rewrite-01 에서 위키 API 가 연달아 429 를 냈다. */
async function politeFetch(url, init) {
  for (let attempt = 0; ; attempt++) {
    const wait = lastAt + GAP_MS - Date.now()
    if (wait > 0) await sleep(wait)
    lastAt = Date.now()
    const res = await fetch(url, init)
    if ((res.status !== 429 && res.status !== 503) || attempt >= 4) return res
    const ra = Number(res.headers.get('retry-after'))
    await sleep(Number.isFinite(ra) && ra > 0 ? ra * 1000 : 2000 * 2 ** attempt)
  }
}

/** 원문 읽기 — 메모리 안 문자열만 돌려준다. 실패는 이유 코드만(원문 · 응답 본문을 담지 않음). */
async function readSource(url) {
  const b = urlBlock(url)
  if (b.missing) return { problem: 'source_no_url' }
  if (b.blocked) return { problem: 'source_blocked' }
  try {
    const u = new URL(url)
    if (/(^|\.)wikipedia\.org$/.test(u.hostname) && u.pathname.startsWith('/wiki/')) {
      const api = new URL(`${u.protocol}//${u.hostname}/w/api.php`)
      for (const [k, v] of Object.entries({ action: 'query', prop: 'extracts', explaintext: '1', redirects: '1', titles: decodeURIComponent(u.pathname.slice(6)).replace(/_/g, ' '), format: 'json', formatversion: '2' })) api.searchParams.set(k, v)
      const res = await politeFetch(api, { headers: UA })
      if (!res.ok) return { problem: `source_http:${res.status}` }
      const text = (await res.json())?.query?.pages?.[0]?.extract ?? ''
      return wordCount(text) >= MIN_SOURCE_WORDS ? { text } : { problem: 'source_too_short' }
    }
    const res = await politeFetch(url, { headers: UA, redirect: "follow" })
    if (!res.ok) return { problem: `source_http:${res.status}` }
    const type = res.headers.get('content-type') ?? ''
    if (/pdf/i.test(type) || /\.pdf($|[?#])/i.test(url)) return { problem: 'source_pdf' }
    if (!/html|text/i.test(type)) return { problem: 'source_type' }
    const text = htmlToText(await res.text())
    return wordCount(text) >= MIN_SOURCE_WORDS ? { text } : { problem: 'source_too_short' }
  } catch {
    return { problem: 'source_fetch_error' }
  }
}

const db = await serviceDb()
const skipped = {}
const skip = (k) => { skipped[k] = (skipped[k] ?? 0) + 1 }
const passed = []
const reasons = {}
let chunkSpec = null
let drafts = 0

const chunkFiles = fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x)).sort()
const allCardIds = chunkFiles.flatMap((f) => readJson(path.join(dir, f)).items.map((i) => i.card_id))
const cards = new Map((await selectIn(db, 'source_seed_card', 'id, origin_ref, rights_bundle, source_url', 'id', allCardIds)).map((c) => [c.id, c]))
const origins = new Map((await selectIn(db, 'source_seed_origin', 'id, source_url', 'id', [...new Set([...cards.values()].map((c) => c.origin_ref))])).map((o) => [o.id, o]))
const sourceCache = new Map() // 같은 실행 안 같은 주소 — 메모리만 · 끝나면 사라짐

for (const f of chunkFiles) {
  const chunk = readJson(path.join(dir, f))
  const outFile = path.join(dir, f.replace(/\.json$/, '.out.json'))
  if (!fs.existsSync(outFile)) { skip('no_out_file'); continue }
  const spec = { demand_source: chunk.spec_ref.demand_source, band: chunk.spec_ref.band, item_type: chunk.spec_ref.item_type }
  chunkSpec = spec
  const rules = chunk.slot
  const allowed = new Set(chunk.items.map((i) => i.card_id))
  const seen = new Set()
  for (const p of readJson(outFile).passages ?? []) {
    drafts++
    const prob = draftProblem(p, rules, allowed)
    if (prob) { skip(prob); continue }
    if (seen.has(p.card_id)) { skip('duplicate_card'); continue }
    seen.add(p.card_id)
    const card = cards.get(p.card_id)
    if (!card) { skip('card_missing_in_db'); continue }
    const url = card.source_url ?? origins.get(card.origin_ref)?.source_url ?? null
    if (!sourceCache.has(url)) sourceCache.set(url, await readSource(url))
    const src = sourceCache.get(url)
    if (src.problem) { skip(src.problem); continue }
    const sim = checkSimilarity(src.text, String(p.content))
    if (sim.verdict !== 'pass') { skip('similarity'); for (const r of sim.reasons) reasons[r] = (reasons[r] ?? 0) + 1; continue }
    passed.push({ draft: p, card, spec, rules, sim })
  }
}
sourceCache.clear()

const existing = new Set()
const ids = passed.map((x) => sourceIdOf(x.card.id, x.spec))
for (let i = 0; i < ids.length; i += 100) {
  const { data, error } = await db.from('library_articles').select('source_id').eq('source', 'original').in('source_id', ids.slice(i, i + 100))
  if (error) throw error
  for (const r of data ?? []) existing.add(r.source_id)
}
const fresh = passed.filter((x) => !existing.has(sourceIdOf(x.card.id, x.spec)))
if (passed.length > fresh.length) skipped.already_held = passed.length - fresh.length

let inserted = null
let batchId = null
if (COMMIT && fresh.length) {
  const { data: batch, error: be } = await db.from('article_compose_batches')
    .insert({ topic: `씨앗 재작업 P4R ${run} — ${chunkSpec ? `${chunkSpec.band}.${chunkSpec.item_type}` : ''} ${fresh.length}편`, status: 'done' }).select('id').single()
  if (be) throw new Error(`배치 생성 실패: ${be.message}`)
  batchId = batch.id
  const checkedAt = new Date().toISOString()
  inserted = 0
  for (const x of fresh) {
    const { error } = await db.from('library_articles').insert(holdingRow({ ...x, batchId, run, checkedAt }))
    if (error) skip(`insert_error:${error.code ?? 'x'}`)
    else inserted++
  }
}
const sims = fresh.map((x) => similaritySummary(x.sim))
// 글마다 축별 측정값 · 목표 띠(자리의 band) 범위 안/밖 — 유사도를 통과한 글(passed · 이미 보유 포함)만 잰다.
const bandReport = measure ? passed.map((x) => {
  const m = measure.features(String(x.draft.content))
  const fit = bandFit(m, measure.prose(x.spec.band))
  return { card_id: x.card.id, band: x.spec.band, band_fit: fit.band_fit, off: fit.off_axes, off_axes: fit.off_axes.map((o) => `${o.axis} ${o.value} ${o.dir}(${o.fit} · p25–75 ${o.range_p25_p75.join('–')})`),
    measured: Object.fromEntries(['sent_mean', 'vl_avg', 'hard_ratio', 'clauses_per_sent', 'passive_per_sent', 'abstract_ratio', 'concepts_per_sent'].map((k) => [k, typeof m[k] === 'number' ? Math.round(m[k] * 1000) / 1000 : null])) }
}) : null
const bandSummary = bandReport ? bandReport.reduce((o, r) => ((o[r.band_fit] = (o[r.band_fit] ?? 0) + 1), o), {}) : 'unavailable'
const offCount = bandReport ? bandReport.flatMap((r) => r.off.map((o) => `${o.axis} ${o.dir}`)).reduce((o, k) => ((o[k] = (o[k] ?? 0) + 1), o), {}) : null
if (bandReport) for (const r of bandReport) delete r.off
// 기준 바로 아래(6낱말 이상) 겹침 — 새 글(우리 글) 쪽 구간만 보인다(원문은 보이지 않는다). 일반 구인지 고유명인지 사람이 본다.
const nearRuns = fresh.flatMap((x) => x.sim.runs.filter((r) => r.words >= 6).map((r) => ({ card_id: x.card.id, words: r.words, draft_span: String(x.draft.content).slice(r.start, r.end) })))
console.log(JSON.stringify({
  run, commit: COMMIT, drafts, passed: passed.length, to_insert: fresh.length, inserted, batch: batchId, skipped, similarity_reasons: reasons,
  max_longest_run: sims.reduce((a, s) => Math.max(a, s.longest_run), 0), max_covered: sims.reduce((a, s) => Math.max(a, s.covered), 0), near_runs: nearRuns, band_measure: bandSummary, band_off_axes: offCount,
}))
if (COMMIT && fresh.length) console.log('이어서: scripts/acp/reprocess.mjs --missing-vocab --commit (어휘 · 밴드) → 원장 · 띠 적재 길로 보유 셈에 넣는다.')
if (bandReport) for (const r of bandReport) console.log(JSON.stringify(r))
