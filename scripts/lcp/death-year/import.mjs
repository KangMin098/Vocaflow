// scripts/lcp/death-year/import.mjs
// 사망연도 백필 드레인 3단 — work/chunk-NN.out.json → library_books. 설명은 export.mjs 머리말.
//   node scripts/lcp/death-year/import.mjs            # dry-run(기본) — 쓸 행·건너뛸 사유만 출력
//   node scripts/lcp/death-year/import.mjs --commit   # 실제 쓰기
// 쓰기 규칙:
//   - author_death_year 는 DB 값이 아직 null 일 때만 채운다(다르면 conflict 로 건너뜀 — 사람 판단).
//   - curation_metadata 는 행을 다시 읽어 `death_year_evidence` 키 하나만 바꿔 쓴다(다른 키 보존).
//   - 저자·번역자 모두 빈 값이면 아무것도 쓰지 않는다. 같은 근거가 이미 있으면 건너뛴다 → 재실행 안전.
//   - --table seed_catalog 이면 library_seed_catalog(author_death_year · curation_meta) 에 같은 규칙으로 쓴다.
//   - 행 단위 쓰기는 150ms 간격(≈6건/초) — DB 단건 쓰기 폭주 방지.

import { isDeepStrictEqual } from 'node:util'

import { makeClient } from '../../dict-common.mjs'
import { EVIDENCE_KEY, TARGET, chunkFiles, readJson } from './common.mjs'

const commit = process.argv.includes('--commit')
const sb = makeClient()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const plan = []
for (const f of chunkFiles('out')) {
  for (const g of readJson(f).groups) {
    const a = g.author_result
    const authorPersons = a.persons ?? [a]
    for (const b of g.books) {
      plan.push({ id: b.id, title: b.title, author: g.author, a, authorPersons, b })
    }
  }
}

const skipped = {}
const skip = (why) => { skipped[why] = (skipped[why] ?? 0) + 1 }
let wroteYear = 0, wroteEvidenceOnly = 0, unchanged = 0
const ids = plan.map((p) => p.id)
const current = new Map()
for (let i = 0; i < ids.length; i += 200) {
  const { data, error } = await sb.from(TARGET.table).select(`id,author_death_year,${TARGET.meta}`).in('id', ids.slice(i, i + 200))
  if (error) throw new Error(error.message)
  for (const r of data) current.set(r.id, { id: r.id, author_death_year: r.author_death_year, curation_metadata: r[TARGET.meta] })
}

for (const p of plan) {
  const row = current.get(p.id)
  if (!row) { skip('row_missing'); continue }
  const year = p.b.need_author ? p.a.death_year : null
  const hasAuthorInfo = p.a.death_year != null || (p.a.persons ?? []).some((x) => x.death_year != null)
  const hasTranslatorInfo = p.b.translators.some((t) => t.death_year != null)
  if (p.b.need_author && p.a.death_year == null) skip(`author_empty:${String(p.a.reason).split('+')[0]}`)
  if (!hasAuthorInfo && !hasTranslatorInfo) continue

  const evidence = {
    version: 1,
    resolved_by: 'scripts/lcp/death-year (wikidata P570 → openlibrary)',
    author: {
      name: p.author,
      death_year: p.a.death_year ?? null,
      reason: p.a.death_year == null ? p.a.reason : null,
      persons: p.authorPersons
        .filter((x) => x.death_year != null || x.reason)
        .map((x) => ({ name: x.name ?? p.author, death_year: x.death_year ?? null, birth_year: x.birth_year ?? null, method: x.method ?? null, match: x.match ?? null, evidence: x.evidence ?? [], reason: x.death_year == null ? x.reason : null })),
    },
    translators: p.b.translators.map((t) => ({ name: t.name, slug: t.slug, role: t.role, death_year: t.death_year ?? null, method: t.method ?? null, match: t.match ?? null, evidence: t.evidence ?? [], reason: t.death_year == null ? t.reason : null })),
    translator_death_year: p.b.translator_death_year,
    translator_reason: p.b.translator_reason,
  }
  const cm = row.curation_metadata && typeof row.curation_metadata === 'object' ? row.curation_metadata : {}
  const prevEv = cm[EVIDENCE_KEY]
  const sameEvidence = prevEv && isDeepStrictEqual({ ...prevEv, resolved_at: undefined }, { ...evidence, resolved_at: undefined })
  let setYear = false
  if (year != null) {
    if (row.author_death_year == null) setYear = true
    else if (row.author_death_year !== year) skip('conflict_existing_year')
  }
  if (!setYear && sameEvidence) { unchanged++; continue }

  const patch = {}
  if (setYear) patch.author_death_year = year
  if (!sameEvidence) patch.curation_metadata = { ...cm, [EVIDENCE_KEY]: { ...evidence, resolved_at: new Date().toISOString() } }
  if (setYear) wroteYear++; else wroteEvidenceOnly++
  if (!commit) continue
  // 바로 앞에서 다시 읽어 그 사이 다른 세션이 바꾼 키를 잃지 않는다(read-modify-write).
  const { data: fresh, error: e1 } = await sb.from(TARGET.table).select(`author_death_year,${TARGET.meta}`).eq('id', p.id).single()
  if (e1) throw new Error(e1.message)
  if (patch.curation_metadata) {
    const ev = patch.curation_metadata[EVIDENCE_KEY]
    delete patch.curation_metadata
    patch[TARGET.meta] = { ...(fresh[TARGET.meta] ?? {}), [EVIDENCE_KEY]: ev }
  }
  let q = sb.from(TARGET.table).update(patch).eq('id', p.id)
  if (setYear) q = q.is('author_death_year', null)
  const { error } = await q
  if (error) throw new Error(`${p.id} ${error.message}`)
  await sleep(150)
}

console.log(`${commit ? 'COMMIT' : 'DRY-RUN'} [${TARGET.table}] · 대상 책 ${plan.length}`)
console.log(`  사망연도 채움 ${wroteYear} · 근거만 기록 ${wroteEvidenceOnly} · 이미 같음 ${unchanged}`)
console.log('  건너뜀(사유별):', skipped)
