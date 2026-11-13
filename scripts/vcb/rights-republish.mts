// scripts/vcb/rights-republish.mts
// 공용 단어장 「출처·권리 기록해 재공개」(사용자 결정 2026-11-12) — 권리 확인된 세트만 저장 레시피로 다시 조립해
// 새 버전 SQL 을 만든다. c7-themed-republish.mts 를 청사진(blueprint) 세트 전반으로 일반화한 것.
//
// **DB 쓰기 없음.** 읽기만 한다(옛 행·단어·모집단). 결과는 두 파일:
//   · --out-json : 세트별 권리 판정·단어 diff·채점 — 드라이런 보고
//   · --out-sql  : 승인 후 적용할 SQL(새 버전 INSERT + source_attributions + 구독 이전). 적용은 사용자 승인 뒤.
//
// 대상: docs/final/review/vocab-shelf-rights-20261112.attributions.json 의 sets 중 모든 자료의 verdict 가
//   CONFIRMED_OK · NEEDS_ATTRIBUTION 인 세트(+ accept_share_alike=true 일 때만 NEEDS_ATTRIBUTION_SHARE_ALIKE).
//   옛 판은 2026-11-12 비공개 표식(c102_unpublished · c8_unpublished)이 있는 비공개 행이어야 한다(SQL 이 다시 확인).
//
// 실행 (레포 루트에서 — 키 값은 출력하지 않는다):
//   npx tsx --tsconfig apps/web/tsconfig.json scripts/vcb/rights-republish.mts --env-file apps/web/.env.local
//     [--now 2026-11-12T00:00:00.000Z] [--out-json …] [--out-sql …]

import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { getBlueprint, type BlueprintParams } from '@/lib/vcb/compose/blueprints'
import { PASS_THRESHOLD } from '@/lib/vcb/compose/evaluate'
import { composedSetRow, toSharedWords } from '@/lib/vcb/compose/publish'
import { themedRepublishSql, type RepublishOptions, type ThemedRepublishEntry } from '@/lib/vcb/compose/republish-sql'
import { effectiveMeaningSource, meaningProvenance } from '@/lib/vcb/compose/meaning-provenance'
import { fetchPublishedWords } from '@/lib/vcb/compose/resolve'
import { dryRunRecipe } from '@/lib/vcb/compose/run'
import type { Recipe } from '@/lib/vcb/compose/types'

const argv = process.argv.slice(2)
const arg = (name: string): string | undefined => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : undefined
}

const envFile = arg('env-file')
if (!envFile || !fs.existsSync(envFile)) {
  console.error('--env-file <path> 필요(NEXT_PUBLIC_SUPABASE_URL · SUPABASE_SERVICE_ROLE_KEY).')
  process.exit(1)
}
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]!]) process.env[m[1]!] = m[2]!.replace(/^["']|["']$/g, '')
}
const url = process.env['NEXT_PUBLIC_SUPABASE_URL']
const key = process.env['SUPABASE_SERVICE_ROLE_KEY']
if (!url || !key) {
  console.error('env 파일에 NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 없다')
  process.exit(1)
}
const rightsPath = arg('rights') ?? 'docs/final/review/vocab-shelf-rights-20261112.attributions.json'
const outJson = arg('out-json') ?? 'docs/final/review/vocab-shelf-rights-20261112.dryrun.json'
const outSql = arg('out-sql') ?? 'docs/final/review/vocab-shelf-rights-20261112.sql'
const now = arg('now') ?? new Date().toISOString()
// 사용자가 「출처 미확인 뜻풀이 공개 위험 감수」를 대화에서 결정했을 때만 켠다. 기본은 막는다.
const acceptUnverifiedMeanings = argv.includes('--accept-unverified-meanings')
// --own-topics: cat-topic-* 세트를 외부 주제 매핑 대신 Vocaflow 자체 주제 분류(dictionary_word_categories
// source='vocaflow-own', scripts/vcb/own-topics)로 다시 조립한다. 권리 기록은 자체 선정(internal_selection) 하나.
// 그 링크가 DB 에 적용(own_topics_apply, 승인 후)되기 전에는 모집단이 비어 '빈 세트'로 막힌다.
const ownTopics = argv.includes('--own-topics')
const OWN_TOPIC_SOURCE = 'vocaflow-own'
const OWN_TOPIC_ATTRIBUTION_KEY = 'vocaflow_own_topics'
function isOwnTopicSlug(slug: string): boolean {
  return slug.startsWith('cat-topic-')
}
const OWN_TOPIC_ATTRIBUTION: Record<string, unknown> = {
  source: OWN_TOPIC_ATTRIBUTION_KEY,
  kind: 'internal_selection',
  title: 'Vocaflow 자체 주제 분류 기반 선정',
  author: 'Vocaflow',
  license: 'Vocaflow 자체 편집물',
  license_url: null,
  url: null,
  commercial_use: true,
  modification: true,
  redistribution: true,
  obligations: [],
  modified: false,
  modification_note: 'Vocaflow 가 18개 주제로 직접 분류한 낱말(외부 주제 목록·매핑 미사용)에서 자체 청사진으로 고른 목록입니다.',
  rights_basis: '자체 분류 scripts/vcb/own-topics/SPEC.md · run-20261113(AI 분류 + 독립 AI 검수 review.json). 외부 Oxford 주제 매핑(source=imported) 미사용.',
  rights_status: 'confirmed',
  reviewed_by: 'ai_review',
  rights_record: 'scripts/vcb/own-topics/run-20261113/review.json',
  attribution_text: 'Vocaflow 가 직접 분류한 주제로 자체 사전에서 고른 목록입니다.',
}
const MARKER = 'rights_republish_20261112'
const OLD_MARKERS: Array<{ key: string; value: string }> = [
  { key: 'c102_unpublished', value: '20261112:no-rights-record' },
  { key: 'c8_unpublished', value: '20261112:no-run-ref' },
]

type Verdict = 'CONFIRMED_OK' | 'NEEDS_ATTRIBUTION' | 'NEEDS_ATTRIBUTION_SHARE_ALIKE' | 'UNCLEAR' | 'NOT_OK'
interface SourceRecord {
  verdict: Verdict
  [k: string]: unknown
}
interface Rights {
  reviewed_at: string
  reviewed_by: string
  sources: Record<string, SourceRecord>
  sets: Record<string, string[]>
  accept_share_alike: boolean
}
const rights = JSON.parse(fs.readFileSync(rightsPath, 'utf8')) as Rights

const STATUS: Partial<Record<Verdict, string>> = {
  CONFIRMED_OK: 'confirmed',
  NEEDS_ATTRIBUTION: 'attribution_required',
  NEEDS_ATTRIBUTION_SHARE_ALIKE: 'attribution_required_share_alike',
}
function allowed(v: Verdict): boolean {
  return v === 'CONFIRMED_OK' || v === 'NEEDS_ATTRIBUTION' || (v === 'NEEDS_ATTRIBUTION_SHARE_ALIKE' && rights.accept_share_alike)
}
/** DB 에 남길 출처 기록 — 판정 근거·검토자 포함. verdict 는 rights_status 로 옮긴다. */
function attributionFor(sourceKey: string): Record<string, unknown> {
  const { verdict, ...rest } = rights.sources[sourceKey]!
  return {
    ...rest,
    source: sourceKey,
    rights_status: STATUS[verdict],
    reviewed_at: rights.reviewed_at,
    reviewed_by: rights.reviewed_by,
    rights_record: path.basename(rightsPath),
  }
}

const client = createClient(url, key, { auth: { persistSession: false } })

interface OldRow {
  id: string
  slug: string
  title: string
  description: string | null
  cover_emoji: string | null
  version: number
  is_published: boolean
  curation_query: Record<string, unknown> | null
}

const report: Record<string, unknown>[] = []
const entries: ThemedRepublishEntry[] = []
const optsBySlug = new Map<string, RepublishOptions>()
const existingWords = await fetchPublishedWords(client, { limitSets: 120 })
const helpers = (() => {
  const src = fs.readFileSync(path.resolve('docs/final/review/wordset-republish-20261112.sql'), 'utf8')
  const s = src.indexOf('-- @@BEGIN helpers')
  const e = src.indexOf('-- @@END helpers')
  if (s < 0 || e < 0) throw new Error('H 블록을 찾지 못했다')
  return src.slice(s, e)
})()

for (const [slug, listedSources] of Object.entries(rights.sets)) {
  const own = ownTopics && isOwnTopicSlug(slug)
  const sources = own ? [] : listedSources
  const unknown = sources.filter((k) => !rights.sources[k])
  if (unknown.length > 0) throw new Error(`${slug}: 판정 없는 자료 ${unknown.join(',')}`)
  const blocking = sources.filter((k) => !allowed(rights.sources[k]!.verdict))
  if (blocking.length > 0) {
    report.push({ slug, status: 'private_kept', reason: blocking.map((k) => `${k}=${rights.sources[k]!.verdict}`).join('; ') })
    continue
  }

  const { data: olds, error } = await client
    .from('shared_word_sets')
    .select('id, slug, title, description, cover_emoji, version, is_published, curation_query')
    .eq('slug', slug)
  if (error) throw new Error(`옛 세트 조회 실패(${slug}): ${error.message}`)
  const all = (olds ?? []) as unknown as OldRow[]
  const nextVersion = Math.max(0, ...all.map((r) => r.version)) + 1
  const marked = all.filter(
    (r) => !r.is_published && OLD_MARKERS.some((m) => r.curation_query?.[m.key] === m.value) && !(r.curation_query && 'superseded_by' in r.curation_query),
  )
  if (marked.length !== 1 || all.some((r) => r.is_published)) {
    report.push({ slug, status: 'blocked', reason: `표식 옛 판 ${marked.length}건 · 공개 중 ${all.filter((r) => r.is_published).length}건 — 기대: 1 · 0` })
    continue
  }
  const old = marked[0]!
  const guard = OLD_MARKERS.find((m) => old.curation_query?.[m.key] === m.value)!
  const cq = old.curation_query ?? {}
  const blueprintId = String(cq.blueprint ?? '')
  const blueprint = getBlueprint(blueprintId)
  const stored = cq.recipe as Pick<Recipe, 'population' | 'select' | 'organize' | 'present'> | undefined
  if (!blueprint || !stored) {
    report.push({ old_id: old.id, slug, status: 'blocked', reason: `청사진(${blueprintId}) 또는 저장 레시피 없음` })
    continue
  }
  const pop = stored.population as { ids?: string[]; chapter_from?: number; chapter_to?: number; tags?: string[] }
  const params: BlueprintParams = {
    slug: old.slug,
    title: old.title,
    description: old.description ?? undefined,
    cover_emoji: old.cover_emoji ?? undefined,
    book_id: pop.ids?.[0],
    chapter_from: pop.chapter_from,
    chapter_to: pop.chapter_to,
    tags: pop.tags,
  }
  const recipe: Recipe = {
    ...blueprint.build(params),
    population: stored.population,
    select: stored.select,
    organize: stored.organize,
    present: stored.present,
  }
  if (own) {
    if (recipe.population.kind !== 'topics') {
      report.push({ old_id: old.id, slug, status: 'blocked', reason: `--own-topics: 모집단이 topics 가 아니다(${recipe.population.kind})` })
      continue
    }
    recipe.population = { ...recipe.population, category_source: OWN_TOPIC_SOURCE }
    // 자체 분류는 L2 챕터가 없어 V-Level 4단계로 나눈다 — 단계당 150 상한이 주제 크기를 깎지 않게 푼다.
    recipe.organize = { ...recipe.organize, group_cap: null }
  }
  // 뜻풀이 출처 미확인 낱말은 표현 데이터를 공개할 수 없다 — 재구성마다 새 미확인 낱말이 들어오는 것을 막으려고
  // 미확인 낱말을 must_exclude 로 빼고 같은 청사진으로 다시 고른다(최대 8회). 목록을 임의로 늘리지 않는다 — 다음 적격 후보가 자리를 채운다.
  const sourceByWord = new Map<string, string | null>()
  const lookupSources = async (words: string[]) => {
    const need = words.filter((w) => !sourceByWord.has(w))
    for (let i = 0; i < need.length; i += 500) {
      const { data: dict, error: dErr } = await client.from('shared_dictionary').select('word, source, field_provenance').in('word', need.slice(i, i + 500))
      if (dErr) throw new Error(`사전 출처 조회 실패: ${dErr.message}`)
      for (const d of (dict ?? []) as { word: string; source: string | null; field_provenance: Record<string, unknown> | null }[])
        sourceByWord.set(d.word, effectiveMeaningSource(d))
    }
  }
  let result = await dryRunRecipe(client, blueprintId, recipe, { existingWords, maxPopulation: 8000, now })
  const excludedUnverified: string[] = []
  for (let round = 0; round < 8 && !acceptUnverifiedMeanings; round++) {
    const words = result.set.entries.map((e) => e.candidate.word)
    await lookupSources(words)
    const bad = words.filter((w) => !meaningProvenance([w], sourceByWord).passed)
    if (!bad.length) break
    excludedUnverified.push(...bad)
    recipe.select = { ...recipe.select, must_exclude: [...new Set([...(recipe.select.must_exclude ?? []), ...bad])] }
    result = await dryRunRecipe(client, blueprintId, recipe, { existingWords, maxPopulation: 8000, now })
  }

  const { data: oldWords, error: wErr } = await client.from('shared_words').select('word, sort_order').eq('set_id', old.id).order('sort_order')
  if (wErr) throw new Error(`옛 단어 조회 실패: ${wErr.message}`)
  const before = ((oldWords ?? []) as { word: string }[]).map((w) => w.word)
  const after = result.set.entries.map((e) => e.candidate.word)
  const b = new Set(before)
  const a = new Set(after)
  const diff = {
    before_count: before.length,
    after_count: after.length,
    kept: after.filter((w) => b.has(w)).length,
    added: after.filter((w) => !b.has(w)),
    removed: before.filter((w) => !a.has(w)),
  }
  const card = result.scorecard
  // 표현 데이터(뜻·예문·관계어)는 사전 행에서 복사된다 — 목록 권리와 별도로 낱말마다 사전 행 source 를 확인한다.
  await lookupSources(after)
  const meaning = meaningProvenance(after, sourceByWord)
  const blocked =
    after.length === 0
      ? '빈 세트'
      : !card.passed || card.total < PASS_THRESHOLD
        ? `채점 미달 total=${card.total.toFixed(3)} blockers=${card.blockers.join('; ')}`
        : !meaning.passed && !acceptUnverifiedMeanings
          ? `뜻풀이 출처 미확인 ${meaning.total - meaning.verified}/${meaning.total} ${JSON.stringify(meaning.unverified_by_source)}`
          : null
  report.push({
    old_id: old.id,
    slug,
    blueprint: blueprintId,
    sources: own ? [OWN_TOPIC_ATTRIBUTION_KEY] : sources,
    category_source: own ? OWN_TOPIC_SOURCE : undefined,
    next_version: nextVersion,
    status: blocked ? 'blocked' : 'ready',
    reason: blocked,
    meaning_provenance: meaning,
    excluded_unverified: excludedUnverified.length,
    scorecard: { total: card.total, passed: card.passed, blockers: card.blockers, warnings: card.warnings },
    diff,
  })
  if (blocked) continue

  const row = composedSetRow(result.set, card, { nextVersion, publishedAt: now })
  const words = toSharedWords(result.set, old.id).map(({ set_id: _ignored, ...w }) => w)
  entries.push({ oldId: old.id, slug, nextVersion, row, words })
  optsBySlug.set(slug, { oldGuard: guard, marker: MARKER, sourceAttributions: own ? [OWN_TOPIC_ATTRIBUTION] : sources.map(attributionFor) })
  console.info(`  ${slug}: ${before.length} → ${after.length} (유지 ${diff.kept} · 추가 ${diff.added.length} · 제거 ${diff.removed.length})`)
}

fs.writeFileSync(outJson, JSON.stringify({ generated_at: now, marker: MARKER, rights: rightsPath, sets: report }, null, 2) + '\n')
const header = `-- ${outSql}
-- 공용 단어장 권리 기록 재공개. scripts/vcb/rights-republish.mts 가 ${now} 에 생성(손으로 고치지 말 것).
-- NOT APPLIED — 전문·SHA-256 을 사용자가 승인한 뒤 한 번의 execute_sql 호출로 적용(H 블록과 같은 세션).
-- 세트 ${entries.length}건 · 권리 기록: ${rightsPath} · 드라이런 보고: ${outJson}
-- 영향: 세트마다 새 버전 INSERT 1 + shared_words INSERT n + 옛 판 curation_query 표식 · 구독 set_id 이전(행 삭제 0).
--       learning_records · vocabularies(개인 단어장)는 건드리지 않는다. 옛 판·옛 단어는 남는다.
-- 롤백: 같은 문서의 롤백 SQL(republish_marker='${MARKER}' 기준 구독 원위치 · 새 버전 비공개).`
fs.writeFileSync(outSql, themedRepublishSql(entries, helpers, header, (e) => optsBySlug.get(e.slug) ?? {}))
console.info(`\n드라이런 보고 → ${outJson}\nSQL(미적용) → ${outSql}\nDB 에는 아무것도 쓰지 않았다.`)
