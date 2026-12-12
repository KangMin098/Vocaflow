// apps/web/src/lib/library/sourcing/genre-map.ts
// 닫힌 장르 목록 → 소스별 fetcher 파라미터. 매핑이 없는 소스는 null(그 요청에서 건너뛰고 보고).
// 실제 fetcher 가 받는 키만 쓴다(seed-fetchers/*.ts 의 getOptions 와 대조, 2026-12-04):
//   - Gutendex: topic(자유 문자열 — bookshelf·subject 부분 일치)
//   - LibriVox: 장르 라벨(판타지 없음), StoryWeaver: genre=레벨(장르 아님) → 판타지 매핑 없음
//   - Standard Ebooks: subjectSlug → /subjects/<slug>?sort=popularity (2026-12-04 fetcher 확장)
// 설계: docs/proposals/lcp-sourcing-request.md §5.1

import type { AnySeedSource, FetchBatchParams } from '../seed-fetchers/types'
import type { SourcingAudience, SourcingGenre, SourcingKind } from './request'

/** curation_meta.genre_norm 한국어 라벨용 낱말 — plan·관리자 장르 지도 공용. */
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

type GenreParams = Partial<FetchBatchParams>
type SourceMap = Partial<Record<SourcingGenre, GenreParams>>

export const GENRE_MAP: Partial<Record<AnySeedSource, SourceMap>> = {
  gutenberg: {
    fiction: { genre: 'fiction', sort: 'popular' },
    fantasy: { genre: 'fantasy', sort: 'popular' },
    adventure: { genre: 'adventure', sort: 'popular' },
    mystery: { genre: 'mystery', sort: 'popular' },
    sci_fi: { genre: 'science fiction', sort: 'popular' },
    horror: { genre: 'horror', sort: 'popular' },
    romance: { genre: 'romance', sort: 'popular' },
    humor: { genre: 'humor', sort: 'popular' },
    fairy_tale: { genre: 'fairy tales', sort: 'popular' },
    myth_folklore: { genre: 'mythology', sort: 'popular' },
    school_family: { genre: 'school stories', sort: 'popular' },
    animal: { genre: 'animals', sort: 'popular' },
    historical: { genre: 'historical fiction', sort: 'popular' },
    biography: { genre: 'biography', sort: 'popular' },
    science: { genre: 'science', sort: 'popular' },
    history: { genre: 'history', sort: 'popular' },
    philosophy: { genre: 'philosophy', sort: 'popular' },
  },
  // SE 주제 목록 /subjects/<slug> + sort=popularity (fetcher 의 subjectSlug)
  standard_ebooks: {
    fantasy: { subjectSlug: 'fantasy', sort: 'popularity' },
    adventure: { subjectSlug: 'adventure', sort: 'popularity' },
    mystery: { subjectSlug: 'mystery', sort: 'popularity' },
    sci_fi: { subjectSlug: 'science-fiction', sort: 'popularity' },
    horror: { subjectSlug: 'horror', sort: 'popularity' },
    humor: { subjectSlug: 'comedy', sort: 'popularity' },
    biography: { subjectSlug: 'biography', sort: 'popularity' },
    philosophy: { subjectSlug: 'philosophy', sort: 'popularity' },
  },
  librivox: {
    adventure: { genre: 'Action & Adventure Fiction' },
    mystery: { genre: 'Mystery & Detective Fiction' },
    romance: { genre: 'Romance' },
  },
}

/** 이 요청에서 소스가 받을 파라미터 목록(장르마다 한 번). 매핑이 하나도 없으면 null. */
export function paramsForSource(source: AnySeedSource, genres: SourcingGenre[]): GenreParams[] | null {
  const map = GENRE_MAP[source]
  if (!map) return null
  const out: GenreParams[] = []
  for (const g of genres) {
    const p = map[g]
    if (p) out.push(p)
  }
  return out.length ? out : null
}

/** 그림책 소스 — kind=picture_book 일 때만 탐색하고, 다른 kind 에서는 건너뛴다(장편 요청에 그림책이 섞이지 않게). */
/** 기사·짧은 글 형태(curation_meta.content_type) — kind=article 일 때만, 다른 kind 에는 섞지 않는다(⑧) */
export const ARTICLE_CONTENT_TYPES = new Set(['article', 'chapter'])
/** 단편 요청(kind=short_story)에 함께 내는 기사형 소스 — SCP 위키 글은 단편 소설처럼 읽힌다 */
export const SHORT_STORY_ARTICLE_SOURCES = new Set<string>(['scp_wiki', 'scp_int', 'backrooms_wiki', 'wanderers_library'])
/** 공포 소재 위키(SCP·백룸) — teen·adult 주문만, 청소년 부적합 태그 제외(⑫) */
export const HORROR_WIKI_SOURCES = new Set<string>(['scp_wiki', 'scp_int', 'backrooms_wiki'])
/** 만화(content_type comic) — kind=comic 일 때만 낸다(⑫) */
export const COMIC_CONTENT_TYPE = 'comic'

export const PICTURE_BOOK_SOURCES = new Set<AnySeedSource>(['storyweaver', 'gdl', 'book_dash', 'bloom', 'lets_read' as AnySeedSource, 'african_storybook' as AnySeedSource])

/** 그림책 소스의 기본 파라미터 — 장르 대신 대상(나이)으로 고른다. StoryWeaver genre=레벨(1–4). */
function pictureBookParams(source: AnySeedSource, audience: SourcingAudience): GenreParams[] {
  if (source === 'storyweaver') {
    // 초등(child) = 레벨 1·2(한두 줄 · 쉬움), 그 밖 = 레벨 3·4
    return audience === 'child' ? [{ genre: '1' }, { genre: '2' }] : [{ genre: '3' }, { genre: '4' }]
  }
  return [{}]
}

export interface SourceRoute {
  params: GenreParams[] | null
  /** params=null 일 때 보고서에 적는 사유 */
  reason: string | null
}

/**
 * 요청(kind·장르·대상)에 맞는 소스별 파라미터.
 *   - picture_book: 그림책 소스만. 장르가 비었거나 매핑이 없으면 대상 기반 기본값.
 *   - 그 밖: 그림책 소스는 건너뛰고 장르 매핑(paramsForSource)을 쓴다.
 */
export function routeSource(
  source: AnySeedSource,
  req: { kind: SourcingKind; genres: SourcingGenre[]; audience: SourcingAudience },
): SourceRoute {
  const picture = PICTURE_BOOK_SOURCES.has(source)
  if (req.kind === 'picture_book') {
    if (!picture) return { params: null, reason: '그림책 요청 — 그림책 소스가 아님' }
    return { params: paramsForSource(source, req.genres) ?? pictureBookParams(source, req.audience), reason: null }
  }
  if (picture) return { params: null, reason: `그림책 소스 — kind=${req.kind} 요청에서 제외` }
  if (req.genres.length === 0) return { params: null, reason: '장르 없음(그림책 외 요청은 장르 필요)' }
  const params = paramsForSource(source, req.genres)
  if (!params) return { params: null, reason: `장르 매핑 없음(${req.genres.join(',')})` }
  // 단편 요청 — SE 는 단편(집)을 'shorts' 주제로 묶는다. 장르 목록과 같이 받아 겹치는 책에 단편 표지를 붙인다
  // (SE 목록은 낱말 수·주제를 주지 않아 이것 없이는 단편과 장편이 같은 점수였다 — 2026-12-04 추리 단편 주문).
  if (req.kind === 'short_story' && source === 'standard_ebooks') params.push({ subjectSlug: 'shorts', sort: 'popularity' })
  return { params, reason: null }
}

/** 장르 일치 강도 판정용 — 후보 subjects/genre 에서 찾을 낱말 */
export const GENRE_KEYWORDS: Record<SourcingGenre, RegExp> = {
  fiction: /fiction|novel|juvenile/i,
  fantasy: /fantas|magic|fairy|wizard|dragon|enchant/i,
  adventure: /adventure/i,
  mystery: /myster|detective/i,
  sci_fi: /science fiction|scientific romance|\bSCP\b/i,
  horror: /horror|ghost|gothic|\bSCP\b|backrooms|creepypasta|^Tale$/i,
  romance: /romance|love stor/i,
  humor: /humor|humour|satire|comic/i,
  fairy_tale: /fairy tale|folk/i,
  myth_folklore: /myth|legend|folklore/i,
  school_family: /school|family/i,
  animal: /animal|dogs|horses|cats/i,
  historical: /historical fiction/i,
  biography: /biograph|memoir|autobiograph/i,
  science: /science|data journalism|research news|young minds/i,
  history: /history/i,
  philosophy: /philosoph/i,
  current_affairs: /news|politic|econom|crime|disaster|sports|health|citizen media|wikinews/i,
  self_help: /self-help|self help|habit|mindful|productiv|simplicity|zen habits/i,
}
