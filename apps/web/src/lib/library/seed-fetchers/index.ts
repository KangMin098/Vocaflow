import { gutendexFetcher } from './gutendex'
import { standardEbooksFetcher } from './standard-ebooks'
import { wikibooksFetcher } from './wikibooks'
import { librivoxFetcher } from './librivox'
import { simpleWikipediaFetcher } from './simple-wikipedia'
import { lit2goFetcher } from './lit2go'
import { storyweaverFetcher } from './storyweaver'
import { pressbooksFetcher } from './pressbooks'
import { gdlFetcher } from './gdl'
import { bookDashFetcher } from './book-dash'
import { bloomFetcher } from './bloom'
import type { PlanOnlySeedSource, SeedSource, SourceFetcher } from './types'

export * from './types'
export { lit2goGradeToEstVLevel, lit2goInferMaturity } from './lit2go'

export const FETCHERS: Record<SeedSource, SourceFetcher> = {
  gutenberg: gutendexFetcher,
  standard_ebooks: standardEbooksFetcher,
  wikibooks: wikibooksFetcher,
  librivox: librivoxFetcher,
  simple_wikipedia: simpleWikipediaFetcher,
  lit2go: lit2goFetcher,
  storyweaver: storyweaverFetcher,
  pressbooks: pressbooksFetcher,
}

export const SOURCE_LABELS: Record<SeedSource, string> = {
  gutenberg: 'Project Gutenberg',
  standard_ebooks: 'Standard Ebooks',
  wikibooks: 'Wikibooks',
  librivox: 'LibriVox',
  simple_wikipedia: 'Simple English Wikipedia',
  lit2go: 'Lit2Go (USF)',
  storyweaver: 'StoryWeaver (Pratham Books)',
  pressbooks: 'Pressbooks (OA 교재)',
}

/** 소싱 plan 전용 fetcher — DB source CHECK 에 없어 관리자 대량 수집(FETCHERS)에는 넣지 않는다.
 *  적재 차단: sourcing/committable.ts · 제약 초안: docs/proposals/lcp-sourcing-p2-new-sources.sql */
export const PLAN_ONLY_FETCHERS: Record<PlanOnlySeedSource, SourceFetcher> = {
  gdl: gdlFetcher,
  book_dash: bookDashFetcher,
  bloom: bloomFetcher,
}

export const PLAN_ONLY_SOURCE_LABELS: Record<PlanOnlySeedSource, string> = {
  gdl: 'Global Digital Library',
  book_dash: 'Book Dash',
  bloom: 'Bloom Library',
}
