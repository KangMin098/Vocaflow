// scripts/play/today-prep/rights-fix.mts
//
// **Play 500 — 권리 관문 HOLD 92권 정리(2026-12-19).** readiness.json summary.rights_blocked 기준.
//   GDL 51권: 표기 「CC-BY-4.0」 만 다르다 → 코드 관문을 공용 함수(play-factory/play-license.ts)로 고쳤다. DB 는 쓰지 않는다.
//            여기서는 책별 근거(책 안 출처 문장 · 적재 가드 통과 · 권리 기록 pass)만 대조해 rights-gdl.json 에 남긴다.
//   StoryWeaver 41권: 권리 기록(curation_metadata.rights) 누락 + 카탈로그 접근 보류(/read 401).
//            이미 가진 근거 = StoryWeaver 뒷장에서 읽은 출처 문장(ingestFromStoryWeaver → attribution · publication_attribution,
//            2026-12-08 backfill commit/dry-run 기록). 새 다운로드·StoryWeaver 호출 없음.
//            근거가 「CC BY 4.0」 하나로만 읽히는 책만 채운다 — SQL 을 만들어 rights-sw.apply.sql 에 쓴다(적용은 별도 — 2026-12-19 MCP execute_sql 로 적용: 카탈로그 40 · 책 41).
// 판정 기록은 ai_review(사람 확인 아님). 쓰기는 jsonb 키 더하기만 — 기존 키는 덮지 않고, 카탈로그 rights 는 옛 값을 rights_prev_20261219 로 보존.
//
// 실행(apps/web 에서, 읽기 전용):
//   pnpm exec tsx --tsconfig tsconfig.json ../../scripts/play/today-prep/rights-fix.mts
// 재실행 안전: 읽기만. 20261219/rights-gdl.json · rights-sw.json · rights-sw.apply.sql 만 덮어쓴다. 적용 뒤 다시 돌리면 「이미 rights 기록 있음」으로 hold 가 나온다(덮지 않는 가드).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { computeCatalogRights, type CatalogRightsRow } from '../../../apps/web/src/lib/library/catalog/rights-apply'
import { normalizeCcBy, playLicenseOk } from '../../../apps/web/src/lib/play-factory/play-license'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const DEV_PROJECT_REF = 'jajenrevcbmrpaliomxv'
if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.includes(DEV_PROJECT_REF)) throw new Error('개발 DB 아님')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient
const OUT_DIR = path.join(repo, 'scripts/play/today-prep/20261219')
const AI_MODEL = 'claude-opus-5-5'
const NOW = new Date()
const TODAY = NOW.toISOString().slice(0, 10)
const RESTRICTED = /all rights reserved|non-?commercial|\bBY-NC\b|\bNC\b|no ?deriv|\bBY-ND\b|\bND\b|share ?alike|\bBY-SA\b/i

type Json = Record<string, unknown>
interface Book {
  id: string; title: string; source: string; source_id: string; source_url: string | null; author: string | null
  age_band: string | null; license: string | null; created_at: string; curation_metadata: Json
}
const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(repo, rel), 'utf8'))
const readiness = readJson('scripts/play/today-prep/20261219/readiness.json') as { summary: { rights_blocked: { bookId: string; source: string; issues: string[] }[] } }
const blocked = readiness.summary.rights_blocked
// StoryWeaver 뒷장 출처 문장 — 2026-12-08 backfill(ingestFromStoryWeaver 로 /read 뒷장을 읽어 만든 credit). commit 이 정본, 없으면 dry-run.
const backfill = new Map<string, { credit: string; run: string }>()
for (const run of ['dry-run', 'commit']) {
  const rel = `scripts/lcp/sourcing/runs/20261208-storyweaver-backfill-${run}.json`
  for (const d of (readJson(rel).done ?? []) as { id: string; credit: string | null }[]) if (d.credit) backfill.set(d.id, { credit: d.credit, run: rel })
}

async function books(ids: string[]): Promise<Book[]> {
  const { data, error } = await db.from('library_books').select('id,title,source,source_id,source_url,author,age_band,license,created_at,curation_metadata').in('id', ids)
  if (error) throw new Error(error.message)
  return (data ?? []) as Book[]
}
async function seeds(ids: string[]) {
  const { data, error } = await db.from('library_seed_catalog').select('id,imported_book_id,source,source_id,title,author,author_death_year,published_year,source_url,curation_meta,language').in('imported_book_id', ids)
  if (error) throw new Error(error.message)
  return new Map(((data ?? []) as (CatalogRightsRow & { id: string; imported_book_id: string })[]).map((r) => [r.imported_book_id, r]))
}
const creditLicense = (credit: string | undefined | null) => credit?.match(/under a (.+?) license/i)?.[1]?.trim() ?? null
const sqlStr = (s: string) => `'${s.replace(/'/g, "''")}'`
const jsonb = (v: unknown) => `${sqlStr(JSON.stringify(v))}::jsonb`

// ── GDL ──
async function gdl() {
  const ids = blocked.filter((b) => b.source === 'gdl').map((b) => b.bookId)
  const rows = await books(ids)
  const seedMap = await seeds(ids)
  const guardCommit = { sha: '8db224233', at: '2026-12-13T05:18:50Z', note: 'gdlRawBook mentionsRestrictedTerms(backText) — 책 안 NC·ND·저작권 유보 표기면 적재 거부' }
  const items = rows.sort((a, b) => a.title.localeCompare(b.title)).map((b) => {
    const r = (b.curation_metadata.rights ?? {}) as Json
    const att = (b.curation_metadata.attribution ?? {}) as Json
    const text = String(att.text ?? '')
    const seed = seedMap.get(b.id)
    const seedRights = (seed?.curation_meta?.rights ?? {}) as Json
    const inBook = /released under cc by 4\.0|cc-by-4\.0 licensed|licenses\/by\/4\.0/i.test(text)
    const checks = {
      license_normalized: normalizeCcBy(b.license),
      code_gate_now: b.age_band === 'kids' && playLicenseOk(b.license),
      kids: b.age_band === 'kids',
      record_pass: (r.candidate_verdict as Json | undefined)?.verdict === 'pass',
      record_basis_cc: r.basis === 'license_cc',
      share_alike: r.share_alike === true,
      needs_legal_check: r.needs_legal_check === true,
      seed_pass: seedRights.verdict === 'pass',
      ingest_after_guard: Date.parse(b.created_at) > Date.parse(guardCommit.at),
      attribution_restricted_terms: RESTRICTED.test(text.replace(/CC BY 4\.0|CC-BY-4\.0/gi, '')),
      in_book_cc_by_statement: inBook,
    }
    const ok = checks.code_gate_now && checks.record_pass && checks.record_basis_cc && !checks.share_alike && !checks.needs_legal_check
      && checks.seed_pass && checks.ingest_after_guard && !checks.attribution_restricted_terms
    return {
      bookId: b.id, title: b.title, source_id: b.source_id, license: b.license, checks,
      evidence: inBook ? '책 안 출처 문장(Story Attribution)이 CC BY 4.0 을 직접 적음 + 적재 가드 통과 + 권리 기록 pass'
        : '카탈로그 CC-BY-4.0 + 적재 가드(책 안 뒷장 NC·ND·유보 표기 없음) 통과 + 권리 기록 pass — 책 안 문장은 출처 키에 저장되지 않음',
      verdict: ok ? 'unblocked_by_code' : 'still_blocked',
    }
  })
  const out = {
    generated_at: NOW.toISOString(), generator: 'scripts/play/today-prep/rights-fix.mts', review: 'ai_review', ai_model: AI_MODEL, human_review: false,
    note: 'GDL 표기 「CC-BY-4.0」 → 공용 함수 playLicenseOk(정규 표기 CC BY 4.0)로 코드 관문 통과. NC·ND·SA 표기는 계속 거부. DB 쓰기 없음.',
    guard: guardCommit,
    counts: { total: items.length, unblocked: items.filter((i) => i.verdict === 'unblocked_by_code').length, still_blocked: items.filter((i) => i.verdict !== 'unblocked_by_code').length, in_book_statement: items.filter((i) => i.checks.in_book_cc_by_statement).length },
    remaining_code_paths: ['supabase/migrations/20261209090000_play_book_editions.sql play_book_adaptable() — DB 함수가 아직 ^CC BY [0-9.]+$ 만 허용(Play 판 개작 저장 경로 · 오늘의 책 원서 경로 아님). 바꾸려면 마이그레이션 승인 필요.'],
    items,
  }
  fs.writeFileSync(path.join(OUT_DIR, 'rights-gdl.json'), JSON.stringify(out, null, 1) + '\n')
  return out.counts
}

// ── StoryWeaver ──
async function storyweaver() {
  const ids = blocked.filter((b) => b.source === 'storyweaver').map((b) => b.bookId)
  const rows = await books(ids)
  const seedMap = await seeds(ids)
  // 적용용 간결 SQL(같은 결과) — 근거 문장을 한 번만 싣고 jsonb 는 서버에서 조립한다.
  const apply: { book_id: string; seed_id: string | null; credit: string; author: string | null; translator: string | null; source_url: string; seed_url: string | null; extra: Json | null }[] = []
  const SEED_TEMPLATE = { us: 'free', kr: 'free', commercial: true, derivatives: true, verdict: 'pass', reasons: [], author_death_year: null, kr_status: 'licensed', us_status: 'licensed', basis: 'license_cc', territory: 'global', needs_legal_check: false, share_alike: false, takedown_on_request: false }
  const sameTemplate = (c: Json) => Object.entries(SEED_TEMPLATE).every(([k, v]) => JSON.stringify(c[k]) === JSON.stringify(v))
    && Object.keys(c).every((k) => k in SEED_TEMPLATE || k === 'decided_at' || k === 'evidence_urls')
  const items = rows.sort((a, b) => a.title.localeCompare(b.title)).map((b) => {
    const att = b.curation_metadata.attribution as Json | null | undefined
    const pub = b.curation_metadata.publication_attribution as Json | null | undefined
    const sw = (b.curation_metadata.storyweaver ?? {}) as Json
    const bf = backfill.get(b.id)
    const credit = (att?.text as string | undefined) ?? (pub?.credit as string | undefined) ?? bf?.credit ?? null
    const creditSource = att?.text ? 'library_books.curation_metadata.attribution.text(StoryWeaver 뒷장 · ingestFromStoryWeaver)' : bf ? `${bf.run} credit(StoryWeaver 뒷장 · ingestFromStoryWeaver)` : null
    const licenses = [creditLicense(credit), att?.license as string | undefined, pub?.license as string | undefined, bf ? creditLicense(bf.credit) : undefined].filter((x): x is string => !!x)
    const distinct = [...new Set(licenses.map((l) => normalizeCcBy(l) ?? `X:${l}`))]
    const problems: string[] = []
    if (!credit) problems.push('출처 문장 없음')
    if (distinct.length !== 1 || distinct[0] !== 'CC BY 4.0') problems.push(`라이선스 근거 불일치·CC BY 4.0 아님(${licenses.join(' / ') || '없음'})`)
    if (credit && RESTRICTED.test(credit)) problems.push('출처 문장에 NC·ND·SA·유보 언급')
    if (b.age_band !== 'kids') problems.push('age_band≠kids')
    if (normalizeCcBy(b.license) !== 'CC BY 4.0') problems.push(`library_books.license=${b.license}`)
    if (b.curation_metadata.rights) problems.push('이미 rights 기록 있음 — 덮지 않음')
    const seed = seedMap.get(b.id) ?? null
    const fill = problems.length === 0
    const author = (Array.isArray(pub?.authors) && (pub!.authors as string[])[0]) || b.author || credit?.match(/written by (.+?), illustrated/)?.[1] || null
    const translator = credit?.match(/translated by (.+?) from the original/)?.[1] ?? null
    const sourceUrl = (att?.source_url as string | undefined) ?? b.source_url ?? `https://storyweaver.org.in/stories/${b.source_id}`
    const evidence = { review: 'ai_review', ai_model: AI_MODEL, human_review: false, checked_on: TODAY, method: 'stored_storyweaver_backpage_attribution', credit, credit_source: creditSource, backfill_run: bf?.run ?? null, new_download: false }

    let seedPlan: Json | null = null
    if (fill && seed) {
      const verification = { method: 'stored_storyweaver_backpage_attribution', license: 'CC BY 4.0', attribution: credit, checked_on: TODAY, source: creditSource, review: 'ai_review', ai_model: AI_MODEL, human_review: false }
      const nextMeta = { ...(seed.curation_meta ?? {}), item_license_verified: true, item_license_verification: verification, ...((seed.curation_meta as Json | null)?.license ? {} : { license: 'CC BY 4.0' }) }
      const computed = computeCatalogRights({ ...seed, curation_meta: nextMeta } as CatalogRightsRow, NOW)
      const prevRights = (seed.curation_meta as Json | null)?.rights as Json | undefined
      const alreadyVerified = (seed.curation_meta as Json | null)?.item_license_verified !== undefined
      seedPlan = { evidence_urls: computed.evidence_urls, seed_id: seed.id, prev_verdict: prevRights?.verdict ?? null, prev_reasons: prevRights?.reasons ?? null, next_verdict: computed.verdict, next_reasons: computed.reasons, already_verified_key: alreadyVerified }
      seedPlan.template_ok = sameTemplate(computed as unknown as Json)
    }
    let bookRights: Json | null = null
    if (fill && (!seed || (seedPlan && seedPlan.next_verdict === 'pass' && seedPlan.template_ok && !seedPlan.already_verified_key))) {
      bookRights = {
        basis: 'license_cc', territory: 'global', kr_status: 'licensed', us_status: 'licensed',
        needs_legal_check: false, share_alike: false, takedown_on_request: false,
        decided_at: NOW.toISOString(), by: 'play500-rights-20261219', regions: null, us: 'free', kr: 'free',
        candidate_verdict: { verdict: 'pass', reasons: [] }, license: 'CC BY 4.0', author, author_death_year: null, death_year_source_url: '',
        translator, source_url: sourceUrl, evidence,
      }
      const add: Json = { rights: bookRights }
      if (!att?.text && credit) {
        add.attribution = { text: credit, source: 'storyweaver', license: 'CC BY 4.0', source_url: sourceUrl, fetched_at: '2026-12-08', evidence_run: bf?.run ?? null }
      }
      if (!pub && credit) {
        add.publication_attribution = {
          schema: 'vocaflow/book-attribution@1', credit, license: 'CC BY 4.0', authors: (sw.authors as string[] | undefined)?.map((s) => s.replace(/\s+/g, ' ')) ?? (author ? [author] : []),
          illustrators: (sw.illustrators as string[] | undefined)?.map((s) => s.replace(/\s+/g, ' ')) ?? [], publisher: (sw.publisher as string | undefined) ?? null,
          sources: [{ url: sourceUrl, title: b.title }], donors: [], changes: 'No changes to the text.',
        }
      }
      const keys = Object.keys(add)
      const { rights: _r, ...extra } = add
      apply.push({ book_id: b.id, seed_id: seed?.id ?? null, credit: credit!, author, translator, source_url: sourceUrl, seed_url: seed ? ((seedPlan as Json).evidence_urls as string[] | undefined)?.[0] ?? seed.source_url : null, extra: Object.keys(extra).length ? extra : null })
    }
    return {
      bookId: b.id, title: b.title, source_id: b.source_id, stage: (b.curation_metadata.play_slate_p500 as Json | undefined)?.stage ?? null,
      publisher: sw.publisher ?? null, created_by_children: sw.created_by_children ?? null,
      credit, credit_source: creditSource, licenses_seen: licenses,
      verdict: fill && bookRights ? 'fill' : 'hold', problems, seed: seedPlan, book_rights: bookRights,
      adds_attribution: !att?.text && !!credit && !!bookRights,
    }
  })
  const out = {
    generated_at: NOW.toISOString(), generator: 'scripts/play/today-prep/rights-fix.mts', review: 'ai_review', ai_model: AI_MODEL, human_review: false,
    note: 'StoryWeaver 41권 — 저장된 뒷장 출처 문장(ingestFromStoryWeaver)만 근거. 새 다운로드·StoryWeaver 호출 없음. 쓰기는 rights-sw.apply.sql(jsonb 키 더하기 · 카탈로그 옛 rights 보존).',
    counts: { total: items.length, fill: items.filter((i) => i.verdict === 'fill').length, hold: items.filter((i) => i.verdict !== 'fill').length },
    items,
  }
  fs.writeFileSync(path.join(OUT_DIR, 'rights-sw.json'), JSON.stringify(out, null, 1) + '\n')
  const lit = (v: string | null) => (v == null ? 'null' : sqlStr(v))
  const values = apply.map((r) => `(${sqlStr(r.book_id)}::uuid, ${r.seed_id ? `${sqlStr(r.seed_id)}::uuid` : 'null::uuid'}, ${sqlStr(r.credit)}, ${lit(r.author)}, ${lit(r.translator)}, ${sqlStr(r.source_url)}, ${lit(r.seed_url)}, ${r.extra ? jsonb(r.extra) : 'null::jsonb'})`)
  const ver = `jsonb_build_object('method','stored_storyweaver_backpage_attribution','license','CC BY 4.0','attribution',v.credit,'checked_on','${TODAY}','source','library_books.curation_metadata.attribution / 20261208 storyweaver-backfill credit(StoryWeaver 뒷장 · ingestFromStoryWeaver)','review','ai_review','ai_model','${AI_MODEL}','human_review',false)`
  const decided = NOW.toISOString()
  fs.writeFileSync(path.join(OUT_DIR, 'rights-sw.apply.sql'), `-- scripts/play/today-prep/20261219/rights-sw.apply.sql — rights-fix.mts 생성(적용용) — 근거 문장은 한 번만 싣고 jsonb 는 서버에서 조립.
-- jsonb 키 더하기만 · 카탈로그 옛 rights 는 rights_prev_20261219 로 보존 · 이미 있으면 건너뜀(재실행 안전).
with v(book_id, seed_id, credit, author, translator, source_url, seed_url, extra) as (values
${values.join(',\n')}
), s as (
  update public.library_seed_catalog c set curation_meta = c.curation_meta || jsonb_build_object(
    'rights_prev_20261219', c.curation_meta->'rights',
    'rights', ${jsonb(SEED_TEMPLATE)} || jsonb_build_object('decided_at','${decided}','evidence_urls', jsonb_build_array(v.seed_url)),
    'item_license_verified', true,
    'item_license_verification', ${ver})
    || case when c.curation_meta ? 'license' then '{}'::jsonb else jsonb_build_object('license','CC BY 4.0') end
  from v where c.id = v.seed_id and c.imported_book_id = v.book_id and not (c.curation_meta ? 'item_license_verified') and not (c.curation_meta ? 'rights_prev_20261219')
  returning c.imported_book_id
), bk as (
  update public.library_books b set curation_metadata = b.curation_metadata || jsonb_build_object('rights', jsonb_build_object(
    'basis','license_cc','territory','global','kr_status','licensed','us_status','licensed','needs_legal_check',false,'share_alike',false,'takedown_on_request',false,
    'decided_at','${decided}','by','play500-rights-20261219','regions',null,'us','free','kr','free','candidate_verdict',jsonb_build_object('verdict','pass','reasons','[]'::jsonb),
    'license','CC BY 4.0','author',v.author,'author_death_year',null,'death_year_source_url','','translator',v.translator,'source_url',v.source_url,
    'evidence', jsonb_build_object('review','ai_review','ai_model','${AI_MODEL}','human_review',false,'checked_on','${TODAY}','method','stored_storyweaver_backpage_attribution','credit',v.credit,'new_download',false)))
    || coalesce(v.extra, '{}'::jsonb)
  from v where b.id = v.book_id and b.source = 'storyweaver' and not (b.curation_metadata ? 'rights')
    and (v.extra is null or not (b.curation_metadata ?| array(select jsonb_object_keys(v.extra))))
  returning b.id
)
select (select count(*) from s) seeds_updated, (select count(*) from bk) books_updated;
`)
  return out.counts
}

console.log(JSON.stringify({ gdl: await gdl(), storyweaver: await storyweaver() }, null, 1))
