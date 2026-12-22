// apps/web/src/lib/play-content/today-book-shelf.ts
/**
 * 승인된 책 꾸러미(play_book_bundles) → 오늘의 책(TodayBook). 순수 함수 — 서버 읽기는 app/kids/_data/today-book-server.ts.
 * 받는 조건(§6·§8): 꾸러미 status='approved', elements.level(섬 1~6), 오늘의 책 재료(낭독 소리·쪽별 글·내용 질문 3개)가 모두 있고
 * 쪽마다 삽화(library_books.illustrations)가 있을 것. 하나라도 없으면 그 책은 오늘의 책 후보가 아니다(재고 패널에 부족으로 보인다).
 * 섬 1~2 의 「그림으로 이해되는 책」 표시는 elements.picture_led === true(큐레이터 표시, DB 변경 없음).
 */
import { bundleMaterials, checkWordlessLayer, readSeries, readWordCount, type PlayBookBundleElements } from '@/lib/play-factory/book-bundle'
import spreads from './biryani-spreads.json'
import { listenVoiceSet, readNarrationV2 } from './narration'
import { materialReadiness } from './motto'
import { readPremeetSplit } from '@/lib/play-factory/premeet-split'
import type { ReaderClip, TodayBook } from './book-reads'

export interface ShelfBundleRow {
  book_id: string
  revision?: number
  status: string
  /** word_count·series·narration_sets 는 계약 판 8·9 선택 칸 — 읽기는 readWordCount·readSeries·readNarrationSets(꼴이 맞지 않으면 없는 것). */
  elements: Partial<PlayBookBundleElements> & { picture_led?: unknown; word_count?: unknown; series?: unknown; narration_sets?: unknown }
}
export interface ShelfBook {
  cover_image_url?: string | null
  id: string
  title: string
  author?: string | null
  illustrations: { url?: string; alt?: string; idx?: number }[]
}

/**
 * 개발에서 열리는 책(계약 판 9 §27 loadDevOpenBooks — 승인 또는 release:'dev' 꾸러미) id. 개발 환경의 서버만 채운다(운영·시험은 비어 있다).
 * 이 책들은 승인 전 꾸러미(release:'dev')여도 오늘의 책 후보가 된다 — 다른 재료 조건은 그대로.
 */
export interface ShelfOptions { devOpen?: ReadonlySet<string> }

/** 꾸러미 하나 → 오늘의 책. 조건을 못 채우면 null. */
export function bundleToTodayBook(row: ShelfBundleRow, book: ShelfBook | undefined, options: ShelfOptions = {}): TodayBook | null {
  if ((row.status !== 'approved' && !options.devOpen?.has(row.book_id)) || !book || book.id !== row.book_id) return null
  const e = row.elements ?? {}
  const level = e.level
  if (!Number.isInteger(level) || level! < 1 || level! > 6) return null
  if (!materialReadiness(bundleMaterials(e)).today) return null
  const sorted = [...(book.illustrations ?? [])].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
  // V2 연출표는 글 없는 삽화를 빼고 낭독 쪽을 매긴다. 기존 판은 원서 순번 그대로다.
  const v2 = readNarrationV2(e)
  let ills = v2 ? sorted.filter(ill => ill.alt?.trim()) : sorted
  if (v2 && e.wordless) {
    if (checkWordlessLayer(e.wordless, { pageCount: sorted.length, bookTexts: sorted.map(i => i.alt ?? '') }).length) return null
    // 글 없는 원서는 검수된 장면 설명만 읽는다. 표지·로고가 낭독 쪽을 밀지 않게 한다.
    ills = e.wordless.scenes.map(s => ({ ...sorted[s.illustration], alt: s.describe_en }))
    if (ills.length !== e.page_words?.length || ills.some((ill, i) =>
      e.page_words?.find(p => p.page === i + 1)?.text !== ill.alt)) return null
  } else if (v2 && book.id === spreads.bookId) {
    // 이 판은 표지 뒤 글과 맞은편 그림이 한 장면이다. 다른 판에는 적용하지 않는다.
    if (sorted.length !== spreads.files.length || sorted.some((ill, i) =>
      ill.url?.split('/').pop() !== spreads.files[i] || !!ill.alt?.trim() !== (i === 0 || i % 2 === 1))) return null
    ills = ills.map((ill, i) => i === 0 ? ill : { ...ill, url: sorted[i * 2].url })
  }
  const clip = (c?: ReaderClip) => c && /^https?:\/\//.test(c.url) && Number.isFinite(c.seconds)
    ? { url: c.url, sha256: c.sha256, seconds: c.seconds } : null
  // 계약 판 9 §25: 이야기 벌이 모든 문장에 없으면 듣기도 또렷한 벌 — 한 책 안에서 두 목소리를 섞지 않는다.
  const storyOk = listenVoiceSet(e) !== 'clear'
  const narration = new Map((e.narration ?? []).map(item => [item.page, item.audio]))
  const pages = [...(e.page_words ?? [])].sort((a, b) => a.page - b.page).map(item => {
    const ill = ills[item.page - 1]
    const audio = narration.get(item.page)
    if (!ill?.url || !audio) return null
    const voice = v2?.sentences.filter(s => s.page === item.page).map(s => ({ text: s.text, story: storyOk ? clip(s.story) : null, clear: clip(s.clear) }))
    // 문장 내용이 다르거나 누락된 낭독을 이어 붙여 다른 본문을 들려주지 않는다.
    const clean = (text: string) => text.trim().replace(/\s+/g, ' ')
    const complete = voice?.length && voice.every(v => v.story || v.clear) &&
      clean(voice.map(v => v.text).join(' ')) === clean(item.text)
    return { image: ill.url, imageAlt: ill.alt?.trim() || `${book.title} ${item.page}쪽`, text: item.text, audio, ...(complete ? { voice } : {}) }
  })
  if (!pages.length || pages.some(page => !page)) return null
  if (level! <= 2 && v2?.sentences.length && pages.some(page => !page?.voice || page.voice.some(s => !s.clear))) return null
  const wordCount = readWordCount(e)
  const series = readSeries(e)
  const premeet = readPremeetSplit(e).words.map(word => word.word).filter(Boolean).slice(0, 20)
  return {
    id: row.book_id,
    revision: row.revision ?? 1,
    title: book.title,
    level: level!,
    cover: book.cover_image_url || pages[0]!.image,
    pages: pages as TodayBook['pages'],
    questions: e.motto_questions!,
    ...(e.guardian ? { guardian: e.guardian } : {}),
    ...(e.picture_led === true ? { pictureLed: true } : {}),
    ...(wordCount !== null && wordCount <= 100000 ? { wordCount } : {}),
    ...(series && series.id.length <= 120 ? { series: { id: series.id, order: series.order } } : {}),
    ...(typeof book.author === 'string' && book.author.trim() ? { author: book.author.trim() } : {}),
    ...(premeet.length ? { premeet } : {}),
  }
}

/**
 * 개발에서 열리는 책의 승인 전 최신 개정 행을 승인 행 앞에 둔다 — 열림 판정(loadDevOpenBooks)이 본 개정과 같은 판을 쓰게.
 * devRows 가운데 devOpen 에 없는 책·승인 개정보다 옛 행은 버린다. 같은 책의 최신 개정만(개정 번호가 큰 것).
 */
export function withDevOpenRows(rows: readonly ShelfBundleRow[], devRows: readonly ShelfBundleRow[], devOpen: ReadonlySet<string>): ShelfBundleRow[] {
  // 승인 개정보다 옛 개발 행은 쓰지 않는다(승인 판이 더 새것이면 그것이 최신).
  const approvedRevision = new Map<string, number>()
  for (const row of rows) if (row.status === 'approved') approvedRevision.set(row.book_id, Math.max(approvedRevision.get(row.book_id) ?? 0, row.revision ?? 1))
  const latest = new Map<string, ShelfBundleRow>()
  for (const row of devRows) {
    if (!devOpen.has(row.book_id) || (row.revision ?? 1) <= (approvedRevision.get(row.book_id) ?? 0)) continue
    const current = latest.get(row.book_id)
    if (!current || (row.revision ?? 1) > (current.revision ?? 1)) latest.set(row.book_id, row)
  }
  return [...latest.values(), ...rows]
}

/** 꾸러미 목록 → 오늘의 책 목록. 같은 책은 처음 것(호출 쪽이 최신 개정 먼저 정렬)만. */
export function todayBookShelf(rows: readonly ShelfBundleRow[], books: readonly ShelfBook[], options: ShelfOptions = {}): TodayBook[] {
  const byId = new Map(books.map(book => [book.id, book]))
  const seen = new Set<string>()
  const out: TodayBook[] = []
  for (const row of rows) {
    if (seen.has(row.book_id)) continue
    const book = bundleToTodayBook(row, byId.get(row.book_id), options)
    // 승인 전(개발 열림) 행이 재료 부족으로 빠지면 그 책의 승인 행으로 지금처럼 이어 본다. 승인 행은 앞과 같이 처음 것만.
    if (book || row.status === 'approved') seen.add(row.book_id)
    if (book) out.push(book)
  }
  return out
}
