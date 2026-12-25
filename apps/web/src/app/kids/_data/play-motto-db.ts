// apps/web/src/app/kids/_data/play-motto-db.ts
// 오늘의 책 읽기(play_book_reads)·보호자 「들었어요」(play_output_confirmations) DB 구현 — 승인 ① 적용 뒤(2026-12-14).
// 포트(BookReadsPort·OutputConfirmations)는 그대로, 메모리 구현은 테스트용으로 남긴다.
// 보호자 소유 확인은 부르는 쪽(guardianClient + ownedChild)이 먼저 하고, 여기서는 guardian_id 를 늘 함께 걸어 RLS 와 겹으로 막는다.
// 소리는 없다 — 확인 표시(자녀·클립 id·활동·낱말·시각)만 쓴다. 두 표 모두 INSERT/SELECT 만(고치지 않는다).
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { countsAsIndependent, GRADUATION } from '@/lib/play-content/motto'
import { bookReadMottoEvents, type BookReadRecord, type BookReadsPort, type QuestionFirstResponse } from '@/lib/play-content/book-reads'
import { MOTTO_SKILL_OF } from '@/lib/play-content/growth'
import { READ_SOURCES, READ_WAYS, READING_LIMITS } from '@/lib/play-content/reading-amount'
import type { MottoEvent } from './rewards'
import { isPreShuffle } from '@/lib/play-content/pre-shuffle'
import { confirmationKey, receiptConfirmKeys, validCoursePair, type OutputConfirmation, type OutputConfirmations } from '@/lib/play-content/output-confirmations'

const ID = /^[a-zA-Z0-9:_-]{1,120}$/
const WORD = /^[a-zA-Z' -]{1,40}$/
/** 한 아이 기록 읽기 상한(쪽 하나) — 책·확인 모두 이 안에서 끝난다(넘으면 가장 최근 것만). */
const LIST_LIMIT = 1000

type BookReadRow = { child_id: string; guardian_id: string; book_id: string; mode: string; question_first_responses: unknown; coverage: number | string | null; read_at: string
  way?: string | null; source?: string | null; word_count?: number | null; listened_seconds?: number | null; page_count?: number | null; quick_pages?: number | null }
const LEGACY_COLUMNS = 'child_id,guardian_id,book_id,mode,question_first_responses,coverage,read_at'
const AMOUNT_COLUMNS = `${LEGACY_COLUMNS},way,source,word_count,listened_seconds,page_count,quick_pages`
/** 읽은 양 칸이 아직 없는 DB(42703 undefined_column · PostgREST 스키마 캐시 PGRST204) — 옛 칸으로 다시 한다. */
export function missingAmountColumns(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code
  return code === '42703' || code === 'PGRST204'
}
const intIn = (value: unknown, max: number): number | undefined => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max ? value : undefined

/** 읽은 양 칸(§3.4) → 기록 필드. 범위 밖·모르는 값은 버린다(옛 기록처럼 다룬다). */
export function amountFields(row: Pick<BookReadRow, 'way' | 'source' | 'word_count' | 'listened_seconds' | 'page_count' | 'quick_pages'>): Pick<BookReadRecord, 'way' | 'source' | 'wordCount' | 'listenedSeconds' | 'pageCount' | 'quickPages'> {
  const way = READ_WAYS.find(item => item === row.way)
  const source = READ_SOURCES.find(item => item === row.source)
  const wordCount = intIn(row.word_count, READING_LIMITS.wordCount)
  const listenedSeconds = intIn(row.listened_seconds, READING_LIMITS.listenedSeconds)
  const pageCount = intIn(row.page_count, READING_LIMITS.pageCount)
  const quickPages = pageCount !== undefined ? intIn(row.quick_pages, pageCount) : undefined
  return { ...(way ? { way } : {}), ...(source ? { source } : {}), ...(wordCount !== undefined ? { wordCount } : {}), ...(listenedSeconds !== undefined ? { listenedSeconds } : {}),
    ...(pageCount !== undefined && quickPages !== undefined ? { pageCount, quickPages } : {}) }
}

/** 기록 → 새 칸 값(없는 값은 null). */
export function amountColumns(entry: BookReadRecord): Record<'way' | 'source' | 'word_count' | 'listened_seconds' | 'page_count' | 'quick_pages', string | number | null> {
  const fields = amountFields({ way: entry.way, source: entry.source, word_count: entry.wordCount, listened_seconds: entry.listenedSeconds, page_count: entry.pageCount, quick_pages: entry.quickPages })
  return { way: fields.way ?? null, source: fields.source ?? null, word_count: fields.wordCount ?? null, listened_seconds: fields.listenedSeconds ?? null, page_count: fields.pageCount ?? null, quick_pages: fields.quickPages ?? null }
}
type ConfirmationRow = { child_id: string; guardian_id: string; clip_id: string; activity_id: string; course_id?: string | null; revision?: string | null; word: string | null; confirmed_at: string }

function validResponses(value: unknown): QuestionFirstResponse[] | null {
  if (!Array.isArray(value) || value.length > GRADUATION.questions) return null
  const out: QuestionFirstResponse[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') return null
    const { index, choice, correct } = item as Record<string, unknown>
    if (!Number.isInteger(index) || (index as number) < 0 || (index as number) >= GRADUATION.questions || typeof choice !== 'string' || typeof correct !== 'boolean') return null
    out.push({ index: index as number, choice, correct })
  }
  return new Set(out.map(r => r.index)).size === out.length ? out : null
}

function bookRow(row: BookReadRow): BookReadRecord | null {
  const responses = validResponses(row.question_first_responses)
  const coverage = row.coverage === null ? undefined : Number(row.coverage)
  if (!responses || (row.mode !== 'alone' && row.mode !== 'aloud') || !Number.isFinite(Date.parse(row.read_at)) || (coverage !== undefined && !(coverage >= 0 && coverage <= 1))) return null
  return { childId: row.child_id, bookId: row.book_id, mode: row.mode, questionFirstResponses: responses, at: new Date(row.read_at).toISOString(), ...(coverage !== undefined ? { coverage } : {}), ...amountFields(row) }
}

export function createSupabaseBookReads(db: SupabaseClient, guardianId: string): BookReadsPort {
  return {
    async record(entry) {
      if (!ID.test(entry.childId) || !ID.test(entry.bookId) || (entry.mode !== 'alone' && entry.mode !== 'aloud') || !Number.isFinite(Date.parse(entry.at))) throw new Error('Invalid book read')
      const responses = validResponses(entry.questionFirstResponses)
      if (!responses) throw new Error('Invalid question responses')
      const coverage = entry.coverage === undefined ? null : Math.round(Math.min(1, Math.max(0, entry.coverage)) * 10000) / 10000
      const legacy = { child_id: entry.childId, guardian_id: guardianId, book_id: entry.bookId, mode: entry.mode, question_first_responses: responses, coverage, read_at: new Date(entry.at).toISOString() }
      let { error } = await db.from('play_book_reads').insert({ ...legacy, ...amountColumns(entry) })
      // 읽은 양 칸이 없는 DB — 옛 칸만으로 다시 쓴다(완독·질문 기록은 지금처럼 남는다).
      if (error && missingAmountColumns(error)) ({ error } = await db.from('play_book_reads').insert(legacy))
      if (error) throw new Error('Book read not saved')
      return { ...entry, questionFirstResponses: responses }
    },
    async list(childId) {
      const query = (columns: string) => db.from('play_book_reads').select(columns)
        .eq('child_id', childId).eq('guardian_id', guardianId).order('read_at', { ascending: false }).limit(LIST_LIMIT)
      let { data, error } = await query(AMOUNT_COLUMNS)
      if (error && missingAmountColumns(error)) ({ data, error } = await query(LEGACY_COLUMNS))
      if (error || !Array.isArray(data)) throw new Error('Book reads unavailable')
      return (data as unknown as BookReadRow[]).filter(row => row.child_id === childId && row.guardian_id === guardianId).flatMap(row => { const record = bookRow(row); return record ? [record] : [] }).reverse()
    },
  }
}

function confirmationRow(row: ConfirmationRow): OutputConfirmation {
  return { childId: row.child_id, clipId: row.clip_id, activityId: row.activity_id, ...(row.course_id && row.revision ? { courseId: row.course_id, revision: row.revision } : {}), ...(row.word ? { word: row.word } : {}), at: new Date(row.confirmed_at).toISOString() }
}

/** 같은 클립 두 번 확인은 한 건(UNIQUE(child_id, clip_id) — 중복이면 처음 기록을 돌려준다). */
export function createSupabaseOutputConfirmations(db: SupabaseClient, guardianId: string): OutputConfirmations {
  const columns = 'child_id,guardian_id,clip_id,activity_id,course_id,revision,word,confirmed_at'
  async function find(childId: string, clipId: string): Promise<OutputConfirmation | null> {
    const { data, error } = await db.from('play_output_confirmations').select(columns).eq('child_id', childId).eq('guardian_id', guardianId).eq('clip_id', clipId).maybeSingle()
    if (error) throw new Error('Confirmation unavailable')
    const row = data as ConfirmationRow | null
    return row && row.child_id === childId && row.guardian_id === guardianId ? confirmationRow(row) : null
  }
  return {
    async confirm(entry) {
      if (!ID.test(entry.childId) || !ID.test(entry.clipId) || !ID.test(entry.activityId) || !validCoursePair(entry) || !Number.isFinite(Date.parse(entry.at))) throw new Error('Invalid confirmation')
      const word = entry.word && WORD.test(entry.word) ? entry.word : null
      const course = entry.courseId && entry.revision ? { course_id: entry.courseId, revision: entry.revision } : {}
      const { error } = await db.from('play_output_confirmations').insert({ child_id: entry.childId, guardian_id: guardianId, clip_id: entry.clipId, activity_id: entry.activityId, ...course, word, confirmed_at: new Date(entry.at).toISOString() })
      if (error && (error as { code?: string }).code !== '23505') throw new Error('Confirmation not saved')
      const saved = await find(entry.childId, entry.clipId)
      if (!saved) throw new Error('Confirmation not saved')
      return saved
    },
    async isConfirmed(childId, clipId) { return ID.test(clipId) ? (await find(childId, clipId)) !== null : false },
    async list(childId) {
      const { data, error } = await db.from('play_output_confirmations').select(columns).eq('child_id', childId).eq('guardian_id', guardianId).order('confirmed_at', { ascending: false }).limit(LIST_LIMIT)
      if (error || !Array.isArray(data)) throw new Error('Confirmations unavailable')
      return (data as ConfirmationRow[]).filter(row => row.child_id === childId && row.guardian_id === guardianId && Number.isFinite(Date.parse(row.confirmed_at))).map(confirmationRow).reverse()
    },
  }
}

/** 보호자 네 칸(§7.4) 근거 한 건씩 — 듣기·읽기·쓰기는 「스스로」(independent && unseen) 첫 응답이 맞은 기록, 읽기는 혼자 읽은 책(책마다 한 번), 말하기는 기기 인식기 확인(heard) 또는 보호자 「들었어요」. */
export interface MottoReceipt { activityId?: string; courseId?: string; revision?: string; kind: string; correct: boolean | null; independent?: boolean; unseen?: boolean; heard?: boolean; at: string }
export function mottoEventsFrom(receipts: readonly MottoReceipt[], bookReads: readonly BookReadRecord[], confirmations: readonly OutputConfirmation[], shuffleSince: Date | null = null): MottoEvent[] {
  const events: MottoEvent[] = []
  for (const receipt of receipts) {
    // 「섞기 전」(pre-shuffle.ts) 섞는 종류 첫 응답은 정답 자리만 외워도 맞았다 — 네 칸 근거가 아니다
    if (isPreShuffle(receipt.kind, new Date(receipt.at), shuffleSince)) continue
    const skill = MOTTO_SKILL_OF[receipt.kind] ?? (receipt.kind.startsWith('write-') ? 'write' : undefined)
    if ((skill === 'listen' || skill === 'read' || skill === 'write') && receipt.correct === true && countsAsIndependent(receipt) && Number.isFinite(Date.parse(receipt.at))) events.push({ skill, at: new Date(receipt.at).toISOString() })
  }
  events.push(...bookReadMottoEvents(bookReads))
  // 말하기는 「들었어요」가 스스로 말하기 영수증(say-*, independent && unseen)과 맞을 때만, 활동마다 한 번 — 따라 말하기·임의 id 는 세지 않는다.
  // 열쇠: 코스를 아는 영수증은 「코스:개정:활동」(+ 옛 확인용 활동), 모르면 활동. 세기는 영수증의 첫 열쇠로 한 번.
  const speakReceipts = receipts.filter(receipt => MOTTO_SKILL_OF[receipt.kind] === 'speak' && receipt.kind !== 'repeat' && countsAsIndependent(receipt) && receipt.activityId)
  const counted = new Set<string>()
  // 1번 길: 기기 인식기가 첫 시도에 알아들은 스스로 말하기 영수증.
  for (const receipt of speakReceipts) {
    const id = receiptConfirmKeys(receipt)[0]
    if (receipt.heard !== true || counted.has(id) || !Number.isFinite(Date.parse(receipt.at))) continue
    counted.add(id)
    events.push({ skill: 'speak', at: new Date(receipt.at).toISOString() })
  }
  // 2번 길: 보호자 「들었어요」 — 코스를 아는 확인은 같은 코스·개정의 영수증에만, 옛 확인은 활동 id 로.
  for (const confirmation of confirmations) {
    const key = confirmationKey(confirmation)
    const receipt = speakReceipts.find(item => receiptConfirmKeys(item).includes(key))
    if (!receipt) continue
    const id = receiptConfirmKeys(receipt)[0]
    if (counted.has(id)) continue
    counted.add(id)
    events.push({ skill: 'speak', at: confirmation.at })
  }
  return events.sort((a, b) => a.at.localeCompare(b.at))
}
