// scripts/lcp/rights-review/mark.mjs
// 한국 보호기간 내 발행본에 권리 표지(curation_metadata.rights_review)를 단다 — 사용자 결정 2026-12-04(inbox ②).
//   node scripts/lcp/rights-review/mark.mjs            # dry-run(기본) — 바꿀 행만 출력
//   node scripts/lcp/rights-review/mark.mjs --commit   # 실제 쓰기
// 두 단계(재실행 안전 — 두 번째 실행은 0건):
//   1) manual-research.json 반영 — author_death_year 는 DB 값이 null 일 때만 채우고,
//      근거는 curation_metadata.death_year_evidence.manual_review 키 하나로 병합(다른 키 보존).
//   2) 표지 — status='published' · CC 아님 · 실효 사망연도(저자 또는 조사된 실제 집필자) > 1962 이고
//      사망+71 > 올해인 행에 rights_review = {kr_protected, action, free_from, evidence, marked_at}.
//      action: 권리자가 적극적인 저자(ACTIVE_HOLDERS)는 hide_before_public_launch, 나머지는 keep_takedown_on_request.
// 하지 않는 것: status · copyright_safe_in_kr 변경, 내림(archived), 화면 노출 변경. 이미 같은 표지면 건너뛴다.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

import { makeClient } from '../../dict-common.mjs'

const commit = process.argv.includes('--commit')
const sb = makeClient()
const here = dirname(fileURLToPath(import.meta.url))
const research = JSON.parse(readFileSync(join(here, 'manual-research.json'), 'utf8'))
const NOW_YEAR = Number(process.env.RIGHTS_REVIEW_YEAR ?? new Date().getUTCFullYear())
const ACTIVE_HOLDERS = new Set(['Agatha Christie', 'P. G. Wodehouse', 'Philip K. Dick', 'T. S. Eliot'])
const isCc = (lic) => /^\s*cc/i.test(lic ?? '')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const { data: rows, error } = await sb
  .from('library_books')
  .select('id,title,author,author_death_year,license,curation_metadata')
  .eq('status', 'published')
if (error) throw new Error(error.message)
const byId = new Map(rows.map((r) => [r.id, r]))

async function writeMeta(id, key, value, extra = {}) {
  if (!commit) return
  const { data: fresh, error: e1 } = await sb.from('library_books').select('curation_metadata').eq('id', id).single()
  if (e1) throw new Error(e1.message)
  const cm = fresh.curation_metadata ?? {}
  const merged = typeof value === 'function' ? value(cm) : value
  const { error: e2 } = await sb.from('library_books').update({ ...extra, curation_metadata: { ...cm, [key]: merged } }).eq('id', id)
  if (e2) throw new Error(`${id} ${e2.message}`)
  await sleep(150)
}

// 1) 수동 조사 반영
let filledYear = 0, evidenceWritten = 0, researchSame = 0
const effectiveDeath = new Map() // id → { year, evidence }
for (const b of research.books) {
  const row = byId.get(b.id)
  if (!row) { console.log(`  [조사] 발행본 아님/없음: ${b.title}`); continue }
  const manual = { researched_at: research.researched_at, kind: b.kind, author_death_year: b.author_death_year ?? null, writers: b.writers ?? null, translators: b.translators ?? null, evidence: b.evidence, note: b.note, unresolved: b.unresolved ?? null }
  const ev = row.curation_metadata?.death_year_evidence ?? {}
  const sameEv = isDeepStrictEqual(ev.manual_review, manual)
  const setYear = b.author_death_year != null && row.author_death_year == null
  const writerMax = Math.max(...(b.writers ?? []).map((w) => w.death_year), b.author_death_year ?? -Infinity)
  if (Number.isFinite(writerMax)) effectiveDeath.set(b.id, { year: writerMax, evidence: b.evidence })
  if (sameEv && !setYear) { researchSame++; continue }
  if (setYear) filledYear++
  if (!sameEv) evidenceWritten++
  console.log(`  [조사] ${b.title}${setYear ? ` · 사망연도 ${b.author_death_year}` : ''}${sameEv ? '' : ' · 근거 병합'}`)
  await writeMeta(b.id, 'death_year_evidence', (cm) => ({ ...(cm.death_year_evidence ?? {}), manual_review: manual }), setYear ? { author_death_year: b.author_death_year } : {})
  if (setYear) row.author_death_year = b.author_death_year
}

// 2) 표지
const counts = { hide_before_public_launch: 0, keep_takedown_on_request: 0 }
let markSame = 0
for (const row of rows) {
  if (isCc(row.license)) continue
  const eff = effectiveDeath.get(row.id)
  const year = Math.max(row.author_death_year ?? -Infinity, eff?.year ?? -Infinity)
  if (!(year > 1962 && year + 71 > NOW_YEAR)) continue
  const evidence = eff?.year === year ? eff.evidence
    : row.curation_metadata?.death_year_evidence?.author?.persons?.flatMap((p) => p.evidence ?? []).find((u) => typeof u === 'string' && u.startsWith('http'))
      ?? row.curation_metadata?.death_year_evidence?.manual_review?.evidence ?? null
  const action = ACTIVE_HOLDERS.has(row.author) ? 'hide_before_public_launch' : 'keep_takedown_on_request'
  const prev = row.curation_metadata?.rights_review
  const core = { kr_protected: true, action, free_from: `${year + 71}-01-01`, evidence }
  if (prev && isDeepStrictEqual({ ...prev, marked_at: undefined }, { ...core, marked_at: undefined })) { markSame++; continue }
  counts[action]++
  console.log(`  [표지] ${action} · ${row.author} · ${row.title} · free_from ${core.free_from} · ${evidence ?? '근거 없음'}`)
  await writeMeta(row.id, 'rights_review', { ...core, marked_at: new Date().toISOString() })
}

console.log(`${commit ? 'COMMIT' : 'DRY-RUN'} · 발행본 ${rows.length}`)
console.log(`  조사: 사망연도 채움 ${filledYear} · 근거 병합 ${evidenceWritten} · 이미 같음 ${researchSame}`)
console.log(`  표지: hide_before_public_launch ${counts.hide_before_public_launch} · keep_takedown_on_request ${counts.keep_takedown_on_request} · 이미 같음 ${markSame}`)
