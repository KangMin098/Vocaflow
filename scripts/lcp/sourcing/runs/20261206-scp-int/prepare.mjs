// scripts/lcp/sourcing/runs/20261206-scp-int/prepare.mjs
// Crom metadata only. No Wikidot page reads, body fields, DB client, or catalog imports.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

export const REVIEWED_ON = '2026-12-06'
export const POLICY_URL = 'https://www.wikidot.com/legal:terms-of-service'
export const LICENSE_URL = 'https://creativecommons.org/licenses/by-sa/3.0/'
const HOSTS = new Set(['scp-int.wikidot.com', 'scp-wiki.wikidot.com'])
const ORIGIN_BRANCH = {
  'scp-ru.wikidot.com': 'ru', 'scpfoundation.net': 'ru',
  'scpko.wikidot.com': 'ko', 'ko.scp-wiki.net': 'ko',
  'scp-wiki-cn.wikidot.com': 'cn', 'fondationscp.wikidot.com': 'fr',
  'scp-pl.wikidot.com': 'pl', 'scp-wiki.net.pl': 'pl',
  'lafundacionscp.wikidot.com': 'es', 'scp-th.wikidot.com': 'th',
  'scp-jp.wikidot.com': 'jp', 'scp-wiki-de.wikidot.com': 'de',
  'fondazionescp.wikidot.com': 'it', 'scp-ukrainian.wikidot.com': 'ua',
  'scp-pt-br.wikidot.com': 'pt', 'scp-cs.wikidot.com': 'cs',
  'scp-zh-tr.wikidot.com': 'zh-tr', 'scp-vn.wikidot.com': 'vn', 'scp-id.wikidot.com': 'id',
}
const CONTENT_TAGS = new Set(['scp', 'tale'])
const NOT_WORK = new Set(['hub', 'guide', 'admin', 'contest', 'author', 'artwork', 'deleted'])
const UNSUITABLE = new Set(['_adult', 'adult', 'nsfw', 'sexual', 'reproductive', 'body-horror', 'gore', 'torture', 'cannibalism', 'suicide', 'self-harm'])

export function canonicalUrl(raw) {
  try {
    const u = new URL(raw)
    if (!['http:', 'https:'].includes(u.protocol)) return null
    return `https://${u.hostname.toLowerCase()}${u.pathname.replace(/\/$/, '') || '/'}`
  } catch { return null }
}
function credits(node, types, { requireCurrent = false } = {}) {
  return [...new Set((node?.attributions ?? [])
    .filter((a) => types.includes(a.type) && (!requireCurrent || a.isCurrent === true))
    .map((a) => a.user?.name?.trim())
    .filter((name) => name && name !== '(user deleted)'))]
}

/** A discovery record is not an item-license confirmation or an ingest candidate. */
export function reviewNode(node) {
  const url = canonicalUrl(node.url)
  const info = node.wikidotInfo
  const tags = info?.tags ?? []
  const originalUrl = canonicalUrl(node.translationOf?.url)
  const branch = originalUrl ? (ORIGIN_BRANCH[new URL(originalUrl).hostname] ?? null) : null
  const originalAuthors = [...new Set([...credits(node, ['AUTHOR', 'REWRITE']), ...credits(node.translationOf, ['AUTHOR', 'REWRITE'])])]
  const translators = credits(node, ['TRANSLATOR'], { requireCurrent: true })
  const english = !!url && HOSTS.has(new URL(url).hostname)
  const reasons = []
  if (!english) reasons.push('english_archive_host_unverified')
  if (!originalUrl || !branch) reasons.push('original_translation_relation_unverified')
  if (!originalAuthors.length) reasons.push('original_author_unverified_submitter_is_not_author')
  if (!translators.length) reasons.push('translator_unverified_submitter_is_not_translator')
  if (!tags.some((t) => CONTENT_TAGS.has(t)) || tags.some((t) => NOT_WORK.has(t)) || (url && new URL(url).pathname.includes(':'))) reasons.push('not_supported_story_or_scp')
  if (tags.some((t) => UNSUITABLE.has(t))) reasons.push('teen_exclusion_tags')
  const metadataComplete = reasons.length === 0
  // Site-default CC BY-SA is evidence to investigate, never an item-level license override.
  reasons.push('item_license_unverified', 'body_path_unsupported', 'wikidot_automated_read_terms_restriction')
  const aliases = [...new Set([url, ...(node.translations ?? []).map((x) => canonicalUrl(x.url))].filter(Boolean))]
  return {
    source: 'scp_int', source_id: url ? new URL(url).pathname.slice(1) : null,
    source_url: url, title: info?.title ?? null,
    alternate_titles: (node.alternateTitles ?? []).map((x) => x.title),
    rating: info?.rating ?? null, subjects: tags,
    original_url: originalUrl, origin_branch: branch,
    work_group_key: originalUrl ?? url,
    linked_edition_urls: aliases,
    original_authors: originalAuthors, translators,
    attribution_metadata: node.attributions ?? [],
    original_attribution_metadata: node.translationOf?.attributions ?? [],
    english_translation_status: english && originalUrl && branch ? 'archive_and_crom_relation' : 'unverified',
    english_text_examined: false,
    translation_metadata_complete: metadataComplete,
    attribution_text: originalAuthors.length && translators.length && originalUrl && url
      ? `"${info?.title ?? node.url}" by ${originalAuthors.join(', ')}, translated by ${translators.join(', ')}. Original: ${originalUrl}; English edition: ${url}. Site default: CC BY-SA 3.0 (${LICENSE_URL}); item license not verified.`
      : null,
    license: 'CC BY-SA 3.0', license_evidence_scope: 'site_default_only',
    license_evidence_url: 'https://scp-int.wikidot.com/',
    item_license_verified: false, body_source: null,
    candidate_list_status: 'excluded_unverified',
    receivable_eligible: false, exclusion_reasons: reasons,
  }
}

export function groupDiscoveries(records, existingCatalog) {
  const baseline = existingCatalog.filter((r) => r.source === 'scp_wiki')
  const groups = new Map()
  for (const r of records) {
    const key = r.work_group_key
    if (!key) continue
    const g = groups.get(key) ?? { key, editions: [], known_urls: new Set(), existing_catalog_matches: [] }
    g.editions.push(r.source_url)
    for (const url of r.linked_edition_urls) g.known_urls.add(url)
    groups.set(key, g)
  }
  return [...groups.values()].map((g) => ({
    key: g.key, editions: [...new Set(g.editions)],
    existing_catalog_matches: baseline.filter((r) => g.known_urls.has(canonicalUrl(r.source_url)) || g.known_urls.has(`https://scp-wiki.wikidot.com/${r.source_id}`)).map((r) => ({source:r.source,source_id:r.source_id,title:r.title})),
  })).sort((a, b) => a.key.localeCompare(b.key))
}

export function run() {
  const dir = dirname(fileURLToPath(import.meta.url))
  const metadataFiles = ['metadata-sample.json', 'metadata-enSample.json']
  const nodes = metadataFiles.flatMap((name) => JSON.parse(readFileSync(join(dir, name), 'utf8')).data.pages.edges.map((e) => e.node))
  const records = [...new Map(nodes.map((node) => [canonicalUrl(node.url), reviewNode(node)])).values()]
  const baselinePath = resolve(dir, '../catalog/scp_wiki.jsonl')
  const baselineRaw = readFileSync(baselinePath, 'utf8')
  const baseline = baselineRaw.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line))
  const groups = groupDiscoveries(records, baseline)
  const groupedDuplicates = groups.filter((g) => g.editions.length > 1)
  const summary = {
    source:'scp_int', reviewed_on:REVIEWED_ON,
    status:'excluded_from_ingest_candidates', sampled:records.length,
    translation_metadata_complete:records.filter((r)=>r.translation_metadata_complete).length,
    item_license_verified:0, candidate_rows:0, receivable_eligible:0,
    body_fields_requested:0, body_pages_fetched:0, body_downloads:0, db_writes:0,
    origin_ko:records.filter((r)=>r.origin_branch==='ko').length,
    cross_host_duplicate_groups:groupedDuplicates.length,
    existing_catalog_file_matches:groups.filter((g)=>g.existing_catalog_matches.length).length,
    baseline:{path:'scripts/lcp/sourcing/runs/catalog/scp_wiki.jsonl',rows:baseline.length,sha256:createHash('sha256').update(baselineRaw).digest('hex'),scope:'local_jsonl_only_not_live_db'},
    network_scope:'Crom schema + two metadata samples; no bulk harvest because item licensing/body access remain unresolved',
    dedupe_scope:'Crom translationOf and explicit translation links; never titles alone',
    source_license_evidence:{url:'https://scp-int.wikidot.com/',scope:'site-default CC BY-SA 3.0, not item exceptions'},
    english_and_attribution_policy:{url:'https://scp-wiki.wikidot.com/scp-international',finding_ko:'다른 지부의 영어 번역 목록이며 원저자·번역자 귀속을 요구함. 지부는 국가가 아닌 언어 구분임.'},
    access_policy:{url:POLICY_URL,section:'Other prohibited usage 6',finding_ko:'공식 제공되지 않은 자동 Content reading 금지, RSS 예외. 이를 페이지 순회나 우회로 해결하지 않음.'},
    api_evidence:{url:'https://crom.avn.sh/docs/a-primer-on-graphql',finding_ko:'공식 메타데이터 API의 attribution·translation relation만 사용. source·textContent 필드는 요청하지 않음. 운영 앱 이용은 API 운영자와 별도 확인 필요.'},
    unsupported_body_source_evidence:'apps/web/src/lib/library/sourcing/article-commit.ts ARTICLE_BODY_SOURCES lacks scp_int; scp_wiki handler targets English host and does not add Wikidot access permission',
    future_requirements:['항목별 권리 예외를 확인할 허용 경로·허락','원작 저자와 번역자 역할이 명시된 귀속','영어 번역 상태와 원작 연결 검증','허용된 본문 전달 경로 및 별도 수집기 계약'],
  }
  writeFileSync(join(dir,'discovery-review.json'),JSON.stringify({summary,items:records,work_groups:groups},null,2)+'\n')
  writeFileSync(join(dir,'candidates.jsonl'),'')
  console.log(JSON.stringify(summary,null,2))
  return {summary,records,groups}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))run()
