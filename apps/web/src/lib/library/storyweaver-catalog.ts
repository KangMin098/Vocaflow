// apps/web/src/lib/library/storyweaver-catalog.ts
// StoryWeaver 카탈로그 동기화의 판단부 — 받아오기·캐시·쓰기는 scripts/lcp/sourcing/catalog/sw-sync.mjs.
//
// books-search 응답 한 권에는 분류가 없다(2026-12-08 실측). 그래서 필터 조건별로 훑은 결과를 책마다 모아 붙인다:
// 레벨 5종(5 = Emergent) · 분류 38종. 인자는 languages[] · levels[] · categories[] 다(language · reading_levels[] 는 무시된다).
// 파생 유형 필터 인자는 공개 API 에서 확인되지 않아 책의 original_authors 로 판정한다:
// 비면 original, 있으면 derived(번역·재레벨 — 둘을 구분하지 않는다).
// 한국어 판은 같은 작품의 번역이 표지 삽화 crop id 를 공유하는 점으로 묶는다(제목 번역은 대조하지 않는다).
// 결과는 library_seed_catalog.curation_meta.storyweaver 키 하나 — 다른 단계 키는 보존한다.

export interface SWSearchBook {
  id: number
  title: string
  language: string
  level: string | null
  slug: string
  readsCount?: number
  likesCount?: number
  description?: string | null
  authors?: Array<{ name?: string }>
  illustrators?: Array<{ name?: string }>
  publisher?: { name?: string } | null
  original_authors?: Array<{ name?: string }>
  created_by_children?: boolean
  coverImage?: { sizes?: Array<{ url: string; width: number; height: number }> } | null
}

export type SWFacet =
  | { kind: 'level'; value: string }
  | { kind: 'category'; value: string }
  | { kind: 'korean' }

export interface SWCatalogRecord {
  book: SWSearchBook
  levels: Set<string>
  categories: Set<string>
  derivation: 'original' | 'derived'
}

export interface StoryweaverCatalogMeta {
  schema: 'vocaflow/storyweaver-catalog@1'
  level: string | null
  emergent: boolean
  categories: string[]
  publisher: string | null
  derivation: 'original' | 'derived'
  reads: number | null
  likes: number | null
  authors: string[]
  illustrators: string[]
  created_by_children: boolean
  cover_crop_id: string | null
  korean_editions: { slug: string; title: string }[]
  synced_at: string
}

/** 검색 조건 순서 — 레벨 패스가 먼저 책을 등록하고 나머지 패스는 기존 책에 속성만 붙인다. */
export function storyweaverFacets(categories: readonly string[]): SWFacet[] {
  return [
    ...['5', '1', '2', '3', '4'].map((value) => ({ kind: 'level', value }) as const),
    ...categories.map((value) => ({ kind: 'category', value }) as const),
    { kind: 'korean' },
  ]
}

export function storyweaverSearchQuery(facet: SWFacet, page: number, perPage = 48): string {
  const qs = new URLSearchParams()
  qs.append('languages[]', facet.kind === 'korean' ? 'Korean' : 'English')
  qs.set('per_page', String(perPage))
  qs.set('page', String(page))
  if (facet.kind === 'level') qs.append('levels[]', facet.value)
  if (facet.kind === 'category') qs.append('categories[]', facet.value)
  return qs.toString()
}

const names = (list: Array<{ name?: string }> | undefined) => [...new Set((list ?? []).map((item) => item.name?.trim() ?? '').filter(Boolean))]

/** 표지 crop id — 같은 작품의 번역·재레벨 판이 공유한다. */
export function coverCropId(book: Pick<SWSearchBook, 'coverImage'>): string | null {
  for (const size of book.coverImage?.sizes ?? []) {
    const id = size?.url?.match(/\/illustration_crops\/(\d+)\//)?.[1]
    if (id) return id
  }
  return null
}

/** 한 패스의 결과를 누적한다. 영어 레벨 패스 밖에서 처음 보는 책은 등록하지 않는다(레벨 1–4·Emergent 밖). */
export function accumulateStoryweaver(
  records: Map<string, SWCatalogRecord>,
  korean: Map<string, SWSearchBook[]>,
  facet: SWFacet,
  books: readonly SWSearchBook[],
): number {
  let touched = 0
  for (const book of books) {
    if (!book?.slug) continue
    if (facet.kind === 'korean') {
      const crop = coverCropId(book)
      if (!crop) continue
      const list = korean.get(crop) ?? []
      if (!list.some((item) => item.slug === book.slug)) list.push(book)
      korean.set(crop, list)
      touched++
      continue
    }
    let record = records.get(book.slug)
    if (!record) {
      if (facet.kind !== 'level') continue
      record = { book, levels: new Set(), categories: new Set(), derivation: (book.original_authors ?? []).some((item) => item.name?.trim()) ? 'derived' : 'original' }
      records.set(book.slug, record)
    }
    if (facet.kind === 'level') record.levels.add(facet.value)
    if (facet.kind === 'category') record.categories.add(facet.value)
    touched++
  }
  return touched
}

export function storyweaverCatalogMeta(record: SWCatalogRecord, korean: ReadonlyMap<string, SWSearchBook[]>, now: Date): StoryweaverCatalogMeta {
  const { book } = record
  const crop = coverCropId(book)
  const level = ['1', '2', '3', '4'].find((value) => record.levels.has(value)) ?? (book.level && /^[1-4]$/.test(book.level) ? book.level : null)
  return {
    schema: 'vocaflow/storyweaver-catalog@1',
    level,
    emergent: record.levels.has('5'),
    categories: [...record.categories].sort(),
    publisher: book.publisher?.name?.trim() || null,
    derivation: record.derivation,
    reads: typeof book.readsCount === 'number' ? book.readsCount : null,
    likes: typeof book.likesCount === 'number' ? book.likesCount : null,
    authors: names(book.authors),
    illustrators: names(book.illustrators),
    created_by_children: book.created_by_children === true,
    cover_crop_id: crop,
    korean_editions: crop ? (korean.get(crop) ?? []).map((item) => ({ slug: item.slug, title: item.title })).sort((a, b) => a.slug.localeCompare(b.slug)) : [],
    synced_at: now.toISOString(),
  }
}

/** 기존 curation_meta 에 storyweaver 키만 바꾼 새 객체. 같은 내용이면(synced_at 제외) null — 쓰지 않는다. */
export function mergeStoryweaverMeta(existing: unknown, meta: StoryweaverCatalogMeta): Record<string, unknown> | null {
  const base = existing && typeof existing === 'object' && !Array.isArray(existing) ? (existing as Record<string, unknown>) : {}
  const previous = base.storyweaver as Partial<StoryweaverCatalogMeta> | undefined
  if (previous && sameMeta(previous, meta)) return null
  return { ...base, storyweaver: meta }
}

function sameMeta(a: Partial<StoryweaverCatalogMeta>, b: StoryweaverCatalogMeta): boolean {
  return canonical({ ...a, synced_at: null }) === canonical({ ...b, synced_at: null })
}

/** 키 순서와 무관한 비교(jsonb 는 키 순서를 바꾼다). */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.keys(value as object).sort().map((key) => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`).join(',')}}`
  return JSON.stringify(value)
}
