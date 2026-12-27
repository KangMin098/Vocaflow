// apps/web/src/lib/play-factory/band-stock-server.ts
// 구간별 재고 읽기 — 꾸러미(책마다 원문판 최신 개정)·책·카탈로그 쓰임 판정을 읽어 band-stock 입력으로 만든다. 읽기만 한다.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { readPlayUsage, usageHasDevUse } from '@/lib/play-content/storyweaver-usage'
import { bundleRelease } from './release-marker'
import { openBookRightsOk } from './play-license'
import { openSeaStage } from './open-sea-stage'
import { readListenRead, readWordCount } from './book-bundle'
import { devOpenOf, narrationStateOf, type DevOpenBook, type StockBook } from './band-stock'
import { evalOpenBook, sortedIlls, usageMetaOf } from './open-book-eval'
import { meaningLemmas } from './read-aloud-words'
import { readPremeet } from './story-words'
import { readDevGates, readSoloReadLayer } from './open-book-gate'

interface BundleRow { book_id: string; edition_id: string | null; revision: number; status: string; elements: Record<string, unknown> }
interface BookRow { id: string; title: string; source: string | null; age_band: string | null; license: string | null; word_count: number | null; curation_metadata: Record<string, unknown> | null; illustrations: unknown }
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

/**
 * 읽어 주기 적합도 재료(6차 §3) — 뺀 쪽(word_count_basis.excluded)을 뺀 쪽 글의 뜻 낱말 원형 + 미리 만나기 낱말 + 이름 낱말(판 14 · premeet.names).
 * 판 15: elements.listen_read 가 있으면 pressWords(눌러 들을 낱말)도 싣는다 — 칸이 없으면 키를 두지 않는다(앱은 listenReadChoice 계산값).
 */
export function readAloudMaterial(elements: Record<string, unknown>, illustrations: unknown): { meaningLemmas: string[]; premeetWords: string[]; nameWords: string[]; pressWords?: string[] } {
  const ex = (elements as { word_count_basis?: { excluded?: unknown } }).word_count_basis?.excluded
  const skip = new Set(Array.isArray(ex) ? ex.filter((n): n is number => typeof n === 'number') : [])
  const texts = sortedIlls(illustrations).filter((_, i) => !skip.has(i)).map((i) => i.alt ?? '')
  const pm = readPremeet(elements)
  const press = readListenRead(elements)
  return { meaningLemmas: meaningLemmas(texts), premeetWords: pm.words.map((w) => w.word.toLowerCase()), nameWords: [...new Set(pm.names.map((n) => n.trim().toLowerCase()))], ...(press ? { pressWords: press } : {}) }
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
      client.from('library_books').select('id,title,source,age_band,license,word_count,curation_metadata,illustrations').in('id', part),
      client.from('library_seed_catalog').select('imported_book_id,curation_meta').in('imported_book_id', part),
    ])
    if (bk.error || cat.error || !bk.data || !cat.data) throw new Error('책·카탈로그를 읽지 못했습니다.')
    for (const b of bk.data as BookRow[]) books.set(b.id, b)
    for (const c of cat.data as CatalogRow[]) if (!usage.get(c.imported_book_id)) usage.set(c.imported_book_id, c.curation_meta)
  }
  return ids.flatMap((id): StockBook[] => {
    const r = latest.get(id)!, b = books.get(id)
    if (!b) return []
    const meta = usageMetaOf(usage.get(id) ?? null, b) as Record<string, unknown> | null
    const lvl = Number(r.elements.level)
    const sw = (b.curation_metadata?.storyweaver as { level?: unknown } | undefined)?.level
    const swLevel = sw == null || sw === '' ? null : Number(sw)
    const wc = readWordCount(r.elements)
    const playUsage = readPlayUsage(meta)
    // 13차 결정(2026-12-24): 운영 재고의 권리(licenseOk)도 열리는 책 관문과 같은 openBookRightsOk — CC BY 또는 manual 자체 저작물.
    // 계약 판 11 — 읽어 줄 책·그림 산책 관문(파일 해시는 개발 발행 때 dev-release-server 가 본다)
    const open = evalOpenBook(r.elements, { license_ok: openBookRightsOk(b.source, b.license), age_band: b.age_band, illustrations: b.illustrations }, usageHasDevUse(playUsage))
    return [{
      bookId: id, title: b.title, island: Number.isInteger(lvl) && lvl >= 1 && lvl <= 6 ? lvl : null,
      status: r.status, release: bundleRelease(r.elements), ageBand: b.age_band, licenseOk: openBookRightsOk(b.source, b.license),
      narration: narrationStateOf(r.elements), usage: playUsage,
      seaStage: openSeaStage({ source: b.source ?? '', swLevel: Number.isInteger(swLevel) ? swLevel : null, sourceLevel: meta?.reading_level, storedStage: meta?.open_sea_stage, wordCount: wc ?? b.word_count }),
      wordCount: wc,
      open: { kind: open.kind, ok: open.ok, reasons: open.reasons },
      ...(open.kind === 'solo_read' ? { soloBands: readSoloReadLayer(r.elements)?.bands ?? [] } : {}),
      devGates: readDevGates(r.elements),
      ...readAloudMaterial(r.elements, b.illustrations),
    }]
  })
}

/**
 * 개발에서 열리는 책 목록(계약 판 9 §25) — 조건 넷(아이용·권리 · 또렷한 벌 모든 문장 · 개발 쓰임 판정 · 승인 또는 개발 발행 표시)을 모두 채운 책.
 * 앱은 이 목록을 개발 환경에서만 쓴다(운영은 운영 관문·isReadableRelease 그대로). 읽기만.
 * 계약 판 10 §27(2026-12-21 저녁 보완): 글 없는 책은 낭독 조건 없이 나머지 셋으로 「그림 산책」(kind picture_walk)으로 연다 — 읽어 주기 책이 아니다.
 * 계약 판 11(2026-12-22 오전 보완 — 관문): 개발 열림 = 읽어 줄 책 관문(조건 일곱) 또는 그림 산책 관문을 통과하고 그 관문으로 개발 발행(dev_gates)된 책.
 *   이끎 관문은 따로다 — 이끎 없는 책도 읽어 줄 책으로 열린다. 운영 열림(승인 + 조건 넷)은 그대로.
 */
export async function loadDevOpenBooks(client = createAdminClient() as unknown as SupabaseClient): Promise<DevOpenBook[]> {
  return devOpenOf(await loadStockBooks(client))
}
