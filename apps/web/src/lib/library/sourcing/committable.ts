// apps/web/src/lib/library/sourcing/committable.ts
// commit(S6) 이 적재해도 되는 소스 — DB source CHECK 제약에 있는 소스만.
// 제약 값은 2026-12-04 개발 DB 조회(pg_constraint) + 그림책 소스 3종(gdl·book_dash·bloom) —
//   마이그레이션 20261204130000_lcp_new_sources_check.sql 이 두 제약에 더한다(commit 전에 적용돼 있어야 한다).
//   이 목록과 DB 제약이 어긋나면 commit 이 DB 에서 CHECK 위반으로 실패한다 — 바꿀 때는 마이그레이션과 함께.

/** library_seed_catalog_source_check (2026-12-04 + 20261204130000 + 20261205120000) */
export const SEED_CATALOG_SOURCES = [
  'gutenberg',
  'standard_ebooks',
  'wikibooks',
  'librivox',
  'openstax',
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
  'open_textbook_library',
  'nasa',
  'room_to_read',
  'voa_learning',
] as const

/** library_books_source_check (2026-12-04 + 20261204130000 + 20261205120000) */
export const LIBRARY_BOOKS_SOURCES = [
  'gutenberg',
  'standard_ebooks',
  'wikisource',
  'wikibooks',
  'simple_wikipedia',
  'openstax',
  'open_library',
  'hathitrust',
  'voa_learning',
  'librivox',
  'storyweaver',
  'pressbooks',
  'manual',
  'gdl',
  'book_dash',
  'bloom',
  'faded_page',
  'scp_wiki',
  'wikinews',
  'global_voices',
  'owid',
  'open_textbook_library',
  'nasa',
  'room_to_read',
] as const

export interface CommittableSplit {
  /** 두 제약 모두에 있는 소스 — 적재 가능 */
  ok: string[]
  /** 적재 거부 — 사유 포함 */
  refused: Array<{ source: string; reason: string }>
}

/**
 * 선정한 판본들의 소스를 적재 가능/거부로 가른다. commit 은 refused 가 하나라도 있으면 쓰지 않는다.
 * after='seed' 도 seed catalog 제약을 타므로 두 표 모두를 본다.
 */
export function committableSources(
  sources: readonly string[],
  allowed: { seedCatalog: readonly string[]; libraryBooks: readonly string[] } = {
    seedCatalog: SEED_CATALOG_SOURCES,
    libraryBooks: LIBRARY_BOOKS_SOURCES,
  },
): CommittableSplit {
  const out: CommittableSplit = { ok: [], refused: [] }
  for (const s of [...new Set(sources)]) {
    const missing = [
      ...(allowed.seedCatalog.includes(s) ? [] : ['library_seed_catalog']),
      ...(allowed.libraryBooks.includes(s) ? [] : ['library_books']),
    ]
    if (missing.length === 0) out.ok.push(s)
    else
      out.refused.push({
        source: s,
        reason: `${missing.join('·')} source CHECK 에 '${s}' 없음 — 적재 불가(제약 확장 마이그레이션 필요)`,
      })
  }
  return out
}
