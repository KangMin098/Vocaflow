// apps/web/src/app/kids/_data/guide-server.ts
// 이끎 꾸러미를 아이 화면으로 읽는 서버 한 곳(PLAY_APP_MASTER_DESIGN §6).
// 운영: 승인된 꾸러미만. 개발: 환경이 개발이고 자녀가 PLAY_DEV_GUIDE_CHILD_IDS 에 있을 때만 「AI 검수까지 끝난 draft」를 더한다.
// 계약 판 1 §4: elements.release='dev' 는 개발 환경에서만 읽힌다(dev-release.ts). 앱은 거기에 「테스트 자녀」 조건을 더한다.
// 표시가 붙은 꾸러미가 아직 없어(2026-12-15 DB 0권) 그 사이에는 「AI 검수까지 끝난 draft」(isDevReviewedDraft)도 같은 조건으로 읽는다 — 표시가 생기면 없앨 것.
import 'server-only'
import { reviewedStoryImage } from '@/lib/play-content/reviewed-story-art'
import { animeIllustrations } from '@/lib/play-content/story-anime'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { PlayGuidePack } from '@/lib/play-factory/guide-pack'
import { toGuideView, type GuideView } from '@/lib/play-content/guide-view'
import { readPremeet } from '@/lib/play-factory/story-words'
import { planStoryMeet, sceneChoices, STORY_MEET, type StoryMeetWord } from '@/lib/play-content/story-meet'
import { bookCoverage } from '@/lib/play-content/book-reads'
import { wordClipSrc } from '@/lib/play-content/voice'
import { listenVoiceSet, readNarrationV2 } from '@/lib/play-content/narration'
import { createAdminClient } from '@/lib/supabase/admin'
import { bundleRelease, currentReleaseEnv, isReadableRelease } from '@/lib/play-factory/dev-release'
import { productionAudioReadable } from '@/lib/play-factory/audio-provenance'
import { readDevGates } from '@/lib/play-factory/open-book-gate'

/** 두 벌 낭독의 한 클립(계약 판 2 §10) — 주소·해시·길이만 아이 쪽으로 */
export interface GuideVoiceClip { url: string; sha256: string; seconds: number }
/** 한 쪽의 한 문장: 처음 듣기 = story(없으면 clear), 눌러 다시 듣기·따라 읽기·받아쓰기 = clear 만 */
export interface GuideVoiceSentence { text: string; story: GuideVoiceClip | null; clear: GuideVoiceClip | null }
export interface GuideBookPage { image: string; imageAlt: string; text: string; audio: string | null; voice?: GuideVoiceSentence[] }
export interface GuideBook {
  cover?: string
  exploration?: import('@/lib/play-content/stem-view').StemView
  id: string
  title: string
  revision: number
  level: number
  pages: GuideBookPage[]
  /** 낭독이 한 쪽이라도 없으면 참 — 듣기·따라 읽기 방식은 막는다(기기 음성으로 대신 읽지 않는다) */
  narrationMissing: boolean
  /** 두 벌 낭독(narration_v2)이 실린 책 */
  twoVoice?: boolean
  /** 두 벌 낭독에서 clear 가 없는 문장이 하나라도 있으면 참 — 섬 1~2 아이에게 「듣기」로 열지 않는다(계약 §12) */
  clearMissing?: boolean
  /** 개발 발행으로만 읽힌 책 */
  devOnly: boolean
  guide: GuideView | null
  /** 책 앞 미리 만나기(계약 판 3 elements.premeet). 장면 그림은 낱말이 처음 나오는 쪽 그림. 없으면 빈 목록. */
  meet: StoryMeetWord[]
  /** 책 앞에 따로 소개하는 사람·장소 이름(판 3 premeet.names) — 낱말 수에 넣지 않는다. 없으면 빈 목록. */
  names: string[]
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
  // 소리 길 결정(audio-provenance.ts) — 운영 환경은 Gemini · 출처 모름 소리가 든 꾸러미를 읽히지 않는다. 개발 · 시험은 그대로.
  if (!productionAudioReadable(row.elements, env.NODE_ENV)) return { ok: false, devOnly: false }
  if (row.status === 'approved' && release === 'prod') return { ok: true, devOnly: false }
  if (!devGuideBranchOpen(childId, env)) return { ok: false, devOnly: true }
  // 계약 판 11 — 개발 발행이 이끎 관문을 통과한 것일 때만(dev_gates 에 'guide', 칸 없는 옛 발행 = 이끎 관문). 읽어 줄 책·그림 산책만 통과한 발행은 이끎이 아니다.
  // 이끎 관문을 통과하지 않은 개발 발행(dev_gates 에 'guide' 없음)은 검수된 draft 길로도 열지 않는다.
  const guideGate = readDevGates(row.elements).includes('guide')
  if (release === 'dev') return { ok: guideGate, devOnly: true }
  return { ok: row.status === 'draft' && isDevReviewedDraft(row.elements.guide, row.revision), devOnly: true }
}

interface BundleRow { book_id: string; status: string; revision: number; elements: { release?: unknown; level?: unknown; guide?: PlayGuidePack; narration?: { page: number; audio: string }[]; page_words?: { page: number; text: string }[] } }
interface BookRow { cover_image_url?: string | null; id: string; title: string; illustrations: { url?: string; alt?: string; idx?: number }[] | null; stem?: unknown }

export function bundleToGuideBook(row: BundleRow, book: BookRow, devOnly: boolean): GuideBook | null {
  const level = Number(row.elements.level)
  if (!Number.isInteger(level) || level < 1 || level > 6) return null
  const sorted = [...(book.illustrations ?? [])].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
  const v2 = readNarrationV2(row.elements)
  // 오늘의 책과 같은 연출표 순번. 그림 주소 누락으로 뒷쪽 소리가 한 칸씩 밀리지 않게 한다.
  const ills = v2 ? sorted.filter(ill => ill.alt?.trim()) : sorted
  if (!ills.length || ills.some(ill => !ill.url?.trim())) return null
  const narration = new Map((row.elements.narration ?? []).map(item => [item.page, item.audio]))
  const words = new Map((row.elements.page_words ?? []).map(item => [item.page, item.text]))
  // 쪽 글: 꾸러미의 쪽 글이 있으면 그것, 없으면 원작 쪽 글(StoryWeaver 삽화 alt = 그 쪽 본문).
  // 두 벌 낭독: 쪽마다 문장 목록. 해시·길이가 없는 클립은 readNarrationV2 가 버린다.
  const clip = (c: { url: string; sha256: string; seconds: number } | undefined): GuideVoiceClip | null => c && /^https?:\/\//.test(c.url) ? { url: c.url, sha256: c.sha256.toLowerCase(), seconds: c.seconds } : null
  // 계약 판 9 §25: 이야기 벌이 모든 문장에 없으면 듣기도 또렷한 벌(한 책 안에서 두 목소리를 섞지 않는다).
  const storyOk = listenVoiceSet(row.elements) !== 'clear'
  const voiceOf = (page: number): GuideVoiceSentence[] | undefined => {
    const list = v2?.sentences.filter(s => s.page === page).map(s => ({ text: s.text, story: storyOk ? clip(s.story) : null, clear: clip(s.clear) }))
    return list && list.length ? list : undefined
  }
  const pages = ills.map((ill, i) => {
    const text = words.get(i + 1) ?? ill.alt?.trim() ?? ''
    const list = voiceOf(i + 1)
    const clean = (s: string) => s.trim().replace(/\s+/g, ' ')
    const voice = list && clean(list.map(v => v.text).join(' ')) === clean(text) ? list : undefined
    return { image: reviewedStoryImage(ill.url!, i, text), imageAlt: ill.alt?.trim() || `${book.title} ${i + 1}쪽`, text, audio: narration.get(i + 1) ?? null, ...(voice ? { voice } : {}) }
  })
  const voiced = (page: GuideBookPage) => page.voice ? page.voice.every(s => s.story || s.clear) : !!page.audio
  const twoVoice = !!v2?.sentences.length
  const guide = row.elements.guide ? toGuideView(row.book_id, row.revision, row.elements.guide, pages.length) : null
  return { id: row.book_id, title: book.title, ...(book.cover_image_url ? { cover: book.cover_image_url } : {}), revision: row.revision, level, pages, narrationMissing: !pages.every(voiced), ...(twoVoice ? { twoVoice, clearMissing: pages.some(page => !page.voice || page.voice.some(s => !s.clear)) } : {}), devOnly, guide, meet: premeetWords(row.elements, pages, guide?.island ?? 3), names: readPremeet(row.elements).names.slice(0, 6) }
}

/**
 * 계약 판 3 §6 → 미리 만나기 화면 값. 어드민이 관문 통과 낱말만 넣으므로 gatePassed. 그림은 쪽 그림(자른 장면이 생기기 전까지).
 * read_as 가 있으면 그 책 문장 속 클립(clips[1])만 쓴다. known(「내 단어」: 지금 아는 낱말 ∪ 한 번이라도 기억한 낱말)은 빼고, 상한(책당 8·섬 1~2 하루 8)을 건다.
 */
export function premeetWords(elements: unknown, pages: readonly { image: string }[], island: number, known: ReadonlySet<string> = new Set(), newToday = 0): StoryMeetWord[] {
  const words: StoryMeetWord[] = readPremeet(elements).words.flatMap(w => {
    const picture = pages[w.page - 1]?.image ?? null
    if (!picture) return []
    const sound = w.read_as ? wordClipSrc(w.clips?.[1]) : (wordClipSrc(w.clips?.[0]) ?? wordClipSrc(w.clips?.[1]))
    // 계약 판 5 §17 book_count(발행 책 권수, 선택) — 정수 0 이상만. 없으면 0(모름 → 복습에 올리지 않는다, STEM §3.4)
    const count = (w as { book_count?: unknown }).book_count
    const bookCount = typeof count === 'number' && Number.isInteger(count) && count >= 0 ? count : 0
    return [{ word: w.word, gatePassed: true, abstract: false, bookCount, sound, picture, scenePage: w.page - 1 }]
  })
  return planStoryMeet(words, known, newToday, island).meet
}

const BUNDLE_PAGE = 1000
const BUNDLE_PAGES = 20

type ShelfFailure = 'empty' | 'retry'

export async function readGuideRows(db: SupabaseClient, statuses: string[], failure: ShelfFailure = 'empty'): Promise<{ bundles: BundleRow[]; books: Map<string, BookRow> }> {
  // 꾸러미가 수백 권으로 늘어도 이끎(guide)이 붙은 것만 본문을 읽는다(2026-12-17: 496권 중 24권).
  // 1) 판 번호만 가볍게 끝까지 읽어 책마다 최신 판을 정하고 2) guide 가 있는 행의 본문을 읽어 최신 판과 같은 것만 남긴다
  //    — 최신 판에 guide 가 없으면 옛 판의 guide 로 되살리지 않는다(전과 같은 뜻).
  const unavailable = () => {
    if (failure === 'retry') throw new Error('책장을 불러오지 못했어요.')
    return { bundles: [], books: new Map<string, BookRow>() }
  }
  const newest = new Map<string, number>()
  for (let page = 0; ; page++) {
    if (page >= BUNDLE_PAGES) { console.warn('[guide] play_book_bundles 행이 읽기 한도를 넘었다', BUNDLE_PAGES * BUNDLE_PAGE); break }
    const heads = await db.from('play_book_bundles').select('book_id,revision').in('status', statuses).order('book_id').order('revision', { ascending: false }).range(page * BUNDLE_PAGE, page * BUNDLE_PAGE + BUNDLE_PAGE - 1)
    if (heads.error || !Array.isArray(heads.data)) return unavailable()
    for (const row of heads.data as { book_id: string; revision: number }[]) if (!newest.has(row.book_id)) newest.set(row.book_id, row.revision)
    if (heads.data.length < BUNDLE_PAGE) break
  }
  const latest = new Map<string, BundleRow>()
  for (let page = 0; ; page++) {
    if (page >= BUNDLE_PAGES) break
    const bundles = await db.from('play_book_bundles').select('book_id,status,revision,elements').in('status', statuses).not('elements->guide', 'is', null).order('book_id').order('revision', { ascending: false }).range(page * BUNDLE_PAGE, page * BUNDLE_PAGE + BUNDLE_PAGE - 1)
    if (bundles.error || !Array.isArray(bundles.data)) return unavailable()
    for (const row of bundles.data as BundleRow[]) if (newest.get(row.book_id) === row.revision && !latest.has(row.book_id)) latest.set(row.book_id, row)
    if (bundles.data.length < BUNDLE_PAGE) break
  }
  const ids = [...latest.keys()]
  if (!ids.length) return { bundles: [], books: new Map() }
  const books = statuses.includes('draft')
    ? await db.from('library_books').select('id,title,cover_image_url,illustrations,stem:curation_metadata->play_stem_unit').in('id', ids)
    : await db.from('library_books').select('id,title,cover_image_url,illustrations').in('id', ids)
  if (books.error || !Array.isArray(books.data)) return unavailable()
  return { bundles: [...latest.values()], books: new Map((books.data as BookRow[]).map(book => [book.id, { ...book, illustrations: book.illustrations ? animeIllustrations(book.id, book.illustrations, process.env.PLAY_FRIENDS === '1') : book.illustrations }])) }
}

/** 서버 전용: 정답이 든 원본 꾸러미(판정·한 줄용). 아이 화면으로 내보내지 않는다. */
export async function loadGuidePack(bookId: string, childId: string): Promise<{ pack: PlayGuidePack; revision: number; title: string; premeet: string[]; layers: Record<string, 'curriculum' | 'story'>; bookCounts: Record<string, number> } | null> {
  const db = createAdminClient() as unknown as SupabaseClient
  const dev = devGuideBranchOpen(childId)
  const { bundles, books } = await readGuideRows(db, dev ? ['approved', 'draft'] : ['approved'])
  const row = bundles.find(item => item.book_id === bookId)
  if (!row?.elements.guide) return null
  if (!guideReadable(row, childId).ok) return null
  return { pack: row.elements.guide, revision: row.revision, title: books.get(bookId)?.title ?? '', premeet: readPremeet(row.elements).words.map(word => word.word), layers: Object.fromEntries(readPremeet(row.elements).words.map(word => [word.word, word.layer])), bookCounts: Object.fromEntries(readPremeet(row.elements).words.flatMap(word => typeof word.book_count === 'number' ? [[word.word, word.book_count]] : [])) }
}

/** 장면으로 다시 만나기(S5) — 그림 낱말이 없는 미리 만난 낱말. 아이에게 가는 값(정답 없음). */
export interface MetScene { word: string; bookId: string; sound: string | null; images: [string, string] }

/**
 * 서버 전용: 낱말 → 책 의 장면 고르기 재료와 정답 자리(answer). 미리 만나기와 같은 보기(sceneChoices — 낱말이 처음 나오는 쪽 + 이웃 쪽).
 * 읽을 수 없는 책·쪽이 하나뿐인 책·꾸러미에 없는 낱말은 뺀다.
 */
export async function loadMetScenes(childId: string, wanted: ReadonlyMap<string, string>): Promise<(MetScene & { answer: 0 | 1 })[]> {
  if (!wanted.size) return []
  const db = createAdminClient() as unknown as SupabaseClient
  const { bundles, books } = await readGuideRows(db, devGuideBranchOpen(childId) ? ['approved', 'draft'] : ['approved'])
  return [...wanted].flatMap(([word, bookId]) => {
    const row = bundles.find(item => item.book_id === bookId), book = books.get(bookId)
    if (!row || !book || !guideReadable(row, childId).ok) return []
    const view = bundleToGuideBook(row, book, false)
    const w = readPremeet(row.elements).words.find(item => item.word === word)
    if (!view || !w) return []
    const page = w.page - 1, choices = sceneChoices(page, view.pages.length)
    if (!choices) return []
    const sound = w.read_as ? wordClipSrc(w.clips?.[1]) : (wordClipSrc(w.clips?.[0]) ?? wordClipSrc(w.clips?.[1]))
    return [{ word, bookId, sound, images: [view.pages[choices[0]].image, view.pages[choices[1]].image] as [string, string], answer: (choices[0] === page ? 0 : 1) as 0 | 1 }]
  })
}

/** 이끎이 붙은 책 목록(아이 화면 값 — 정답 없음). */
export async function loadGuideBooks(childId: string, now: Date = new Date(), trials?: Map<string, import('@/lib/play-factory/stem').ExplorationUnit>, failure: ShelfFailure = 'empty'): Promise<GuideBook[]> {
  try {
    const db = createAdminClient() as unknown as SupabaseClient
    const dev = devGuideBranchOpen(childId)
    const { bundles, books } = await readGuideRows(db, dev ? ['approved', 'draft'] : ['approved'], failure)
    const rawByBook = new Map<string, BundleRow>()
    const stem = dev && trials ? await import('./stem-view-server') : null
    const result = bundles.flatMap(row => {
      const book = books.get(row.book_id)
      if (!book || !row.elements.guide) return []
      rawByBook.set(row.book_id, row)
      const { ok, devOnly } = guideReadable(row, childId)
      if (!ok) return []
      const view = bundleToGuideBook(row, book, devOnly)
      // 운영: 낭독이 없는 책은 섬 1~2 아이에게 나오지 않는다(설계 §3) — 개발 발행은 소리 없음 표시로만 읽힌다.
      if (!view?.guide || (!devOnly && view.narrationMissing && view.level <= 2)) return []
      if (stem && trials && book.stem && view.pages.length === book.illustrations?.length) {
        const unit = stem.reviewedTrial({ play_stem_unit: book.stem }, book.id, view.pages.length, dev)
        // 같은 그림책을 여러 섬에서 다르게 읽는다. 검수 자료는 서버에만 두고,
        // 아이에게 보낼 탐험은 현재 교육과정의 섬으로 다시 고른다.
        if (unit) trials.set(book.id, unit)
      }
      return [view]
    })
    return await withoutKnownMeet(result, childId, rawByBook, now)
  } catch {
    if (failure === 'retry') throw new Error('책장을 불러오지 못했어요.')
    return []
  }
}

/**
 * 아이에 맞추기(STEM §3.4 · 모토 §8.3): 미리 만나기에서 「내 단어」를 빼고, 오늘의 책 순서를 정한다(orderGuideBooks).
 * 책이 둘 이상이거나 미리 만날 낱말이 있을 때만 성장 기록을 읽는다. 못 읽으면 지금 순서·재료 그대로.
 */
async function withoutKnownMeet(books: GuideBook[], childId: string, raw: Map<string, BundleRow>, now: Date): Promise<GuideBook[]> {
  if (books.length < 2 && !books.some(book => book.meet.length)) return books
  const { loadPlayGrowth } = await import('./word-memory-server')
  const growth = await loadPlayGrowth(childId, now).catch(() => null)
  if (!growth) return books
  const known = new Set([...(growth.knownWords ?? []), ...(growth.learnedWords ?? [])].map(word => word.toLowerCase()))
  const newToday = growth.newToday ?? 0
  const fitted = books.map(book => (book.meet.length && raw.has(book.id) ? { ...book, meet: premeetWords(raw.get(book.id)!.elements, book.pages, book.guide?.island ?? 3, known, newToday) } : book))
  const newCounts = new Map(books.map(book => [book.id, raw.has(book.id) ? readPremeet(raw.get(book.id)!.elements).words.filter(word => !known.has(word.word)).length : 0]))
  return orderGuideBooks(fitted, { known, newToday, newCounts, now })
}

/**
 * 오늘의 책 순서(안정 정렬):
 * D3 — 책의 새 낱말(모르는 미리 만날 낱말)이 오늘 남은 몫(하루 상한 − newToday)에 들어가는 책 먼저. 넘는 책은 뒤로(내일 몫).
 * D4 — 섬 3부터: 아는 낱말(내 단어 ∪ 그 책에서 미리 만날 낱말)로 덮는 비율(bookCoverage, 기능어 제외)이 높은 책 먼저. 95% 를 넘는 책이 앞.
 *      섬 1~2 는 낱말 비율 기준을 쓰지 않는다(모토 §8.3 보완) — 지금 순서 그대로.
 */
export function orderGuideBooks(books: readonly GuideBook[], input: { known: ReadonlySet<string>; newToday: number; newCounts: ReadonlyMap<string, number>; now: Date }): GuideBook[] {
  const scored = books.map((book, index) => {
    const island = book.guide?.island ?? 3
    const room = (island <= 2 ? STORY_MEET.dailyNewCapEarly : STORY_MEET.dailyNewCap) - Math.max(0, input.newToday)
    const fits = (input.newCounts.get(book.id) ?? 0) <= Math.max(0, room)
    const coverage = island <= 2 ? 0 : bookCoverage({ pages: book.pages.map(page => ({ ...page, audio: page.audio ?? '' })) }, [...input.known, ...book.meet.map(word => word.word)], input.now)
    return { book, index, fits, coverage }
  })
  return scored.sort((a, b) => Number(b.fits) - Number(a.fits) || b.coverage - a.coverage || a.index - b.index).map(item => item.book)
}
