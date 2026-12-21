// apps/web/src/lib/play-factory/band-stock-server.ts
// 구간별 재고 읽기 — 꾸러미(책마다 원문판 최신 개정)·책·카탈로그 쓰임 판정을 읽어 band-stock 입력으로 만든다. 읽기만 한다.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { readPlayUsage } from '@/lib/play-content/storyweaver-usage'
import { bundleRelease } from './release-marker'
import { playLicenseOk } from './play-license'
import { openSeaStage } from './open-sea-stage'
import { readWordCount } from './book-bundle'
import { bandsOf, narrationSets, narrationStateOf, unmet, type StockBook } from './band-stock'

interface BundleRow { book_id: string; edition_id: string | null; revision: number; status: string; elements: Record<string, unknown> }
interface BookRow { id: string; title: string; source: string | null; age_band: string | null; license: string | null; word_count: number | null; curation_metadata: Record<string, unknown> | null }
interface CatalogRow { imported_book_id: string; curation_meta: Record<string, unknown> | null }

async function pages<T>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += 500) {
    const { data, error } = await q(from, from + 499)
    if (error || !data) throw new Error('재고 자료를 읽지 못했습니다.')
    out.push(...data)
    if (data.length < 500) return out
  }
}

export async function loadStockBooks(client = createAdminClient() as unknown as SupabaseClient): Promise<StockBook[]> {
  const bundles = await pages<BundleRow>((a, b) => client.from('play_book_bundles').select('book_id,edition_id,revision,status,elements').is('edition_id', null).order('book_id').order('revision').range(a, b))
  const latest = new Map<string, BundleRow>()
  for (const r of bundles) { const cur = latest.get(r.book_id); if (!cur || r.revision > cur.revision) latest.set(r.book_id, r) }
  const ids = [...latest.keys()]
  const books = new Map<string, BookRow>()
  const usage = new Map<string, Record<string, unknown> | null>()
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100)
    const [bk, cat] = await Promise.all([
      client.from('library_books').select('id,title,source,age_band,license,word_count,curation_metadata').in('id', part),
      client.from('library_seed_catalog').select('imported_book_id,curation_meta').in('imported_book_id', part),
    ])
    if (bk.error || cat.error || !bk.data || !cat.data) throw new Error('책·카탈로그를 읽지 못했습니다.')
    for (const b of bk.data as BookRow[]) books.set(b.id, b)
    for (const c of cat.data as CatalogRow[]) if (!usage.get(c.imported_book_id)) usage.set(c.imported_book_id, c.curation_meta)
  }
  return ids.flatMap((id): StockBook[] => {
    const r = latest.get(id)!, b = books.get(id)
    if (!b) return []
    const meta = usage.get(id) ?? null
    const lvl = Number(r.elements.level)
    const sw = (b.curation_metadata?.storyweaver as { level?: unknown } | undefined)?.level
    const swLevel = sw == null || sw === '' ? null : Number(sw)
    const wc = readWordCount(r.elements)
    return [{
      bookId: id, title: b.title, island: Number.isInteger(lvl) && lvl >= 1 && lvl <= 6 ? lvl : null,
      status: r.status, release: bundleRelease(r.elements), ageBand: b.age_band, licenseOk: playLicenseOk(b.license),
      narration: narrationStateOf(r.elements), usage: readPlayUsage(meta),
      seaStage: openSeaStage({ source: b.source ?? '', swLevel: Number.isInteger(swLevel) ? swLevel : null, sourceLevel: meta?.reading_level, storedStage: meta?.open_sea_stage, wordCount: wc ?? b.word_count }),
      wordCount: wc,
    }]
  })
}

/**
 * 개발에서 열리는 책 목록(계약 판 9 §25) — 조건 넷(아이용·권리 · 또렷한 벌 모든 문장 · 개발 쓰임 판정 · 승인 또는 개발 발행 표시)을 모두 채운 책.
 * 앱은 이 목록을 개발 환경에서만 쓴다(운영은 운영 관문·isReadableRelease 그대로). 읽기만.
 */
export async function loadDevOpenBooks(client = createAdminClient() as unknown as SupabaseClient): Promise<{ bookId: string; title: string; island: number | null; bands: ReturnType<typeof bandsOf>; narrationSets: ReturnType<typeof narrationSets> }[]> {
  const books = await loadStockBooks(client)
  return books.filter((b) => unmet(b, 'dev').length === 0).map((b) => ({ bookId: b.bookId, title: b.title, island: b.island, bands: bandsOf(b), narrationSets: narrationSets(b.narration) }))
}
