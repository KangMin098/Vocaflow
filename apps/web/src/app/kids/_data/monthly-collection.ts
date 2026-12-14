// apps/web/src/app/kids/_data/monthly-collection.ts
// 보호자 「한 달 모음」(PLAY_MOTTO_DESIGN §7.4) — 이번 달(Asia/Seoul) 혼자 읽은 책 표지·다시 말한 녹음 하나·쓴 문장 셋.
// 숫자·비교·등급 없이 실물만 고른다. 시각은 늘 주입(now)한다. 소리는 서버에 없다 — 녹음은 기기 안 클립에서 고른다.
import { isIndependentRead, type BookReadRecord } from '@/lib/play-content/book-reads'
import { TODAY_BOOKS_FIXTURE } from '@/lib/play-content/today-books.fixture'

export interface MonthlyBookCover { bookId: string; title: string; cover: string }
export interface MonthlyCollection { monthStart: string; books: MonthlyBookCover[]; sentences: string[]; sayActivityIds: string[] }
export interface MonthlyReceiptRow { activity_id: string; response: { kind?: unknown; correct?: unknown; firstResponse?: unknown } | null; created_at: string }

const WRITE_KINDS = new Set(['write-frame'])
const TOKEN = /^[a-zA-Z' -]{1,40}[.!?,]?$/
const KST = 9 * 3600000

/** 이번 달 1일 0시(Asia/Seoul)의 UTC ISO. */
export function kstMonthStart(now: Date): string {
  const kst = new Date(now.getTime() + KST)
  return new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), 1) - KST).toISOString()
}
function inMonth(at: string, start: string, now: Date): boolean {
  const t = Date.parse(at)
  return Number.isFinite(t) && t >= Date.parse(start) && t <= now.getTime()
}

/** 아이가 고른 낱말 카드 순서 그대로 한 문장으로 — 첫 글자만 대문자, 끝에 마침표. 잘못된 조각이 있으면 null. */
export function sentenceFromTokens(tokens: unknown): string | null {
  if (!Array.isArray(tokens) || !tokens.length || tokens.some(token => typeof token !== 'string' || !TOKEN.test(token.trim()))) return null
  const text = (tokens as string[]).map(token => token.trim()).join(' ').replace(/\s+/g, ' ')
  const body = text.charAt(0).toUpperCase() + text.slice(1)
  return /[.!?]$/.test(body) ? body : `${body}.`
}

export function monthlyCollection(input: { now: Date; bookReads: readonly BookReadRecord[]; receipts: readonly MonthlyReceiptRow[]; books?: readonly { id: string; title: string; cover: string }[] }): MonthlyCollection {
  const { now } = input
  const monthStart = kstMonthStart(now), shelf = input.books ?? TODAY_BOOKS_FIXTURE
  const books: MonthlyBookCover[] = [], seenBooks = new Set<string>()
  for (const read of [...input.bookReads].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))) {
    if (!inMonth(read.at, monthStart, now) || !isIndependentRead(read) || seenBooks.has(read.bookId)) continue
    const book = shelf.find(item => item.id === read.bookId)
    if (!book) continue
    seenBooks.add(read.bookId)
    books.push({ bookId: book.id, title: book.title, cover: book.cover })
  }
  const recent = input.receipts.filter(row => inMonth(row.created_at, monthStart, now)).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
  const sentences: string[] = []
  for (const row of recent) {
    if (sentences.length >= 3) break
    if (!WRITE_KINDS.has(String(row.response?.kind)) || row.response?.correct !== true) continue
    const sentence = sentenceFromTokens(row.response.firstResponse)
    if (sentence && !sentences.includes(sentence)) sentences.push(sentence)
  }
  const sayActivityIds = [...new Set(input.receipts.filter(row => typeof row.response?.kind === 'string' && row.response.kind.startsWith('say-')).map(row => row.activity_id))]
  return { monthStart, books, sentences, sayActivityIds }
}

/** 기기 안 클립 중 이번 달·말하기 활동(say-*)의 가장 최근 것 하나. */
export function pickRetellClip<T extends { createdAt: number; activityId?: string }>(clips: readonly T[], collection: Pick<MonthlyCollection, 'monthStart' | 'sayActivityIds'>, now: Date): T | null {
  const say = new Set(collection.sayActivityIds), start = Date.parse(collection.monthStart)
  return [...clips].filter(clip => !!clip.activityId && say.has(clip.activityId) && clip.createdAt >= start && clip.createdAt <= now.getTime()).sort((a, b) => b.createdAt - a.createdAt)[0] ?? null
}
