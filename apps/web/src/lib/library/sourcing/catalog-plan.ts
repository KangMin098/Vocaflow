// apps/web/src/lib/library/sourcing/catalog-plan.ts
// plan S1 기본 경로 — 실시간 수집 대신 library_seed_catalog 행(이미 받아 둔 목록)을 거르고 점수 매긴다.
// 순수 함수: 외부 호출·DB 접근 없음(행은 호출자가 SELECT 로 넘긴다). 설계: docs/proposals/lcp-sourcing-request.next2.md §B
// 키 계약: ../catalog/contract.ts — value/rights/work 는 드레인 중이라 비어 있을 수 있다:
//   rights 없음 → 권리 미판정 → hold(선정 시 확인) · popularity 없음 → 인기 성분 0 · work 없음 → 묶이지 않은 대표 판본으로 본다.

import { MIN_TEXT_BOOK_WORDS } from '../book-length-gate'
import type { CatalogCurationMeta } from '../catalog/contract'
import type { AnySeedSource, SeedRow } from '../seed-fetchers/types'
import { scpAudienceAllowed, scpExcludedReason } from './article-commit'
import { ARTICLE_CONTENT_TYPES, COMIC_CONTENT_TYPE, GENRE_KEYWORDS, HORROR_WIKI_SOURCES, PICTURE_BOOK_SOURCES, SHORT_STORY_ARTICLE_SOURCES } from './genre-map'
import { SOURCE_LICENSE, seTranslators, type PlanResult, type SourceReport, type WorkCandidate } from './plan'
import type { SourcingGenre, SourcingRequest } from './request'
import { classifyLicense, type RightsVerdict } from './rights'
import { ADULT_ONLY, combinedScore, fitScore } from './score'
import { EDITION_PRIORITY, normalizeWorkTitle, workKey } from './work-key'

/** plan 이 SELECT 하는 열 */
export const CATALOG_SELECT =
  'source, source_id, title, author, author_birth_year, author_death_year, language, genre, subjects, popularity_rank, cover_url, source_url, published_year, word_count, description, reading_time_minutes, est_v_level, imported_to_books, imported_book_id, curation_meta'

export interface CatalogRow {
  source: AnySeedSource
  source_id: string
  title: string
  author: string | null
  author_birth_year: number | null
  author_death_year: number | null
  language: string | null
  genre: string | null
  subjects: string[] | null
  popularity_rank: number | null
  cover_url: string | null
  source_url: string | null
  published_year: number | null
  word_count: number | null
  description?: string | null
  reading_time_minutes?: number | null
  est_v_level?: number | null
  imported_to_books?: boolean | null
  imported_book_id?: string | null
  curation_meta: CatalogCurationMeta | null
}

/** curation_meta.genre_norm(기존 한국어 장르 라벨)용 낱말 */
export const GENRE_KEYWORDS_KO: Record<SourcingGenre, RegExp> = {
  fiction: /소설|이야기/,
  fantasy: /판타지|환상|마법|동화적/,
  adventure: /모험/,
  mystery: /추리|미스터리|탐정/,
  sci_fi: /공상과학|과학 ?소설|SF/i,
  horror: /공포|호러|괴기|고딕/,
  romance: /로맨스|연애/,
  humor: /유머|풍자|희극|코미디/,
  fairy_tale: /동화|민담|옛이야기/,
  myth_folklore: /신화|전설|민담/,
  school_family: /학교|가족|성장/,
  animal: /동물/,
  historical: /역사 ?소설|역사 로맨스/,
  biography: /전기|회고|자서전/,
  science: /과학(?! ?소설)/,
  history: /역사(?! ?소설| 로맨스)/,
  philosophy: /철학/,
  current_affairs: /시사|뉴스|사회/,
  self_help: /자기계발|습관|생활 습관/,
}

/** fitScore 가 읽는 영어 표지 — 한국어 라벨로만 걸린 장르를 점수에 반영 */
const GENRE_TAG: Record<SourcingGenre, string> = {
  fiction: 'fiction',
  fantasy: 'fantasy',
  adventure: 'adventure',
  mystery: 'mystery',
  sci_fi: 'science fiction',
  horror: 'horror',
  romance: 'romance',
  humor: 'humor',
  fairy_tale: 'fairy tale',
  myth_folklore: 'mythology',
  school_family: 'school',
  animal: 'animal',
  historical: 'historical fiction',
  biography: 'biography',
  science: 'science',
  history: 'history',
  philosophy: 'philosophy',
  current_affairs: 'news',
  self_help: 'self-help',
}

/** 대상별 age_band 상한(「13+」의 13 이 이보다 크면 대상 밖) */
const AGE_MAX: Record<SourcingRequest['audience'], number> = { child: 10, teen: 15, adult: 99, any: 99 }
/** audience_fit 이 이보다 낮으면 대상 밖 */
export const AUDIENCE_FIT_MIN = 0.4

export interface CatalogCandidate extends WorkCandidate {
  /** S5 선정이 읽는 가치 정보(enrich 드레인) — 없으면 null/[] */
  appeal: string | null
  cautions: string[]
  known_for: Array<{ text: string; url: string }>
  catalog: {
    age_band: string | null
    genre_norm: string | null
    popularity_signal: string | null
    audience_fit: { child: number; teen: number; adult: number } | null
    rights_decided: boolean
    grouped: boolean
  }
}

export interface CatalogPlanResult extends PlanResult {
  mode: 'catalog'
  ranked: CatalogCandidate[]
  held: CatalogCandidate[]
  catalog: {
    scanned: number
    matched: number
    shallow: boolean
    /** 목록이 얕을 때 권장 명령 */
    advice: string | null
    excluded: Record<string, number>
  }
}

function genreMatch(row: CatalogRow, genres: SourcingGenre[]): SourcingGenre[] {
  const en = [row.genre ?? '', ...(row.subjects ?? [])].join(' | ')
  const gn = typeof row.curation_meta?.['genre_norm'] === 'string' ? (row.curation_meta['genre_norm'] as string) : ''
  return genres.filter((g) => GENRE_KEYWORDS[g].test(en) || (gn !== '' && GENRE_KEYWORDS_KO[g].test(gn)))
}

function ageBandMin(v: unknown): number | null {
  if (typeof v !== 'string') return null
  const m = v.match(/(\d{1,2})/)
  return m ? Number(m[1]) : null
}

/** 대상 판정 — audience_fit 우선, 없으면 age_band, 둘 다 없으면 통과(미판정) */
export function audienceOk(row: CatalogRow, audience: SourcingRequest['audience']): boolean {
  if (audience === 'any') return true
  const af = row.curation_meta?.value?.audience_fit
  if (af && typeof af[audience] === 'number') return af[audience] >= AUDIENCE_FIT_MIN
  const min = ageBandMin(row.curation_meta?.['age_band'])
  return min == null || min <= AGE_MAX[audience]
}

function rangeOk(row: CatalogRow, req: SourcingRequest): boolean {
  if (req.publication) {
    const { minYear, maxYear, country } = req.publication
    if (minYear != null || maxYear != null) {
      if (row.published_year == null || (minYear != null && row.published_year < minYear) || (maxYear != null && row.published_year > maxYear)) return false
    }
    if (country && (row.curation_meta?.['publication_country'] ?? row.curation_meta?.['origin_country']) !== country) return false
  }
  const { minWords, maxWords } = req.length
  if (row.word_count != null && ((minWords != null && row.word_count < minWords) || (maxWords != null && row.word_count > maxWords))) return false
  const v = row.est_v_level ?? null
  const { vLevelMin, vLevelMax } = req.level
  if (v != null && ((vLevelMin != null && v < vLevelMin) || (vLevelMax != null && v > vLevelMax))) return false
  return true
}

const UNDECIDED_AXES = {
  kr_status: 'unknown',
  us_status: 'unknown',
  basis: 'none',
  territory: null,
  needs_legal_check: false,
  share_alike: false,
  takedown_on_request: false,
} as const

function toRights(row: CatalogRow, license: string): { rights: RightsVerdict; decided: boolean } {
  const r = row.curation_meta?.rights
  const base = { attribution: null, licenseClass: classifyLicense(license || null) }
  if (!r || (r.verdict !== 'pass' && r.verdict !== 'hold' && r.verdict !== 'reject')) {
    return {
      rights: {
        ...base,
        ...UNDECIDED_AXES,
        us: 'unknown',
        kr: 'unknown',
        commercial: null,
        derivatives: null,
        verdict: 'hold',
        reasons: ['권리 미판정(catalog rights 미실행) — 선정 시 확인'],
      },
      decided: false,
    }
  }
  return {
    rights: {
      ...base,
      us: r.us,
      kr: r.kr,
      commercial: r.commercial,
      derivatives: r.derivatives,
      verdict: r.verdict,
      reasons: r.reasons ?? [],
      // ⑧ 2축 — 재판정 전 행은 옛 값에서 유도(미국 보호 → 통과였던 적 없음 = global)
      kr_status: r.kr_status ?? UNDECIDED_AXES.kr_status,
      us_status: r.us_status ?? UNDECIDED_AXES.us_status,
      basis: r.basis ?? 'none',
      territory: r.territory ?? (r.verdict === 'reject' ? null : 'global'),
      needs_legal_check: r.needs_legal_check === true,
      share_alike: r.share_alike === true,
      takedown_on_request: r.takedown_on_request === true,
    },
    decided: true,
  }
}

export function toSeedRow(row: CatalogRow): SeedRow {
  return {
    source: row.source,
    source_id: row.source_id,
    title: row.title,
    author: row.author,
    author_birth_year: row.author_birth_year,
    author_death_year: row.author_death_year,
    language: row.language ?? 'en',
    genre: row.genre,
    subjects: row.subjects ?? [],
    popularity_rank: row.popularity_rank,
    cover_url: row.cover_url,
    source_url: row.source_url,
    published_year: row.published_year,
    word_count: row.word_count,
    ...(row.description !== undefined ? { description: row.description } : {}),
    ...(row.reading_time_minutes !== undefined ? { reading_time_minutes: row.reading_time_minutes } : {}),
    ...(row.est_v_level !== undefined ? { est_v_level: row.est_v_level } : {}),
  }
}

export interface CatalogPlanDeps {
  /** 작품 키 → 보유 표기(library_books 등) */
  owned: Map<string, string>
  now: Date
}

/**
 * 카탈로그 행 → 후보. 거르기: 소스·형태 → 언어 → 장르 → 대상 → 수준/길이 → 제외 목록 → 권리(reject 제외) →
 * 대표 판본(work.primary=false 제외) → 보유(work.owned_book_id · imported_to_books · 작품 키).
 */
export function planFromCatalog(req: SourcingRequest, rows: CatalogRow[], deps: CatalogPlanDeps): CatalogPlanResult {
  const excluded: Record<string, number> = {}
  const skip = (k: string) => (excluded[k] = (excluded[k] ?? 0) + 1)
  const rejectedReasons: Record<string, number> = {}
  const rejectedTop: PlanResult['rejected']['top'] = []
  const excludedAuthors = req.exclude.authors.map((a) => a.toLowerCase())
  const excludedTitles = new Set(req.exclude.titles.map(normalizeWorkTitle))
  const alreadyOwned: PlanResult['already_owned'] = []
  const ownedKeys = new Set<string>()
  const perSource = new Map<string, number>()
  const works: CatalogCandidate[] = []
  let rejected = 0

  for (const row of rows) {
    const picture = PICTURE_BOOK_SOURCES.has(row.source)
    if (req.sources !== 'auto' && !req.sources.includes(row.source)) continue
    if (req.kind === 'picture_book' ? !picture : picture) continue
    if ((row.curation_meta?.['value'] as { not_a_work?: unknown } | undefined)?.not_a_work) continue
    const ct = row.curation_meta?.['content_type']
    const articleLike = typeof ct === 'string' && ARTICLE_CONTENT_TYPES.has(ct)
    if ((req.kind === 'comic') !== (ct === COMIC_CONTENT_TYPE)) continue
    if (req.kind === 'article' ? !articleLike : articleLike && !(req.kind === 'short_story' && SHORT_STORY_ARTICLE_SOURCES.has(row.source))) continue
    if (!picture && !articleLike && ct !== COMIC_CONTENT_TYPE && row.word_count != null && row.word_count < MIN_TEXT_BOOK_WORDS) {
      skip(`단독 도서 최소 ${MIN_TEXT_BOOK_WORDS}단어 미달`)
      continue
    }
    // ⑨ SCP(공포 소재) — teen·adult 주문에만, 청소년 부적합 태그는 다시 거른다(article-commit.ts 와 같은 규칙)
    if (HORROR_WIKI_SOURCES.has(row.source as string)) {
      if (!scpAudienceAllowed(req.audience)) {
        skip('SCP·백룸 — teen·adult 주문만')
        continue
      }
      if (scpExcludedReason(row.subjects)) {
        skip('SCP 제외 태그(gore·adult·sexual)')
        continue
      }
    }
    if (row.language && !/^(en|eng|english)$/i.test(row.language.trim())) {
      skip('영어 아님')
      continue
    }
    const hits = genreMatch(row, req.genres)
    if (req.genres.length > 0 && hits.length === 0) continue
    const text = [row.genre ?? '', ...(row.subjects ?? []), row.title].join(' | ')
    if ((req.audience === 'teen' || req.audience === 'child') && ADULT_ONLY.test(text)) {
      skip('성인 전용 주제 표지')
      continue
    }
    if (!audienceOk(row, req.audience)) {
      skip('대상 밖(audience_fit·age_band)')
      continue
    }
    if (!rangeOk(row, req)) {
      skip('수준·길이 밖')
      continue
    }
    if (row.author && excludedAuthors.some((a) => row.author!.toLowerCase().includes(a))) {
      skip('요청에서 제외한 저자')
      continue
    }
    if (excludedTitles.has(normalizeWorkTitle(row.title))) {
      skip('요청에서 제외한 제목')
      continue
    }
    // 책마다 라이선스가 다른 소스(gdl·bloom)는 수확이 남긴 행 표기(curation_meta.license)를 쓴다.
    const rowLicense = (row.curation_meta as { license?: unknown } | null)?.license
    const license = SOURCE_LICENSE[row.source] ?? (typeof rowLicense === 'string' ? rowLicense : '')
    const { rights, decided } = toRights(row, license)
    if (rights.verdict === 'reject') {
      rejected += 1
      for (const x of rights.reasons.length ? rights.reasons : ['권리 판정 reject']) {
        const k = x.replace(/\(.*?\)/g, '').replace(/\d{4}/g, 'YYYY').split(' — ')[0]!.trim()
        rejectedReasons[k] = (rejectedReasons[k] ?? 0) + 1
      }
      if (rejectedTop.length < 15) rejectedTop.push({ title: row.title, author: row.author, reasons: rights.reasons })
      continue
    }
    const work = row.curation_meta?.work
    if (work && work.primary === false) {
      skip('대표 판본 아님(work.primary=false)')
      continue
    }
    const key = work?.key || workKey(row.title, row.author)
    const ownedAs = !req.exclude.alreadyInLibrary
      ? undefined
      : work?.owned_book_id
        ? `library_books:${work.owned_book_id}`
        : row.imported_to_books || row.imported_book_id
          ? `seed_catalog:${row.source}:imported`
          : deps.owned.get(key) ?? deps.owned.get(workKey(row.title, row.author))
    if (ownedAs) {
      if (!ownedKeys.has(key)) alreadyOwned.push({ key, title: row.title, author: row.author, owned_as: ownedAs })
      ownedKeys.add(key)
      continue
    }

    const value = row.curation_meta?.value
    const pop = typeof value?.popularity?.pct === 'number' ? value.popularity.pct : null
    const subjects = [...new Set([...(row.subjects ?? []), ...hits.map((g) => GENRE_TAG[g])])]
    const f = fitScore({ title: row.title, subjects, genre: row.genre, wordCount: row.word_count, estVLevel: row.est_v_level ?? null }, req)
    const af = value?.audience_fit
    let fit = f.fit
    const notes = [...f.notes]
    if (af && req.audience !== 'any' && typeof af[req.audience] === 'number') {
      fit = Math.round((0.8 * fit + 0.2 * af[req.audience]) * 1000) / 1000
      notes.push(`audience_fit.${req.audience}=${af[req.audience]}`)
    }
    if (pop == null) notes.push('인기 신호 없음(value.popularity 미채움) — 인기 성분 0')
    if (!decided) notes.push('권리 미판정 — hold')
    if (row.curation_meta && 'body_source' in row.curation_meta && row.curation_meta['body_source'] === null) notes.push('본문 경로 없음 — 적법한 본문 경로 확인 전 목록만 제시')
    const seed = toSeedRow(row)
    const rightsMeta = row.curation_meta?.rights
    const translators = rightsMeta?.translator_death_year != null
      ? [{ name: '(번역자 — catalog rights 판정)', death_year: rightsMeta.translator_death_year }]
      : seTranslators(seed)
    const edition = {
      source: row.source,
      source_id: row.source_id,
      title: row.title,
      author: row.author,
      source_url: row.source_url,
      cover_url: row.cover_url,
      popularity_raw: value?.popularity?.raw ?? row.popularity_rank,
      pop,
    }
    works.push({
      key,
      title: row.title,
      author: row.author,
      author_birth_year: row.author_birth_year,
      author_death_year: row.author_death_year ?? rightsMeta?.author_death_year ?? null,
      translators,
      subjects: subjects.slice(0, 12),
      genre: row.genre,
      text_edition: edition,
      other_editions: [],
      audio_pair: null,
      pop,
      fit,
      score: combinedScore(pop, fit, req.rank),
      fit_notes: notes,
      rights,
      license,
      seed_row: seed,
      appeal: typeof value?.appeal === 'string' && value.appeal.trim() ? value.appeal : null,
      cautions: Array.isArray(value?.cautions) ? value.cautions : [],
      known_for: Array.isArray(value?.known_for) ? value.known_for : [],
      catalog: {
        age_band: typeof row.curation_meta?.['age_band'] === 'string' ? (row.curation_meta['age_band'] as string) : null,
        genre_norm: typeof row.curation_meta?.['genre_norm'] === 'string' ? (row.curation_meta['genre_norm'] as string) : null,
        popularity_signal: value?.popularity?.signal ?? null,
        audience_fit: af ?? null,
        rights_decided: decided,
        grouped: !!work,
      },
    })
    perSource.set(row.source, (perSource.get(row.source) ?? 0) + 1)
  }

  // 묶이지 않은(dedupe 전) 같은 작품 키는 판본 우선순위로 하나만 남긴다
  const byKey = new Map<string, CatalogCandidate>()
  for (const w of works) {
    const prev = byKey.get(w.key)
    if (!prev) byKey.set(w.key, w)
    else {
      const better =
        (w.rights.verdict === 'pass' ? 0 : 1) - (prev.rights.verdict === 'pass' ? 0 : 1) ||
        (EDITION_PRIORITY[w.text_edition.source] ?? 9) - (EDITION_PRIORITY[prev.text_edition.source] ?? 9)
      const [keep, drop] = better < 0 ? [w, prev] : [prev, w]
      keep.other_editions.push(drop.text_edition, ...drop.other_editions)
      if (keep.pop == null && drop.pop != null) {
        keep.pop = drop.pop
        keep.score = combinedScore(keep.pop, keep.fit, req.rank)
      }
      byKey.set(w.key, keep)
    }
  }
  const unique = [...byKey.values()].sort(
    (a, b) =>
      b.score - a.score ||
      (EDITION_PRIORITY[a.text_edition.source] ?? 9) - (EDITION_PRIORITY[b.text_edition.source] ?? 9) ||
      a.key.localeCompare(b.key),
  )
  const ranked = unique.filter((w) => w.rights.verdict === 'pass')
  const held = unique.filter((w) => w.rights.verdict === 'hold')
  const matched = ranked.length + held.length
  const shallow = matched < req.count * 3
  const genreArg = req.genres.length ? req.genres.join(',') : req.kind
  const advice = shallow
    ? `목록이 얕다 — catalog harvest --source ${req.kind === 'picture_book' ? 'storyweaver' : 'gutenberg|standard_ebooks'} --scope ${genreArg} 권장`
    : null

  const sources: SourceReport[] = [...perSource.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([source, n]) => ({ source: source as AnySeedSource, status: 'ok', fetched: n, reason: 'catalog' }))

  return {
    mode: 'catalog',
    generated_at: deps.now.toISOString(),
    request: req,
    sources,
    ranked,
    held,
    already_owned: alreadyOwned,
    rejected: { total: rejected, by_reason: rejectedReasons, top: rejectedTop },
    catalog: { scanned: rows.length, matched, shallow, advice, excluded },
  }
}
