// apps/web/src/lib/play-factory/book-workbench-server.ts
//
// 책 작업대(/admin/play/curation?tab=books) 서버 조회 — 읽기만 한다.
//   listWorkbenchBooks : 은행 그림책(원천 목록 book-sources.ts — StoryWeaver·Book Dash·GDL·Bloom·Room to Read·
//                        아이 판정된 Gutenberg 그림책 …)마다 책 단위 큐레이션 판정(book-curation.ts) + 판·꾸러미 상태
//   openWorkbenchBook  : 책 한 권의 쪽(보관 삽화·원문 글), 유닛별 맞춤, 쪽마다 가리킬 낱말 후보, 판 초안
// 저장은 기존 판 경로(POST /api/admin/play/shelf submit_edition)만 쓴다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { UNIT_WORDS } from '@/app/kids/_data/content-words'
import { createAdminClient } from '@/lib/supabase/admin'
import type { PlayEditionArtifact, PlayEditionKind } from '@vocaflow/library-pipeline/story'

import { reviewBookForPlay, type BookCurationReview } from './book-curation'
import { bookSourceOf } from './book-sources'
import { PICTURE_BOOK_FILTER } from './book-sources-server'
import { loadBookFit, playAllowedWords, playUnitIds } from './book-shelf-server'
import { draftEdition, pointCandidates } from './book-workbench'

type Ill = { url?: string; alt?: string; idx?: number }
interface SwMeta { level?: string | null; emergent?: boolean | null; publisher?: string | null; categories?: string[] | null }

const BOOK_COLUMNS = 'id,title,source,status,license,age_band,book_v_level,illustrations,sw:curation_metadata->storyweaver'

const STATUS_RANK: Record<string, number> = { approved: 5, in_review: 4, draft: 3, rejected: 2, retired: 1 }

function orderedPages(ills: unknown): { illustration: number; image: string; text: string }[] {
  const list = Array.isArray(ills) ? (ills as Ill[]) : []
  return list
    .map((i, pos) => ({ illustration: typeof i.idx === 'number' ? i.idx : pos, image: i.url ?? '', text: i.alt ?? '' }))
    .sort((a, b) => a.illustration - b.illustration)
}

function reviewOf(row: Record<string, unknown>, pages: { image: string; text: string }[]): BookCurationReview {
  const sw = (row.sw ?? {}) as SwMeta
  return reviewBookForPlay({
    title: String(row.title ?? ''),
    source: typeof row.source === 'string' ? row.source : null,
    pageImages: pages.filter(p => p.image).length,
    license: (row.license as string | null) ?? null,
    ageBand: (row.age_band as string | null) ?? null,
    vLevel: typeof row.book_v_level === 'number' ? row.book_v_level : null,
    publisher: sw.publisher ?? null,
    swLevel: sw.level ?? null,
    emergent: sw.emergent === true,
    categories: sw.categories ?? [],
    pageTexts: pages.map(p => p.text),
  })
}

export interface WorkbenchBook {
  id: string
  title: string
  source: string
  sourceName: string
  status: string
  vLevel: number | null
  ageBand: string | null
  swLevel: string | null
  emergent: boolean
  publisher: string | null
  pageCount: number
  review: BookCurationReview
  edition: string | null
  bundle: string | null
}

const best = (rows: { book_id: unknown; status: unknown }[] | null) => {
  const out = new Map<string, string>()
  for (const r of rows ?? []) {
    const k = String(r.book_id), s = String(r.status), prev = out.get(k)
    if (!prev || (STATUS_RANK[s] ?? 0) > (STATUS_RANK[prev] ?? 0)) out.set(k, s)
  }
  return out
}

export async function listWorkbenchBooks(client = createAdminClient() as unknown as SupabaseClient): Promise<WorkbenchBook[]> {
  const [books, editions, bundles] = await Promise.all([
    // 그림책 원천 전부 + Gutenberg 는 아이 판정·그림책 표시된 책만(성인 고전이 섞이지 않게).
    client.from('library_books').select(BOOK_COLUMNS).or(PICTURE_BOOK_FILTER).in('status', ['published', 'ready']).limit(1000),
    client.from('play_book_editions').select('book_id,status').limit(2000),
    client.from('play_book_bundles').select('book_id,status').limit(2000),
  ])
  if (books.error || !books.data) throw new Error(`은행 그림책을 읽지 못했습니다: ${books.error?.message ?? 'no data'}`)
  if (editions.error) throw new Error(`Play 판을 읽지 못했습니다: ${editions.error.message}`)
  if (bundles.error) throw new Error(`책 꾸러미를 읽지 못했습니다: ${bundles.error.message}`)
  const ed = best(editions.data as never), bu = best(bundles.data as never)
  const order: Record<string, number> = { proceed: 0, check: 1, exclude: 2 }
  return (books.data as Record<string, unknown>[]).map(row => {
    const pages = orderedPages(row.illustrations)
    const sw = (row.sw ?? {}) as SwMeta
    const id = String(row.id)
    return {
      id, title: String(row.title ?? ''), status: String(row.status ?? ''),
      source: String(row.source ?? ''), sourceName: bookSourceOf(String(row.source ?? ''))?.name ?? String(row.source ?? ''),
      vLevel: typeof row.book_v_level === 'number' ? row.book_v_level : null,
      ageBand: (row.age_band as string | null) ?? null,
      swLevel: sw.level ?? null, emergent: sw.emergent === true, publisher: sw.publisher ?? null,
      pageCount: pages.length,
      review: reviewOf(row, pages),
      edition: ed.get(id) ?? null, bundle: bu.get(id) ?? null,
    }
  }).sort((a, b) => order[a.review.verdict] - order[b.review.verdict] || Number(!!a.review.blocker) - Number(!!b.review.blocker) || (a.vLevel ?? 9) - (b.vLevel ?? 9) || a.title.localeCompare(b.title))
}

export interface WorkbenchBookDetail {
  id: string
  title: string
  sourceName: string
  status: string
  license: string | null
  ageBand: string | null
  review: BookCurationReview
  fits: { unit: string; knownRatio: number; unitHits: string[]; recommend: string }[]
  unit: string
  kind: PlayEditionKind
  pages: { illustration: number; image: string; text: string; candidates: string[]; learning: boolean }[]
  draft: PlayEditionArtifact
}

/** 초안 문장에 쓰는 틀 낱말 — 허용 집합을 셀 때 함께 넣어 검사와 같은 판정을 받게 한다. */
const TEMPLATE_WORDS = ['where', 'is', 'the', 'i', 'see', 'a', 'and']

export async function openWorkbenchBook(bookId: string, unitHint: string | null, client = createAdminClient() as unknown as SupabaseClient): Promise<WorkbenchBookDetail> {
  const { data: row, error } = await client.from('library_books').select(BOOK_COLUMNS).eq('id', bookId).single()
  if (error || !row) throw new Error('책을 찾지 못했습니다.')
  const pages = orderedPages((row as Record<string, unknown>).illustrations)
  const review = reviewOf(row as Record<string, unknown>, pages)
  const units = playUnitIds()
  const fits = await Promise.all(units.map(async unit => {
    const fit = await loadBookFit(bookId, unit, client)
    return { unit, knownRatio: fit.knownRatio, unitHits: fit.unitHits, recommend: fit.recommend }
  }))
  const unit = unitHint && (units as string[]).includes(unitHint)
    ? unitHint
    : [...fits].sort((a, b) => b.unitHits.length - a.unitHits.length)[0]?.unit ?? units[0]
  const allowed = await playAllowedWords([...pages.map(p => p.text), ...TEMPLATE_WORDS], client)
  const unitWords = UNIT_WORDS[unit as keyof typeof UNIT_WORDS] ?? []
  const withCandidates = pages.map((p, i) => ({ ...p, candidates: pointCandidates(p.text, allowed, unitWords), learning: review.learningPages.includes(i) }))
  const kind: PlayEditionKind = review.plan === 'picture_walk' ? 'picture_walk' : 'play_edition'
  // 책 속 학습 쪽(만들기·사실 상자)은 판 쪽이 아니라 꾸러미 「해 보기」 재료다.
  const draft = draftEdition({ bookId, title: String(row.title ?? ''), unit, kind, pages: withCandidates.filter(p => !p.learning) })
  return {
    id: bookId, title: String(row.title ?? ''), status: String(row.status ?? ''),
    sourceName: bookSourceOf(String((row as Record<string, unknown>).source ?? ''))?.name ?? String((row as Record<string, unknown>).source ?? ''),
    license: (row.license as string | null) ?? null, ageBand: (row.age_band as string | null) ?? null,
    review, fits, unit, kind, pages: withCandidates, draft,
  }
}
