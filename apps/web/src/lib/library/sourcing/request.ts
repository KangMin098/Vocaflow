// apps/web/src/lib/library/sourcing/request.ts
// LCP 소싱 요청 명세(SourcingRequest) — 에이전트가 사용자 말을 옮긴 결과.
// 비운 칸은 기본값으로 채우고, 닫힌 목록 밖의 값은 오류로 돌려준다(조용히 버리지 않는다).
// 설계: docs/proposals/lcp-sourcing-request.md §3

import type { AnySeedSource } from '../seed-fetchers/types'

export const SOURCING_GENRES = [
  'fiction',
  'fantasy',
  'adventure',
  'mystery',
  'sci_fi',
  'horror',
  'romance',
  'humor',
  'fairy_tale',
  'myth_folklore',
  'school_family',
  'animal',
  'historical',
  'biography',
  'science',
  'history',
  'philosophy',
  /** 시사 — Wikinews·Global Voices (⑧) */
  'current_affairs',
  /** 자기계발·습관 — Zen Habits (⑫) */
  'self_help',
] as const
export type SourcingGenre = (typeof SOURCING_GENRES)[number]

/** article = 기사·짧은 글(content_type article·chapter — 위키·뉴스·교과서 장) ⑧ · comic = 만화(content_type comic, 후보 제시까지만) ⑫ */
export const SOURCING_KINDS = ['book', 'picture_book', 'short_story', 'nonfiction', 'audiobook', 'article', 'comic'] as const
export const SOURCING_AUDIENCES = ['child', 'teen', 'adult', 'any'] as const
export const SOURCING_RANKS = ['popularity', 'fit', 'recent', 'balanced'] as const
export const SOURCING_AFTER = ['candidates_only', 'seed', 'enqueue'] as const

export type SourcingKind = (typeof SOURCING_KINDS)[number]
export type SourcingAudience = (typeof SOURCING_AUDIENCES)[number]
export type SourcingRank = (typeof SOURCING_RANKS)[number]
export type SourcingAfter = (typeof SOURCING_AFTER)[number]

export interface SourcingRights {
  market: Array<'KR' | 'US'>
  commercial: boolean
  derivatives: boolean
  /** CC BY-SA(동일조건 전파)를 pass 로 볼지 — 기본 true(⑧ 2026-12-05: 조건부 pass + share_alike 표지) */
  allowShareAlike: boolean
  /** 한국 PD·미국 보호(미상)인 책을 territory=kr_only 로 통과시킬지 — 기본 true(⑧) */
  allowKrOnly?: boolean
}

export interface SourcingRequest {
  utterance: string
  kind: SourcingKind
  genres: SourcingGenre[]
  /** SCP 한국 지부의 영어 번역만 요청할 때 사용. 원문 메타데이터가 없으면 결과는 0건이다. */
  originBranch: 'ko' | null
  audience: SourcingAudience
  level: { vLevelMin: number | null; vLevelMax: number | null }
  length: { minWords: number | null; maxWords: number | null }
  /** 카탈로그 판의 발행연도·발행국. 최초 발표연도·저자 국적을 뜻하지 않는다. */
  publication?: { minYear: number | null; maxYear: number | null; country: 'US' | null }
  rank: SourcingRank
  count: number
  sources: 'auto' | AnySeedSource[]
  rights: SourcingRights
  exclude: { alreadyInLibrary: boolean; authors: string[]; titles: string[] }
  after: SourcingAfter
}

export const MAX_COUNT = 20

type Input = Partial<Omit<SourcingRequest, 'rights' | 'exclude' | 'level' | 'length' | 'publication'>> & {
  rights?: Partial<SourcingRights>
  exclude?: Partial<SourcingRequest['exclude']>
  level?: Partial<SourcingRequest['level']>
  length?: Partial<SourcingRequest['length']>
  publication?: Partial<NonNullable<SourcingRequest['publication']>>
}

function oneOf<T extends string>(list: readonly T[], v: unknown, field: string, errors: string[], fallback: T): T {
  if (v === undefined || v === null) return fallback
  if (typeof v === 'string' && (list as readonly string[]).includes(v)) return v as T
  errors.push(`${field}: '${String(v)}' 는 허용 목록(${list.join('|')}) 밖`)
  return fallback
}

function intOrNull(v: unknown, field: string, errors: string[]): number | null {
  if (v === undefined || v === null) return null
  if (typeof v === 'number' && Number.isInteger(v) && v >= 0) return v
  errors.push(`${field}: 0 이상 정수여야 함`)
  return null
}

/**
 * after 를 비웠을 때 주문 말로 정한다(next2 §B) — 「큐레이션해줘/가져와/넣어줘」→ enqueue,
 * 「추천해줘/뭐가 있어/골라줘」→ candidates_only(목록만 보여 주고 끝). 둘 다 있으면 적재 쪽, 둘 다 없으면 enqueue.
 */
export function defaultAfter(utterance: string): SourcingAfter {
  if (/큐레이션|가져와|가져다|넣어|적재/.test(utterance)) return 'enqueue'
  if (/추천|뭐가 있|뭐 있|골라|찾아\s*봐|목록/.test(utterance)) return 'candidates_only'
  return 'enqueue'
}

/** 입력을 기본값으로 채운 완전한 요청으로. 오류가 하나라도 있으면 ok=false. */
export function normalizeSourcingRequest(
  input: Input,
  knownSources: readonly string[],
): { ok: true; request: SourcingRequest } | { ok: false; errors: string[] } {
  const errors: string[] = []
  const utterance = typeof input.utterance === 'string' ? input.utterance.trim() : ''
  if (!utterance) errors.push('utterance: 원문 주문이 비었음')

  // 명시적 한국어 주문 표지는 생성된 필드 해석보다 우선한다.
  const comicIntent = /옛날\s*만화|고전\s*만화/.test(utterance)
  const koreanScpIntent = /한국\s*SCP/i.test(utterance)
  const horrorIntent = /괴담|무서운\s*이야기/.test(utterance)
  const kindInput = comicIntent ? 'comic' : (koreanScpIntent || horrorIntent) ? 'short_story' : input.kind
  const genreInput = koreanScpIntent || horrorIntent
    ? ['horror']
    : comicIntent
      ? []
      : input.genres
  const originBranch = koreanScpIntent ? 'ko' : (input.originBranch ?? null)

  const genres: SourcingGenre[] = []
  for (const g of genreInput ?? []) {
    if ((SOURCING_GENRES as readonly string[]).includes(g)) genres.push(g as SourcingGenre)
    else errors.push(`genres: '${String(g)}' 는 닫힌 장르 목록 밖`)
  }
  // 그림책은 장르 없이 대상(나이)·길이로만 주문하는 경우가 많다(「초등학생용 짧은 그림책」) — 빈 장르 = 장르 무관
  const kindIn = kindInput ?? 'book'
  if (genres.length === 0 && kindIn !== 'picture_book' && kindIn !== 'comic') errors.push('genres: 장르를 하나 이상 지정(그림책·만화는 생략 가능)')
  if (originBranch !== null && originBranch !== 'ko') errors.push('originBranch: ko 또는 null')

  const count = input.count ?? 3
  if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) errors.push(`count: 1~${MAX_COUNT}`)

  let sources: SourcingRequest['sources'] = 'auto'
  if (Array.isArray(input.sources)) {
    const bad = input.sources.filter((s) => !knownSources.includes(s))
    if (bad.length) errors.push(`sources: 모르는 소스 ${bad.join(',')}`)
    if (input.sources.length === 0) errors.push('sources: 빈 목록')
    sources = input.sources
  } else if (input.sources !== undefined && input.sources !== 'auto') {
    errors.push("sources: 'auto' 또는 소스 배열")
  }

  const market = input.rights?.market ?? ['KR', 'US']
  if (!Array.isArray(market) || market.length === 0 || market.some((m) => m !== 'KR' && m !== 'US')) {
    errors.push('rights.market: KR/US 중 하나 이상')
  }

  const level = {
    vLevelMin: intOrNull(input.level?.vLevelMin, 'level.vLevelMin', errors),
    vLevelMax: intOrNull(input.level?.vLevelMax, 'level.vLevelMax', errors),
  }
  const length = {
    minWords: intOrNull(input.length?.minWords, 'length.minWords', errors),
    maxWords: intOrNull(input.length?.maxWords, 'length.maxWords', errors),
  }
  const publication = input.publication ? {
    minYear: intOrNull(input.publication.minYear, 'publication.minYear', errors),
    maxYear: intOrNull(input.publication.maxYear, 'publication.maxYear', errors),
    country: input.publication.country ?? null,
  } : undefined
  if (publication) {
    if (publication.country !== null && publication.country !== 'US') errors.push('publication.country: US 또는 null')
    if (publication.minYear != null && publication.maxYear != null && publication.minYear > publication.maxYear) errors.push('publication: minYear > maxYear')
  }

  const request: SourcingRequest = {
    utterance,
    kind: oneOf(SOURCING_KINDS, kindInput, 'kind', errors, 'book'),
    genres,
    originBranch,
    audience: oneOf(SOURCING_AUDIENCES, input.audience, 'audience', errors, 'teen'),
    level,
    length,
    ...(publication ? { publication } : {}),
    rank: oneOf(SOURCING_RANKS, input.rank, 'rank', errors, 'popularity'),
    count,
    sources,
    rights: {
      market,
      commercial: input.rights?.commercial ?? true,
      derivatives: input.rights?.derivatives ?? true,
      allowShareAlike: input.rights?.allowShareAlike ?? true,
      allowKrOnly: input.rights?.allowKrOnly ?? true,
    },
    exclude: {
      alreadyInLibrary: input.exclude?.alreadyInLibrary ?? true,
      authors: input.exclude?.authors ?? [],
      titles: input.exclude?.titles ?? [],
    },
    after: oneOf(SOURCING_AFTER, input.after, 'after', errors, defaultAfter(utterance)),
  }
  return errors.length ? { ok: false, errors } : { ok: true, request }
}
