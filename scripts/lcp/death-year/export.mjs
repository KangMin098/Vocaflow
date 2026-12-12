// scripts/lcp/death-year/export.mjs
//
// ── README: library_books 사망연도 백필 드레인 (LCP 소싱 P2-1) ─────────────────────────
// 목적: author_death_year 가 빈 행(과 번역서의 번역자)을 Wikidata P570 → Open Library 로 채워
//       KR 보호기간(사후 70년, 1962 이전 사망은 만료) 판정의 근거를 만든다.
//
// 3단:
//   1) node scripts/lcp/death-year/export.mjs            → work/chunk-NN.json (저자별 묶음 · 제목 · 번역 신호)
//        재실행 안전: 이미 chunk-NN.out.json 이 있는 청크의 저자는 다시 내보내지 않는다(--fresh 로 전부 다시).
//   2) node scripts/lcp/death-year/resolve.mjs           → work/chunk-NN.out.json
//        Wikidata wbsearchentities + wbgetentities(P31=Q5, P569, P570, P106, P800) 로 후보를 고르고
//        동명이인은 대표작(P800)·작가 직업·생몰연도와 원작 발표연도 정합으로 가린다. 없으면 Open Library
//        저자 검색(death_date + top_work 제목 일치). 필명·공저·불명·동명이인 미해소는 비워 두고 reason 을 남긴다.
//        모든 HTTP 응답은 work/cache/ 에 저장 → 재실행은 네트워크를 부르지 않는다(재실행 안전).
//        User-Agent 에 이메일 없음 · host 별 최소 간격 400ms(Wikidata)/1000ms(Open Library).
//        출력은 사람이(에이전트가) 표본 검토할 수 있도록 근거 URL·후보 수·판정 사유를 함께 쓴다.
//   3) node scripts/lcp/death-year/import.mjs [--commit] → 기본 dry-run.
//        author_death_year 가 아직 null 인 행만 채우고, curation_metadata 에는 키 하나
//        (`death_year_evidence`)만 더한다 — 기존 객체를 읽어 그 키만 바꿔 쓴다(통째 덮기 금지).
//        빈 값은 쓰지 않고 사유별 건너뜀 수를 출력한다. 같은 값이 이미 있으면 건너뛴다(재실행 안전).
//
// 번역서: translation-rights.ts 의 classifyTranslationRights 로 번역 신호를 잡고, SE 경로 기여자 슬러그를
//   번역자 후보로 같은 방식으로 조회한다. 번역자 사망연도는 열이 없어 death_year_evidence.translators[]·
//   translator_death_year(전원 확인됐을 때 가장 늦은 해, 하나라도 미확인이면 null)로 남긴다.
// 공저: 각 사람을 조회해 근거에 남기되 author_death_year 는 비운다(reason=joint_authors) — 사용자 결정.
// --table seed_catalog: library_seed_catalog.author_death_year 대상(라이선스 열이 없어 소스 정책 SOURCE_LICENSE 로
//   CC 소스를 거른다). 청크는 work/seed_catalog/, 캐시는 공유. 이미 처리된 판단 단위는 저자가 아니라 **행 id** —
//   수확으로 기존 저자의 새 행이 늘어도 다시 내보내고, resolve 는 같은 이름을 캐시로 푼다(네트워크 0).
// DB 쓰기 전후로 /db-checkpoint 를 건다. 드레인 도움말: apps/web/src/lib/admin/help/curation.ts drain.

import { existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'

import { makeClient } from '../../dict-common.mjs'
import { classifyTranslationRights, standardEbooksUnresolvedContributorSlugs } from '../../../packages/library-pipeline/src/rights/translation-rights.ts'
import { EVIDENCE_KEY, IS_CATALOG, TARGET, WORK_DIR, chunkFiles, ensureDirs, readJson, slugToName, writeJson } from './common.mjs'

/** 「Rolland, Romain」 → 「Romain Rolland」 (쉼표 하나일 때만) */
const unsortName = (s) => {
  const m = /^([^,]+),\s*([^,]+)$/.exec(String(s).trim())
  return m ? `${m[2].trim()} ${m[1].trim()}` : String(s).trim()
}

const CHUNK = 40
// 카탈로그에는 license 열이 없다 — 사망연도가 판정에 쓰이는 PD 소스만(정본 SOURCE_LICENSE: apps/web/src/lib/library/sourcing/plan.ts).
// plan.ts 는 확장자 없는 import 라 node 로 직접 못 읽어 PD 소스 목록만 둔다. CC·개별 확인 소스는 사망연도와 무관.
const PD_CATALOG_SOURCES = new Set(['gutenberg', 'standard_ebooks', 'librivox'])
const fresh = process.argv.includes('--fresh')
// --retry-unresolved: 앞선 청크에서 사망연도를 못 찾은 행(저자 빈 값)을 다시 내보낸다 — 이름 정규화(⑨-2) 뒤 재조회용.
const retryUnresolved = process.argv.includes('--retry-unresolved')
const nowYear = new Date().getUTCFullYear()

const sb = makeClient()
const rows = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await sb
    .from(TARGET.table)
    .select(
      IS_CATALOG
        ? 'id,title,author,status:curation_status,source,source_id,published_year,author_death_year,language,curation_meta'
        : 'id,title,author,status,source,source_id,license,original_publish_year,author_death_year,language,curation_metadata',
    )
    .order('id')
    .range(from, from + 999)
  if (error) throw new Error(error.message)
  rows.push(
    ...(IS_CATALOG
      ? data.map((r) => ({ ...r, license: r.curation_meta?.license ?? (PD_CATALOG_SOURCES.has(r.source) ? 'PD-US' : 'CC (source policy)'), original_publish_year: r.published_year, curation_metadata: r.curation_meta }))
      : data),
  )
  if (data.length < 1000) break
}

ensureDirs()
const done = new Set()
if (fresh) {
  for (const f of [...chunkFiles('in'), ...chunkFiles('out')]) rmSync(f)
} else {
  // books: 저자 단위 · seed_catalog: 행 id 단위(수확 뒤 재실행에서 기존 저자의 새 행도 잡는다)
  for (const f of chunkFiles('out')) for (const g of readJson(f).groups ?? []) {
    const unresolved = retryUnresolved && g.author_result?.death_year == null
    if (unresolved) continue
    if (IS_CATALOG) for (const b of g.books ?? []) done.add(b.id)
    else done.add(g.author)
  }
  // 아직 resolve 되지 않은 입력 청크는 다시 만든다(중복 방지)
  for (const f of chunkFiles('in')) if (!existsSync(f.replace(/\.json$/, '.out.json'))) rmSync(f)
}

const groups = new Map()
let targeted = 0
for (const r of rows) {
  const tr = classifyTranslationRights(
    { source: r.source, source_id: r.source_id, author: r.author, language: r.language, curation_metadata: r.curation_metadata },
    nowYear,
  )
  const isTranslationSignal = tr.status !== 'original'
  const hasEvidence = !!(r.curation_metadata && r.curation_metadata[EVIDENCE_KEY])
  const needAuthor = r.author_death_year == null
  const needTranslator = isTranslationSignal && !hasEvidence && tr.verified_by == null
  if (!needAuthor && !needTranslator) continue
  if (/^\s*cc/i.test(r.license ?? '') && !needTranslator) continue // CC 는 사망연도와 무관
  targeted++
  const key = (r.author ?? '').trim() || '(null)'
  if (done.has(IS_CATALOG ? r.id : key)) continue
  const g = groups.get(key) ?? { author: key, books: [] }
  const contribSlugs = r.source === 'standard_ebooks' ? standardEbooksUnresolvedContributorSlugs(r.source_id) : []
  // Faded Page: 상세 기여자 중 번역자(정렬명 「Last, First」) · 필명 뒤 실명(정렬명)
  const meta = r.curation_metadata ?? {}
  const fpTranslators = r.source === 'faded_page' && Array.isArray(meta.faded_page_contributors)
    ? meta.faded_page_contributors.filter((c) => /translat/i.test(c?.role ?? '') && c?.name).map((c) => ({ slug: `faded_page:${c.name}`, name: unsortName(c.name) }))
    : []
  const legalName = typeof meta.faded_page_author_sort === 'string' ? meta.faded_page_author_sort : null
  g.books.push({
    id: r.id,
    title: r.title,
    status: r.status,
    source: r.source,
    source_id: r.source_id,
    license: r.license,
    original_publish_year: r.original_publish_year,
    author_death_year: r.author_death_year,
    need_author: needAuthor,
    translation_signals: tr.signals,
    contributor_candidates: [...contribSlugs.map((s) => ({ slug: s, name: slugToName(s) })), ...fpTranslators],
    legal_name: legalName,
  })
  groups.set(key, g)
}

const list = [...groups.values()].sort((a, b) => a.author.localeCompare(b.author))
let n = Math.max(0, ...chunkFiles('in').map((f) => Number(f.match(/chunk-(\d+)\.json$/)[1])))
for (let i = 0; i < list.length; i += CHUNK) {
  n++
  const file = join(WORK_DIR, `chunk-${String(n).padStart(2, '0')}.json`)
  writeJson(file, { chunk: n, exported_at: new Date().toISOString(), groups: list.slice(i, i + CHUNK) })
}
console.log(`[${TARGET.table}] 대상 행 ${targeted} · 새로 내보낸 저자 ${list.length} · 이미 처리된 저자 ${done.size} · 청크 ${Math.ceil(list.length / CHUNK)}`)
