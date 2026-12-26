// apps/web/src/lib/play-content/picture-walk.ts
/**
 * 그림 산책(계약 판 10 §27 kind 'picture_walk') — 글 없는 그림책을 낭독 없이 연다. 순수 함수.
 * 쪽마다 핍이 그림 속 한 가지를 가리키고, 그 낱말이 섬 1~2 낱말이면 낱말 클립(`word/<w>`)을 들려준다. 클립이 없으면 가리키기만.
 * 그림 산책은 읽은 책·읽은 낱말·들은 시간에 세지 않는다 — play_book_reads 에 쓰지 않고, 이 기기의 「본 책」에만 남긴다(lib/play-device/walk-seen.ts).
 * 구간 가의 책 자리는 읽어 줄 책이 먼저, 없을 때만 그림 산책(PLAY_METHOD_ALIGNMENT_DESIGN 보완 2026-12-21 저녁).
 */
import { checkWordlessLayer, readWordCount, type WordlessLayer } from '@/lib/play-factory/book-bundle'
import { ISLAND_WORDS } from '@/lib/play-factory/guide-words'
import { readWalkLayer } from '@/lib/play-factory/open-book-gate'
import type { ShelfBook, ShelfBundleRow, ShelfOptions } from './today-book-shelf'
import { reviewedStoryImage } from './reviewed-story-art'

export interface PictureWalkPage {
  image: string
  /** 그림 설명(영어) — 스크린리더용. 화면에는 가리키는 낱말 하나만 보인다. */
  imageAlt: string
  /** 핍이 가리키는 낱말(소문자). null = 「가리킬 것 없음」 쪽(계약 판 13 — 그림만 보여 주고 넘긴다, 물음·소리·기록 없음) */
  point: string | null
  /** 낱말 클립 주소 — 섬 1~2 낱말이고 클립이 있을 때만. 없으면 null(가리키기만). */
  sound: string | null
}
export interface PictureWalkBook {
  id: string
  revision: number
  title: string
  cover: string
  pages: PictureWalkPage[]
}

/** 섬 1~2 에서 쓰는 영어 낱말(누적). */
const EARLY_WORDS: ReadonlySet<string> = new Set(ISLAND_WORDS[2].map(word => word.toLowerCase()))
export const isEarlyIslandWord = (word: string) => EARLY_WORDS.has(word.trim().toLowerCase())

/** 장면의 가리킬 낱말 가운데 하나 — 섬 1~2 낱말이 있으면 그것(소리를 들려줄 수 있다), 없으면 첫 낱말. */
export function pointWordOf(words: readonly unknown[]): string | null {
  const clean = words.filter((word): word is string => typeof word === 'string' && /^[a-z][a-z' -]*$/i.test(word.trim())).map(word => word.trim().toLowerCase())
  return clean.find(isEarlyIslandWord) ?? clean[0] ?? null
}

/**
 * 꾸러미 하나 → 그림 산책 책. 받는 조건: 승인 꾸러미(또는 개발에서 열리는 책) · 본문 낱말 수 0(word_count) ·
 * 글 없는 책 층(wordless)이 형식 검사를 통과 · 장면마다 삽화 주소와 가리킬 낱말. 하나라도 없으면 null.
 * clipOf 는 낱말 클립 주소를 찾는다(섬 1~2 낱말만 묻는다).
 */
export function bundleToPictureWalk(row: ShelfBundleRow, book: ShelfBook | undefined, clipOf: (word: string) => string | null, options: ShelfOptions = {}): PictureWalkBook | null {
  if ((row.status !== 'approved' && !options.devOpen?.has(row.book_id)) || !book || book.id !== row.book_id) return null
  const e = (row.elements ?? {}) as ShelfBundleRow['elements'] & { wordless?: WordlessLayer }
  if (readWordCount(e) !== 0 || !e.wordless) return null
  const sorted = [...(book.illustrations ?? [])].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0))
  if (checkWordlessLayer(e.wordless, { pageCount: sorted.length, bookTexts: sorted.map(ill => ill.alt ?? '') }).length) return null
  const pages: PictureWalkPage[] = []
  // 계약 판 11 §30·판 13: 관문이 두 AI 로 판정한 가리킬 것은 walk 층이다 — 있으면 그것으로 가리키고, 그 층에 없는 쪽(no_point)은 그림만.
  const walk = readWalkLayer(e)
  if (walk) {
    const excluded = new Set(((e as { word_count_basis?: { excluded?: unknown } }).word_count_basis?.excluded as unknown[] | undefined ?? []).filter((n): n is number => Number.isInteger(n)))
    const points = new Map(walk.points.filter(p => Number.isInteger(p?.illustration) && typeof p?.word === 'string').map(p => [p.illustration, p.word]))
    const scenes = new Map(e.wordless.scenes.map(scene => [scene.illustration, scene.describe_en.trim()]))
    for (let i = 0; i < sorted.length; i++) {
      if (excluded.has(i)) continue
      const image = sorted[i]?.url
      if (!image || !/^(https?:\/\/|\/)/.test(image)) return null
      const word = points.get(i)
      const point = word === undefined ? null : pointWordOf([word])
      if (word !== undefined && !point) return null
      const text = e.page_words?.find(page => page.page === i + 1)?.text ?? ''
      pages.push({ image: reviewedStoryImage(image, i, text), imageAlt: scenes.get(i) ?? sorted[i].alt?.trim() ?? `${book.title} ${i + 1}`, point, sound: point && isEarlyIslandWord(point) ? clipOf(point) : null })
    }
    if (pages.length < 3 || !pages.some(page => page.point)) return null
    return { id: row.book_id, revision: row.revision ?? 1, title: book.title, cover: book.cover_image_url || pages[0].image, pages }
  }
  for (const scene of [...e.wordless.scenes].sort((a, b) => a.illustration - b.illustration)) {
    const image = sorted[scene.illustration]?.url
    const point = pointWordOf(scene.words ?? [])
    if (!image || !/^(https?:\/\/|\/)/.test(image) || !point) return null
    const text = e.page_words?.find(page => page.page === scene.illustration + 1)?.text ?? ''
    pages.push({ image: reviewedStoryImage(image, scene.illustration, text), imageAlt: scene.describe_en.trim(), point, sound: isEarlyIslandWord(point) ? clipOf(point) : null })
  }
  if (pages.length < 3) return null
  return { id: row.book_id, revision: row.revision ?? 1, title: book.title, cover: book.cover_image_url || pages[0].image, pages }
}

/** 꾸러미 목록 → 그림 산책 책 목록. 같은 책은 처음 것(호출 쪽이 최신 개정 먼저)만. */
export function pictureWalkShelf(rows: readonly ShelfBundleRow[], books: readonly ShelfBook[], clipOf: (word: string) => string | null, options: ShelfOptions = {}): PictureWalkBook[] {
  const byId = new Map(books.map(book => [book.id, book]))
  const seen = new Set<string>()
  const out: PictureWalkBook[] = []
  for (const row of rows) {
    if (seen.has(row.book_id)) continue
    const walk = bundleToPictureWalk(row, byId.get(row.book_id), clipOf, options)
    if (walk || row.status === 'approved') seen.add(row.book_id)
    if (walk) out.push(walk)
  }
  return out.sort((a, b) => a.id.localeCompare(b.id))
}

/**
 * 구간 가 책 자리(서버): 읽어 줄 책이 있으면 그림 산책은 없다. 책 자리가 아니거나 구간 가가 아니면 없다.
 * 읽은 책 기록에 있는 책은 그림 산책 후보에서도 뺀다(같은 책을 두 길로 내지 않는다).
 * 후보는 열린 그림 산책 모두(11차 — 앞 넷으로 자르면 다섯째부터는 영영 오지 않았다). 하루 한 권은 기기가 고른다(pickPictureWalk).
 */
export function pictureWalkOffer(input: { stageIsGa: boolean; slotOpen: boolean; hasReadAloud: boolean; walks: readonly PictureWalkBook[]; readBookIds: Iterable<string> }): PictureWalkBook[] {
  if (!input.stageIsGa || !input.slotOpen || input.hasReadAloud) return []
  const read = new Set(input.readBookIds)
  return input.walks.filter(walk => !read.has(walk.id))
}

/** 개발 확인용(10차): 지정한 책을 그 순서대로 앞에 세운다. 없는 id 는 무시하고 나머지 순서는 그대로. */
export function walksFirst(walks: readonly PictureWalkBook[], ids: readonly string[]): PictureWalkBook[] {
  if (!ids.length) return [...walks]
  const front = ids.map(id => walks.find(walk => walk.id === id)).filter((walk): walk is PictureWalkBook => !!walk)
  return [...front, ...walks.filter(walk => !front.includes(walk))]
}

/** 이 기기에서 본 그림 산책 기록 한 줄. */
/** childId: 본 아이(10차 — 한 기기를 형제가 같이 써도 아이별로 센다). 없는 줄 = 10차 전 기록(아이를 모른다). */
export interface WalkSeen { bookId: string; at: string; title?: string; cover?: string; childId?: string }

const kstDay = (at: string | Date) => new Date(new Date(at).getTime() + 9 * 3600000).toISOString().slice(0, 10)

/**
 * 아이 화면(기기): 오늘(KST) 이미 그림 산책을 했으면 null(하루 한 권 — 책 자리는 끝났다).
 * 아니면 아직 보지 않은 첫 책, 모두 봤으면 가장 오래전에 본 책. now 는 주입.
 */
export function pickPictureWalk(walks: readonly PictureWalkBook[], seen: readonly WalkSeen[], now: Date): PictureWalkBook | null {
  const valid = seen.filter(item => Number.isFinite(Date.parse(item.at)))
  const today = kstDay(now)
  if (valid.some(item => kstDay(item.at) === today)) return null
  const last = new Map<string, string>()
  for (const item of valid) if ((last.get(item.bookId) ?? '') < item.at) last.set(item.bookId, item.at)
  const fresh = walks.find(walk => !last.has(walk.id))
  if (fresh) return fresh
  return [...walks].sort((a, b) => (last.get(a.id) ?? '').localeCompare(last.get(b.id) ?? ''))[0] ?? null
}
