// apps/web/src/app/kids/_data/guide-server.ts
// 이끎 꾸러미를 아이 화면으로 읽는 서버 한 곳(PLAY_APP_MASTER_DESIGN §6).
// 운영: 승인된 꾸러미만. 개발: 환경이 개발이고 자녀가 PLAY_DEV_GUIDE_CHILD_IDS 에 있을 때만 「AI 검수까지 끝난 draft」를 더한다.
// 계약 판 1 §4: elements.release='dev' 는 개발 환경에서만 읽힌다(dev-release.ts). 앱은 거기에 「테스트 자녀」 조건을 더한다.
// 표시가 붙은 꾸러미가 아직 없어(2026-12-15 DB 0권) 그 사이에는 「AI 검수까지 끝난 draft」(isDevReviewedDraft)도 같은 조건으로 읽는다 — 표시가 생기면 없앨 것.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { PlayGuidePack } from '@/lib/play-factory/guide-pack'
import { toGuideView, type GuideView } from '@/lib/play-content/guide-view'
import { createAdminClient } from '@/lib/supabase/admin'
import { bundleRelease, currentReleaseEnv, isReadableRelease } from '@/lib/play-factory/dev-release'

export interface GuideBookPage { image: string; imageAlt: string; text: string; audio: string | null }
export interface GuideBook {
  id: string
  title: string
  revision: number
  level: number
  pages: GuideBookPage[]
  /** 낭독이 한 쪽이라도 없으면 참 — 듣기·따라 읽기 방식은 막는다(기기 음성으로 대신 읽지 않는다) */
  narrationMissing: boolean
  /** 개발 발행으로만 읽힌 책 */
  devOnly: boolean
  guide: GuideView | null
}

/** 개발 발행 가지가 열려 있는가 — 운영 빌드·운영 배포에서는 늘 거짓(테스트로 고정). */
export function devGuideBranchOpen(childId: string, env: Record<string, string | undefined> = process.env): boolean {
  if (env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production' || env.NEXT_PUBLIC_VERCEL_ENV === 'production') return false
  const ids = (env.PLAY_DEV_GUIDE_CHILD_IDS ?? '').split(',').map(id => id.trim()).filter(Boolean)
  return ids.includes(childId)
}

/** AI 검수(english·fact·tone_safety 승인)와 쪽 주석 확정(AI 포함)이 끝난 draft. */
export function isDevReviewedDraft(guide: PlayGuidePack | null | undefined, revision: number): boolean {
  if (!guide?.loop) return false
  const approved = new Set((guide.reviews ?? []).filter(review => review.decision === 'approved' && (guide.contentRevision === undefined || review.revision === guide.contentRevision || review.revision === revision)).map(review => review.role))
  const notesOk = !!guide.page_notes?.confirmed_kind || !!guide.page_notes?.confirmed_by
  return approved.has('english') && approved.has('fact') && approved.has('tone_safety') && notesOk
}

/** 이 자녀에게 이 꾸러미를 읽혀도 되는가 — 운영: release prod + approved. 개발 가지: release dev 또는 AI 검수 draft. */
export function guideReadable(row: { status: string; revision: number; elements: { guide?: PlayGuidePack } & Record<string, unknown> }, childId: string, env: Record<string, string | undefined> = process.env): { ok: boolean; devOnly: boolean } {
  const release = bundleRelease(row.elements)
  if (!isReadableRelease(release, currentReleaseEnv(env.NODE_ENV))) return { ok: false, devOnly: false }
  if (row.status === 'approved' && release === 'prod') return { ok: true, devOnly: false }
  if (!devGuideBranchOpen(childId, env)) return { ok: false, devOnly: true }
  return { ok: release === 'dev' || (row.status === 'draft' && isDevReviewedDraft(row.elements.guide, row.revision)), devOnly: true }
}

interface BundleRow { book_id: string; status: string; revision: number; elements: { release?: unknown; level?: unknown; guide?: PlayGuidePack; narration?: { page: number; audio: string }[]; page_words?: { page: number; text: string }[] } }
interface BookRow { id: string; title: string; illustrations: { url?: string; alt?: string; idx?: number }[] | null }

export function bundleToGuideBook(row: BundleRow, book: BookRow, devOnly: boolean): GuideBook | null {
  const level = Number(row.elements.level)
  if (!Number.isInteger(level) || level < 1 || level > 6) return null
  const ills = [...(book.illustrations ?? [])].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0)).filter(ill => typeof ill.url === 'string')
  if (!ills.length) return null
  const narration = new Map((row.elements.narration ?? []).map(item => [item.page, item.audio]))
  const words = new Map((row.elements.page_words ?? []).map(item => [item.page, item.text]))
  // 쪽 글: 꾸러미의 쪽 글이 있으면 그것, 없으면 원작 쪽 글(StoryWeaver 삽화 alt = 그 쪽 본문).
  const pages = ills.map((ill, i) => ({ image: ill.url!, imageAlt: ill.alt?.trim() || `${book.title} ${i + 1}쪽`, text: words.get(i + 1) ?? ill.alt?.trim() ?? '', audio: narration.get(i + 1) ?? null }))
  const guide = row.elements.guide ? toGuideView(row.book_id, row.revision, row.elements.guide, pages.length) : null
  return { id: row.book_id, title: book.title, revision: row.revision, level, pages, narrationMissing: pages.some(page => !page.audio), devOnly, guide }
}

async function readRows(db: SupabaseClient, statuses: string[]): Promise<{ bundles: BundleRow[]; books: Map<string, BookRow> }> {
  const bundles = await db.from('play_book_bundles').select('book_id,status,revision,elements').in('status', statuses).order('book_id').order('revision', { ascending: false }).limit(2000)
  if (bundles.error || !Array.isArray(bundles.data)) return { bundles: [], books: new Map() }
  const latest = new Map<string, BundleRow>()
  for (const row of bundles.data as BundleRow[]) if (!latest.has(row.book_id)) latest.set(row.book_id, row)
  const ids = [...latest.keys()]
  if (!ids.length) return { bundles: [], books: new Map() }
  const books = await db.from('library_books').select('id,title,illustrations').in('id', ids)
  if (books.error || !Array.isArray(books.data)) return { bundles: [], books: new Map() }
  return { bundles: [...latest.values()], books: new Map((books.data as BookRow[]).map(book => [book.id, book])) }
}

/** 서버 전용: 정답이 든 원본 꾸러미(판정·한 줄용). 아이 화면으로 내보내지 않는다. */
export async function loadGuidePack(bookId: string, childId: string): Promise<{ pack: PlayGuidePack; revision: number; title: string } | null> {
  const db = createAdminClient() as unknown as SupabaseClient
  const dev = devGuideBranchOpen(childId)
  const { bundles, books } = await readRows(db, dev ? ['approved', 'draft'] : ['approved'])
  const row = bundles.find(item => item.book_id === bookId)
  if (!row?.elements.guide) return null
  if (!guideReadable(row, childId).ok) return null
  return { pack: row.elements.guide, revision: row.revision, title: books.get(bookId)?.title ?? '' }
}

/** 이끎이 붙은 책 목록(아이 화면 값 — 정답 없음). */
export async function loadGuideBooks(childId: string): Promise<GuideBook[]> {
  try {
    const db = createAdminClient() as unknown as SupabaseClient
    const dev = devGuideBranchOpen(childId)
    const { bundles, books } = await readRows(db, dev ? ['approved', 'draft'] : ['approved'])
    return bundles.flatMap(row => {
      const book = books.get(row.book_id)
      if (!book || !row.elements.guide) return []
      const { ok, devOnly } = guideReadable(row, childId)
      if (!ok) return []
      const view = bundleToGuideBook(row, book, devOnly)
      // 운영: 낭독이 없는 책은 섬 1~2 아이에게 나오지 않는다(설계 §3) — 개발 발행은 소리 없음 표시로만 읽힌다.
      if (!view?.guide || (!devOnly && view.narrationMissing && view.level <= 2)) return []
      return [view]
    })
  } catch { return [] }
}
