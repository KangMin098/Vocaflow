// apps/web/src/lib/library/sourcing/committable.ts
// commit(S6) 이 적재해도 되는 소스 — DB source CHECK 제약에 있는 소스만.
// plan 은 신규 소스(GDL·Book Dash·Bloom)로 후보를 찾을 수 있지만, 제약이 바뀌기 전까지 commit 은 거부한다.
// 제약 값은 2026-12-04 개발 DB 조회(pg_constraint) 결과 그대로. 제약 변경 초안:
//   docs/proposals/lcp-sourcing-p2-new-sources.sql (미적용 — 사용자 승인 대상)

/** library_seed_catalog_source_check (2026-12-04) */
export const SEED_CATALOG_SOURCES = [
  'gutenberg',
  'standard_ebooks',
  'wikibooks',
  'librivox',
  'openstax',
  'simple_wikipedia',
  'lit2go',
  'storyweaver',
  'pressbooks',
] as const

/** library_books_source_check (2026-12-04) */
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
  'lit2go',
  'storyweaver',
  'pressbooks',
  'manual',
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
        reason: `${missing.join('·')} source CHECK 에 '${s}' 없음 — plan 전용(docs/proposals/lcp-sourcing-p2-new-sources.sql 승인·적용 전 적재 불가)`,
      })
  }
  return out
}
