// apps/web/src/lib/library/sourcing/genre-map.ts
// 닫힌 장르 목록 → 소스별 fetcher 파라미터. 매핑이 없는 소스는 null(그 요청에서 건너뛰고 보고).
// 실제 fetcher 가 받는 키만 쓴다(seed-fetchers/*.ts 의 getOptions 와 대조, 2026-12-04):
//   - Gutendex: topic(자유 문자열 — bookshelf·subject 부분 일치)
//   - Lit2Go: '<id>/<slug>' 장르 키
//   - LibriVox: 장르 라벨(판타지 없음), StoryWeaver: genre=레벨(장르 아님) → 판타지 매핑 없음
//   - Standard Ebooks: subjectSlug → /subjects/<slug>?sort=popularity (2026-12-04 fetcher 확장)
// 설계: docs/proposals/lcp-sourcing-request.md §5.1

import type { FetchBatchParams, SeedSource } from '../seed-fetchers/types'
import type { SourcingGenre } from './request'

type GenreParams = Partial<FetchBatchParams>
type SourceMap = Partial<Record<SourcingGenre, GenreParams>>

export const GENRE_MAP: Partial<Record<SeedSource, SourceMap>> = {
  gutenberg: {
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
  lit2go: {
    fantasy: { genre: '1/fantasy' },
    adventure: { genre: '2/adventure' },
    mystery: { genre: '8/mystery' },
    sci_fi: { genre: '6/science-fiction' },
    horror: { genre: '7/horror' },
    romance: { genre: '9/romance' },
    humor: { genre: '28/satire' },
    fairy_tale: { genre: '13/fairy-talefolk-tale' },
    myth_folklore: { genre: '13/fairy-talefolk-tale' },
    historical: { genre: '11/historical-fiction' },
    history: { genre: '14/history' },
    philosophy: { genre: '5/philosophy' },
    biography: { genre: '17/memoir' },
  },
  librivox: {
    adventure: { genre: 'Action & Adventure Fiction' },
    mystery: { genre: 'Mystery & Detective Fiction' },
    romance: { genre: 'Romance' },
  },
}

/** 이 요청에서 소스가 받을 파라미터 목록(장르마다 한 번). 매핑이 하나도 없으면 null. */
export function paramsForSource(source: SeedSource, genres: SourcingGenre[]): GenreParams[] | null {
  const map = GENRE_MAP[source]
  if (!map) return null
  const out: GenreParams[] = []
  for (const g of genres) {
    const p = map[g]
    if (p) out.push(p)
  }
  return out.length ? out : null
}

/** 장르 일치 강도 판정용 — 후보 subjects/genre 에서 찾을 낱말 */
export const GENRE_KEYWORDS: Record<SourcingGenre, RegExp> = {
  fantasy: /fantas|magic|fairy|wizard|dragon|enchant/i,
  adventure: /adventure/i,
  mystery: /myster|detective/i,
  sci_fi: /science fiction|scientific romance/i,
  horror: /horror|ghost|gothic/i,
  romance: /romance|love stor/i,
  humor: /humor|humour|satire|comic/i,
  fairy_tale: /fairy tale|folk/i,
  myth_folklore: /myth|legend|folklore/i,
  school_family: /school|family/i,
  animal: /animal|dogs|horses|cats/i,
  historical: /historical fiction/i,
  biography: /biograph|memoir|autobiograph/i,
  science: /science/i,
  history: /history/i,
  philosophy: /philosoph/i,
}
