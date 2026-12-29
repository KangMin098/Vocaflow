// apps/web/src/app/kids/_data/today-book-actions.ts
'use server'
// 오늘의 책 읽기 기록(PLAY_MOTTO_DESIGN §5.2). 승인 ① 적용 뒤 play_book_reads 에 쓴다(보호자 소유 확인 뒤).
// 정답 여부·적합도는 클라이언트 값을 믿지 않고 서버가 책 열쇠와 아이 낱말로 다시 판정한다.
import { guardianClient, ownedChild, UUID } from './profiles'
import { loadKidsCurriculum } from './curriculum-server'
import { learnedWordsOf, loadBookReads, loadDayBookFor, loadTodayBookShelf } from './today-book-server'
import { loadWordsMetBefore } from './complete-view'
import type { PictureWalkBook } from '@/lib/play-content/picture-walk'
import { bookCoverage, layerResponses, rereadBooks, questionCountForIsland, storedBookMode, withoutAnswers, type TodayBookMode, type TodayBookPick } from '@/lib/play-content/book-reads'
import { bookStorySeconds, bookWordCount, clampWay, dwellSummary, READING_LIMITS } from '@/lib/play-content/reading-amount'
import { MORE_QUESTION_COUNT, pickMoreBooks } from '@/lib/play-content/more-books'
import { bookPickIsland } from '@/lib/play-content/stages'
import { kidsCurriculumContext } from './curriculum-server'
import { kidsRewardsContext, kidsRewardsEnabled } from './rewards-server'
import { stairOfCourse } from './receipt-response'
import { createSupabaseBookReads } from './play-motto-db'
import { responseTooLarge } from '@/lib/play-content/response-limits'
import { createAdminClient } from '@/lib/supabase/admin'
import type { SupabaseClient } from '@supabase/supabase-js'
import { recordBookReadByServer } from './server-record-rpc'
import { bookListenRead } from '@/lib/play-content/listen-read'
import { LISTEN_READ_MIN_ISLAND } from '@/lib/play-factory/read-aloud-words'
import { alreadyRecordedRead } from '@/lib/play-content/book-read-outbox'

/** 서버 함수 쓰기용(service_role). 소유 확인은 보호자 세션으로 먼저 한다(승인 ③ · 2026-12-22). */
const serverWriter = () => createAdminClient() as unknown as SupabaseClient

export async function loadTodayRereads(childId: string) {
  if (!UUID.test(childId)) throw new Error('잘못된 요청이에요.')
  const reads = await loadBookReads(childId)
  return reads.length ? rereadBooks(await loadTodayBookShelf('retry'), reads) : []
}

/** 질문 하나를 고른 뒤 정답 그림을 돌려준다(화면 표시용). 기록은 recordTodayBookRead 가 첫 응답으로 따로 한다. */
export async function checkTodayBookAnswer(childId: string, bookId: string, index: number, choice: string): Promise<{ correct: boolean; answer: string }> {
  if (!UUID.test(childId) || typeof bookId !== 'string' || !Number.isInteger(index) || index < 0 || index >= 10 || typeof choice !== 'string' || choice.length > 500) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const answer = (await loadTodayBookShelf()).find(item => item.id === bookId)?.questions[index]?.answer
  if (!answer) throw new Error('잘못된 요청이에요.')
  return { correct: answer === choice, answer }
}

/** 읽은 양(§3.4)을 재는 클라이언트 값 — 어디서 열었는지와 쪽마다 머문 초. 낱말 수·낭독 길이·쪽 수는 서버가 책에서 정한다. */
export interface TodayBookReading { source?: 'today' | 'more' | 'shelf'; pageSeconds?: number[]; /** 기기 보낼 함이 다시 보낼 때 — 기기에서 다 읽은 시각(같은 날 중복 거르기에만) */ readAt?: string }

/** 이 출처에서 받을 질문 수 — 오늘의 책은 섬별, 한 권 더는 하나, 내 책장 다시 읽기는 없음. */
function questionLimit(level: number, source: 'today' | 'more' | 'shelf'): number {
  return source === 'shelf' ? 0 : source === 'more' ? Math.min(MORE_QUESTION_COUNT, questionCountForIsland(level)) : questionCountForIsland(level)
}

export async function recordTodayBookRead(childId: string, bookId: string, mode: TodayBookMode, responses: { index: number; choice: string }[], reading: TodayBookReading = {}): Promise<{ recorded: true }> {
  if (!UUID.test(childId) || responseTooLarge(responses) || responseTooLarge(reading) || !Array.isArray(responses) || responses.length > 10) throw new Error('잘못된 요청이에요.')
  const source = reading?.source ?? 'today'
  if (!['today', 'more', 'shelf'].includes(source) || (reading?.pageSeconds !== undefined && (!Array.isArray(reading.pageSeconds) || reading.pageSeconds.length > READING_LIMITS.pageCount))) throw new Error('잘못된 요청이에요.')
  if (reading?.readAt !== undefined && (typeof reading.readAt !== 'string' || reading.readAt.length > 40 || !Number.isFinite(Date.parse(reading.readAt)))) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const book = (await loadTodayBookShelf()).find(item => item.id === bookId)
  if (!book || !['alone', 'together', 'aloud'].includes(mode) || !Array.isArray(responses) || responses.length > questionLimit(book.level, source) || responses.some(item => !item || typeof item !== 'object')) throw new Error('잘못된 요청이에요.')
  const questionFirstResponses = responses.map(({ index, choice }) => ({ index: Number(index), choice: String(choice), correct: book.questions[Number(index)]?.answer === choice }))
  // 섬 기본보다 쉬운 방식은 「도움 받아 함」. 같이 읽기는 DB CHECK(alone·aloud)에 맞춰 aloud 로 저장한다(혼자 읽기 근거가 아님).
  const now = new Date()
  // 보낼 함의 다시 보내기(응답을 못 받은 앞선 보내기가 이미 들어감)는 두 번 쓰지 않는다(보완 2026-12-22 — 첫 걷기 §3).
  if (alreadyRecordedRead(await createSupabaseBookReads(db, guardianId).list(childId), { bookId, source, readAt: reading?.readAt, now })) return { recorded: true }
  const learned = await learnedWordsOf((await loadKidsCurriculum(childId)).completedCourseIds, childId)
  // 20차 N1: 섬 4+ 책은 고를 때와 같은 판정 비율(계약 판 14 — 고유 뜻 낱말 · 이름은 아는 낱말)을 기록한다. 섬 1~3 은 지금 셈에 이름만 더한다.
  const coverage = book.level >= LISTEN_READ_MIN_ISLAND ? (bookListenRead(book, learned, book.level).ratio ?? bookCoverage(book, learned, now, book.names)) : bookCoverage(book, learned, now, book.names)
  // 읽은 양 칸: 방식은 섬 기본을 넘지 못하게, 낱말 수·낭독 길이·쪽 수는 서버의 책 자료로(클라이언트 값을 믿지 않는다).
  const way = clampWay(mode, book.level)
  const listened = way === 'aloud' ? bookStorySeconds(book) : null
  const dwell = dwellSummary(book.pages.length, reading?.pageSeconds)
  // 승인 ③: 서버 함수(play_record_book_read)가 낱말 수·낭독 길이·정답·빠른 쪽을 꾸러미로 다시 정해 쓴다. 함수가 아직 없는 DB 에서만 지금처럼 직접 쓴다.
  const pageSeconds = Array.isArray(reading?.pageSeconds) ? reading.pageSeconds.map(value => (typeof value === 'number' && Number.isFinite(value) ? value : 0)) : null
  // 16차: 읽어 주기 층 질문(motto_questions 없음)은 서버 함수가 read_aloud.questions 로 판정한다 — index = 층 위치, choice = 고른 그림의 원래 삽화 번호.
  // 보기에 없는 그림을 보내면 빈 글자(오답으로 기록 — 기록 전체를 거절하지 않는다). 층 위치가 없는 질문의 응답은 보내지 않는다.
  const rpcResponses = book.layerQuestions ? layerResponses(book.questions, questionFirstResponses) : questionFirstResponses.map(({ index, choice }) => ({ index, choice }))
  const byServer = await recordBookReadByServer(serverWriter(), { guardianId, childId, bookId, way: mode, source, responses: rpcResponses, pageSeconds, coverage })
  if (byServer !== 'missing') return { recorded: true }
  await createSupabaseBookReads(db, guardianId).record({ childId, bookId, mode: storedBookMode(mode, book.level), questionFirstResponses, at: now.toISOString(), coverage,
    way, source, wordCount: bookWordCount(book), ...(listened !== null ? { listenedSeconds: listened } : {}), ...dwell })
  return { recorded: true }
}

/**
 * 한 권 더(§3.3) — 방금 마친 책 뒤에 보일 표지 셋. 하루 시간 문(자유 활동)을 따른다: 시간이 다 되었으면 빈 목록.
 * remainingSeconds: 남은 하루 예산(초) — 책을 읽는 동안 다 되면 화면이 책갈피를 꽂는다. 시간 기록이 꺼진 환경이면 null(책갈피 없음).
 */
export async function loadMoreBooks(childId: string, afterBookId: string, bookmarkId: string | null = null): Promise<{ picks: TodayBookPick[]; remainingSeconds: number | null }> {
  if (!UUID.test(childId) || typeof afterBookId !== 'string' || afterBookId.length > 120 || (bookmarkId !== null && (typeof bookmarkId !== 'string' || bookmarkId.length > 120))) throw new Error('잘못된 요청이에요.')
  const reads = await loadBookReads(childId)
  let remainingSeconds: number | null = null
  if (kidsRewardsEnabled()) {
    // 시간 문을 읽지 못하면 열지 않는다(자유 활동 문과 같은 쪽).
    const budget = await kidsRewardsContext(childId).then(context => context.state.timeBudget, () => null)
    if (!budget || !budget.mayStartFreeActivity) return { picks: [], remainingSeconds: 0 }
    remainingSeconds = budget.remainingSeconds
  }
  const now = new Date()
  const [curriculum, shelf] = await Promise.all([kidsCurriculumContext(childId, now), loadTodayBookShelf()])
  const learnedWords = await learnedWordsOf(curriculum.state.completedCourseIds, childId)
  const island = curriculum.state.unitId ? stairOfCourse({ unitId: curriculum.state.unitId }, curriculum.catalog.islands) : undefined
  const after = shelf.find(book => book.id === afterBookId) ?? null
  const picks = pickMoreBooks(shelf, { learnedWords, readBookIds: reads.map(read => read.bookId), after, now, island: bookPickIsland(island), bookmarkId })
  return { picks: picks.map(withoutAnswers), remainingSeconds }
}

/**
 * 코스 화면 안에서 코스를 마친 뒤(완료 화면) 둘 오늘의 책 — 방법 정렬 8차. 완료 주소(/complete)와 같은 loadDayBookFor('complete') 결과다.
 * 구간 가에서 읽어 줄 책이 없으면 그림 산책 후보가 오고, 둘 다 없을 때만 비운다. 정답은 지운 채로 나간다.
 * 9차: 마지막 활동에 들어갈 때 미리 부른다 — 그 코스가 아이의 열린 코스면 마친 것으로 보고 고른다(완료 뒤와 같은 책).
 */
export async function loadCourseFinishBook(childId: string, courseId: string): Promise<{ todayBook: TodayBookPick | null; pictureWalks: PictureWalkBook[]; metBefore: string[] }> {
  if (!UUID.test(childId) || typeof courseId !== 'string' || courseId.length > 120) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const [day, curriculum] = await Promise.all([loadDayBookFor('complete', childId, new Date(), courseId), loadKidsCurriculum(childId)])
  return { ...day, metBefore: await loadWordsMetBefore(curriculum.completedCourseIds, courseId, childId) }
}

/**
 * 듣기만(§3.6) 한 권을 끝까지 들었다 — 들은 시간만 남긴다(읽은 책·스스로 근거 아님). 이미 읽은 책만 받는다.
 * 들은 길이는 서버가 책의 이야기 낭독 길이로 정한다.
 */
export async function recordListenOnly(childId: string, bookId: string): Promise<{ recorded: boolean }> {
  if (!UUID.test(childId) || typeof bookId !== 'string' || bookId.length > 120) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const port = createSupabaseBookReads(db, guardianId)
  const [reads, shelf] = await Promise.all([port.list(childId), loadTodayBookShelf()])
  const book = shelf.find(item => item.id === bookId)
  if (!book || !reads.some(read => read.bookId === bookId && read.way !== 'listen')) throw new Error('잘못된 요청이에요.')
  const listened = bookStorySeconds(book)
  if (listened === null) return { recorded: false }
  // 같은 책·같은 날(KST)은 한 번만 — 되풀이 호출로 들은 시간이 부풀지 않게(독립 검토 보안).
  const at = new Date()
  const day = (value: string | Date) => new Date(new Date(value).getTime() + 9 * 3600000).toISOString().slice(0, 10)
  if (reads.some(read => read.bookId === bookId && read.way === 'listen' && day(read.at) === day(at))) return { recorded: false }
  const byServer = await recordBookReadByServer(serverWriter(), { guardianId, childId, bookId, way: 'listen', source: 'listen-only', responses: [] })
  if (byServer !== 'missing') return { recorded: byServer === 'saved' }
  await port.record({ childId, bookId, mode: 'aloud', questionFirstResponses: [], at: at.toISOString(), way: 'listen', source: 'listen-only', wordCount: bookWordCount(book), listenedSeconds: listened })
  return { recorded: true }
}
