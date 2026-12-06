// apps/web/src/lib/library/catalog/browse.ts
//
// 관리자 「추천 시드 › 카탈로그」 보기의 순수 로직 — 쿼리 문자열 → 필터 정규화, DB 행 → 화면 행 정규화.
// curation_meta 의 value·rights·work 키는 형제 단계가 채우는 중이라 없거나 모양이 어긋날 수 있다.
// 여기서 전부 방어하고, 화면·API 는 정규화된 값만 쓴다. 계약: ./contract.ts

export const CATALOG_BROWSE_SOURCES = [
  'gutenberg',
  'standard_ebooks',
  'wikibooks',
  'librivox',
  'simple_wikipedia',
  'storyweaver',
  'pressbooks',
  'gdl',
  'book_dash',
  'bloom',
  'faded_page',
  'scp_wiki',
  'wikinews',
  'global_voices',
  'owid',
  'openstax',
  'open_textbook_library',
  'nasa',
  'voa_learning',
  'room_to_read',
  'hathitrust',
  'gutenberg_au',
  'roy_glashan',
  'backrooms_wiki',
  'wanderers_library',
  'pepper_carrot',
  'digital_comic_museum',
  'lets_read',
  'african_storybook',
  'frym',
  'futurity',
  'scidev',
  'info360',
  'open_newswire',
  'oecd',
  'eff',
  'zen_habits',
] as const
export type CatalogBrowseSource = (typeof CATALOG_BROWSE_SOURCES)[number]

export const AUDIENCES = ['child', 'teen', 'adult'] as const
export type Audience = (typeof AUDIENCES)[number]

export const VERDICTS = ['pass', 'hold', 'reject', 'none'] as const
/** none = 아직 권리 판정이 없는 행 */
export type VerdictFilter = (typeof VERDICTS)[number]

export const OWNED_FILTERS = ['all', 'owned', 'not_owned'] as const
export type OwnedFilter = (typeof OWNED_FILTERS)[number]

/** 권리 표지(⑧) — kr_only=한국 전용 · legal=법률 확인 필요 · share_alike=동일조건 · takedown=요청 시 내림 */
export const RIGHTS_FLAGS = ['kr_only', 'legal', 'share_alike', 'takedown'] as const
export type RightsFlag = (typeof RIGHTS_FLAGS)[number]
export const RIGHTS_FLAG_LABEL: Record<RightsFlag, string> = {
  kr_only: '한국 전용',
  legal: '법률 확인',
  share_alike: '동일조건',
  takedown: '요청 시 내림',
}
/** 형태(curation_meta.content_type) — 없으면 book 으로 본다 */
export const CONTENT_TYPES = ['book', 'short_story', 'article', 'chapter', 'comic'] as const
export type ContentType = (typeof CONTENT_TYPES)[number]
export const CONTENT_TYPE_LABEL: Record<ContentType, string> = {
  book: '책',
  short_story: '단편',
  article: '기사·글',
  chapter: '교과서 장',
  comic: '만화',
}

export const CATALOG_SORTS = ['popularity', 'title', 'recent'] as const
export type CatalogSort = (typeof CATALOG_SORTS)[number]

/** 대상 적합도 하한 — audience_fit[aud] >= 이 값이면 그 대상에 맞는다고 본다 */
export const AUDIENCE_FIT_MIN = 0.6
export const CATALOG_PAGE_SIZE = 30
/** 쪽 크기 선택지 — 촘촘한 표라 한 화면에 많이 본다 */
export const CATALOG_PAGE_SIZES = [30, 100, 200] as const
const MAX_OFFSET = 100_000

export interface CatalogBrowseFilter {
  source: CatalogBrowseSource | null
  /** genre_norm 부분 일치 (영숫자·공백·하이픈만) */
  genre: string | null
  audience: Audience | null
  verdict: VerdictFilter | null
  /** 인기 백분위 하한 0–1 */
  popMin: number | null
  owned: OwnedFilter
  /** 권리 표지 하나로 거르기 */
  flag?: RightsFlag | null
  contentType?: ContentType | null
  search: string | null
  sort: CatalogSort
  offset: number
  /** 쪽 크기(CATALOG_PAGE_SIZES 중 하나) — 없으면 CATALOG_PAGE_SIZE */
  limit?: number
}

function pick<T extends string>(list: readonly T[], raw: string | null | undefined): T | null {
  return raw != null && (list as readonly string[]).includes(raw) ? (raw as T) : null
}

/** URLSearchParams(또는 get 을 가진 것) → 안전한 필터. 알 수 없는 값은 버린다. */
export function parseCatalogFilter(params: Pick<URLSearchParams, 'get'>): CatalogBrowseFilter {
  const genreRaw = params.get('genre')?.trim().toLowerCase() ?? ''
  const genre = /^[a-z0-9 _-]{1,40}$/.test(genreRaw) ? genreRaw : null
  const searchRaw = (params.get('q') ?? '').replace(/[,()%*\\]/g, ' ').trim().slice(0, 80)
  const popRaw = Number(params.get('pop'))
  const popMin =
    params.get('pop') != null && Number.isFinite(popRaw) && popRaw > 0 && popRaw <= 1 ? popRaw : null
  const offRaw = Number(params.get('offset'))
  const offset = Number.isInteger(offRaw) && offRaw > 0 ? Math.min(offRaw, MAX_OFFSET) : 0
  return {
    source: pick(CATALOG_BROWSE_SOURCES, params.get('source')),
    genre,
    audience: pick(AUDIENCES, params.get('audience')),
    verdict: pick(VERDICTS, params.get('verdict')),
    popMin,
    owned: pick(OWNED_FILTERS, params.get('owned')) ?? 'all',
    flag: pick(RIGHTS_FLAGS, params.get('flag')),
    contentType: pick(CONTENT_TYPES, params.get('ct')),
    search: searchRaw || null,
    sort: pick(CATALOG_SORTS, params.get('sort')) ?? 'popularity',
    offset,
    limit: (CATALOG_PAGE_SIZES as readonly number[]).includes(Number(params.get('limit')))
      ? Number(params.get('limit'))
      : CATALOG_PAGE_SIZE,
  }
}

/** 필터 → 쿼리 문자열 (기본값은 생략) */
export function catalogFilterQuery(f: CatalogBrowseFilter): string {
  const p = new URLSearchParams()
  if (f.source) p.set('source', f.source)
  if (f.genre) p.set('genre', f.genre)
  if (f.audience) p.set('audience', f.audience)
  if (f.verdict) p.set('verdict', f.verdict)
  if (f.popMin != null) p.set('pop', String(f.popMin))
  if (f.owned !== 'all') p.set('owned', f.owned)
  if (f.flag) p.set('flag', f.flag)
  if (f.contentType) p.set('ct', f.contentType)
  if (f.search) p.set('q', f.search)
  if (f.sort !== 'popularity') p.set('sort', f.sort)
  if (f.offset > 0) p.set('offset', String(f.offset))
  if (f.limit != null && f.limit !== CATALOG_PAGE_SIZE) p.set('limit', String(f.limit))
  return p.toString()
}

export interface CatalogBrowseRow {
  id: string
  source: string
  sourceId: string
  title: string
  author: string | null
  sourceUrl: string | null
  genre: string | null
  ageBand: string | null
  /** 0–1 또는 null */
  popularityPct: number | null
  popularitySignal: string | null
  appeal: string | null
  audienceFit: Record<Audience, number> | null
  knownFor: Array<{ text: string; url: string }>
  cautions: string[]
  verdict: 'pass' | 'hold' | 'reject' | null
  rightsReasons: string[]
  rightsEvidence: string[]
  owned: boolean
  ownedBookId: string | null
  primary: boolean | null
  alternates: number
  /** ⑧ 권리 표지 */
  flags: RightsFlag[]
  contentType: ContentType
  attribution: string | null
  /** ⑫ 수확기가 본문 경로를 찾았는데 없다고 기록한 행(curation_meta.body_source === null) — 주문 후보지만 받을 본문이 없다 */
  noBodySource: boolean
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const num01 = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null
const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(str).filter((s): s is string => s !== null) : []
/** http(s) 만 링크로 쓴다 — javascript: 등은 버린다 */
const safeUrl = (v: unknown): string | null => {
  const s = str(v)
  return s && /^https?:\/\//i.test(s) ? s : null
}

/** library_seed_catalog_view 행 → 화면 행. 빠진 키·모양 어긋남은 null/빈 배열로. */
export function normalizeCatalogRow(raw: unknown): CatalogBrowseRow | null {
  if (!isObj(raw)) return null
  const id = str(raw.id)
  const title = str(raw.title)
  if (!id || !title) return null
  const meta = isObj(raw.curation_meta) ? raw.curation_meta : {}
  const value = isObj(meta.value) ? meta.value : {}
  const rights = isObj(meta.rights) ? meta.rights : {}
  const work = isObj(meta.work) ? meta.work : {}
  const pop = isObj(value.popularity) ? value.popularity : {}

  let audienceFit: Record<Audience, number> | null = null
  if (isObj(value.audience_fit)) {
    const fit = value.audience_fit
    const vals = AUDIENCES.map((a) => num01(fit[a]))
    if (vals.every((v) => v !== null)) {
      audienceFit = { child: vals[0]!, teen: vals[1]!, adult: vals[2]! }
    }
  }
  const knownFor = Array.isArray(value.known_for)
    ? value.known_for.flatMap((k) => {
        if (!isObj(k)) return []
        const text = str(k.text)
        const url = safeUrl(k.url)
        return text && url ? [{ text, url }] : []
      })
    : []
  const verdictRaw = str(rights.verdict)
  const verdict =
    verdictRaw === 'pass' || verdictRaw === 'hold' || verdictRaw === 'reject' ? verdictRaw : null
  const ownedBookId = str(work.owned_book_id) ?? str(raw.imported_book_id)

  return {
    id,
    source: str(raw.source) ?? 'unknown',
    sourceId: str(raw.source_id) ?? String(raw.source_id ?? ''),
    title,
    author: str(raw.author),
    sourceUrl: safeUrl(raw.source_url),
    genre: str(meta.genre_norm) ?? str(raw.genre),
    ageBand: str(meta.age_band),
    popularityPct: num01(pop.pct),
    popularitySignal: str(pop.signal),
    appeal: str(value.appeal),
    audienceFit,
    knownFor,
    cautions: strList(value.cautions),
    verdict,
    rightsReasons: strList(rights.reasons),
    rightsEvidence: (Array.isArray(rights.evidence_urls) ? rights.evidence_urls : [])
      .map(safeUrl)
      .filter((s): s is string => s !== null),
    owned: ownedBookId !== null || raw.imported_to_books === true,
    ownedBookId,
    primary: typeof work.primary === 'boolean' ? work.primary : null,
    alternates: Array.isArray(work.alternates) ? work.alternates.length : 0,
    flags: RIGHTS_FLAGS.filter((fl) =>
      fl === 'kr_only'
        ? rights.territory === 'kr_only'
        : fl === 'legal'
          ? rights.needs_legal_check === true
          : fl === 'share_alike'
            ? rights.share_alike === true
            : rights.takedown_on_request === true,
    ),
    contentType: pick(CONTENT_TYPES, str(meta.content_type)) ?? 'book',
    attribution: str(meta.attribution_text),
    noBodySource: 'body_source' in meta && meta.body_source === null,
  }
}

export const VERDICT_LABEL: Record<VerdictFilter, string> = {
  pass: '통과',
  hold: '보류',
  reject: '불가',
  none: '미판정',
}
export const AUDIENCE_LABEL: Record<Audience, string> = {
  child: '어린이',
  teen: '청소년',
  adult: '성인',
}

/** 대상 적합도 중 하한을 넘는 대상 목록 — 표시용 텍스트 */
export function fitAudiences(fit: Record<Audience, number> | null): Audience[] {
  if (!fit) return []
  return AUDIENCES.filter((a) => fit[a] >= AUDIENCE_FIT_MIN)
}

// ── 파이프라인 요약(깔때기 + 소스 × 권리 행렬) ──────────────────────────────

export interface CatalogSummaryInput {
  source: string | null
  verdict: 'pass' | 'hold' | 'reject' | null
  owned: boolean
  workKey: string | null
  hasPopularity: boolean
  flags?: RightsFlag[]
}

export interface CatalogSourceSummary {
  source: string
  total: number
  pass: number
  hold: number
  reject: number
  none: number
  owned: number
  popularity: number
}

export interface CatalogSummary {
  /** 목록 행(SE 중복 Gutenberg 제외) */
  total: number
  /** 판본을 묶은 작품 수 — work.key 없는 행은 각자 한 작품 */
  works: number
  pass: number
  /** 권리 통과 중 아직 보유하지 않은 행 = 다음 주문 후보 */
  passNotOwned: number
  owned: number
  /** 권리 표지별 행 수(⑧) */
  flags: Record<RightsFlag, number>
  sources: CatalogSourceSummary[]
}

/** 요약용 최소 행 정규화 — DB 의 평평한 select 결과를 받는다 */
export function toSummaryInput(raw: unknown): CatalogSummaryInput | null {
  if (!isObj(raw)) return null
  const verdict = str(raw.verdict)
  return {
    source: str(raw.source),
    verdict: verdict === 'pass' || verdict === 'hold' || verdict === 'reject' ? verdict : null,
    owned: raw.imported_to_books === true || str(raw.owned_book_id) !== null,
    workKey: str(raw.work_key),
    hasPopularity: raw.pop != null && raw.pop !== '',
    flags: RIGHTS_FLAGS.filter((fl) =>
      fl === 'kr_only'
        ? raw.territory === 'kr_only'
        : fl === 'legal'
          ? raw.legal === 'true' || raw.legal === true
          : fl === 'share_alike'
            ? raw.sa === 'true' || raw.sa === true
            : raw.takedown === 'true' || raw.takedown === true,
    ),
  }
}

export function summarizeCatalog(rows: readonly CatalogSummaryInput[]): CatalogSummary {
  const by = new Map<string, CatalogSourceSummary>()
  const works = new Set<string>()
  let pass = 0
  let passNotOwned = 0
  let owned = 0
  const flags: Record<RightsFlag, number> = { kr_only: 0, legal: 0, share_alike: 0, takedown: 0 }
  rows.forEach((r, i) => {
    for (const fl of r.flags ?? []) flags[fl] += 1
    const key = r.source ?? 'unknown'
    let s = by.get(key)
    if (!s) {
      s = { source: key, total: 0, pass: 0, hold: 0, reject: 0, none: 0, owned: 0, popularity: 0 }
      by.set(key, s)
    }
    s.total += 1
    s[r.verdict ?? 'none'] += 1
    if (r.owned) {
      s.owned += 1
      owned += 1
    }
    if (r.hasPopularity) s.popularity += 1
    if (r.verdict === 'pass') {
      pass += 1
      if (!r.owned) passNotOwned += 1
    }
    works.add(r.workKey ?? `row:${i}`)
  })
  const sources = [...by.values()].sort((a, b) => b.total - a.total || a.source.localeCompare(b.source))
  return { total: rows.length, works: works.size, pass, passNotOwned, owned, flags, sources }
}
