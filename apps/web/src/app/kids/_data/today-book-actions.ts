// apps/web/src/app/kids/_data/today-book-actions.ts
'use server'
// 오늘의 책 읽기 기록(PLAY_MOTTO_DESIGN §5.2). 승인 ① 적용 뒤 play_book_reads 에 쓴다(보호자 소유 확인 뒤).
// 정답 여부·적합도는 클라이언트 값을 믿지 않고 서버가 책 열쇠와 아이 낱말로 다시 판정한다.
import { guardianClient, ownedChild, UUID } from './profiles'
import { loadKidsCurriculum } from './curriculum-server'
import { learnedWordsOf, loadBookReads, loadTodayBookShelf } from './today-book-server'
import { bookCoverage, rereadBooks, questionCountForIsland, storedBookMode, type TodayBookMode } from '@/lib/play-content/book-reads'
import { createSupabaseBookReads } from './play-motto-db'
import { responseTooLarge } from '@/lib/play-content/response-limits'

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

export async function recordTodayBookRead(childId: string, bookId: string, mode: TodayBookMode, responses: { index: number; choice: string }[]): Promise<{ recorded: true }> {
  if (!UUID.test(childId) || responseTooLarge(responses) || !Array.isArray(responses) || responses.length > 10) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const book = (await loadTodayBookShelf()).find(item => item.id === bookId)
  if (!book || !['alone', 'together', 'aloud'].includes(mode) || !Array.isArray(responses) || responses.length > questionCountForIsland(book.level) || responses.some(item => !item || typeof item !== 'object')) throw new Error('잘못된 요청이에요.')
  const questionFirstResponses = responses.map(({ index, choice }) => ({ index: Number(index), choice: String(choice), correct: book.questions[Number(index)]?.answer === choice }))
  // 섬 기본보다 쉬운 방식은 「도움 받아 함」. 같이 읽기는 DB CHECK(alone·aloud)에 맞춰 aloud 로 저장한다(혼자 읽기 근거가 아님).
  const now = new Date()
  const coverage = bookCoverage(book, await learnedWordsOf((await loadKidsCurriculum(childId)).completedCourseIds), now)
  await createSupabaseBookReads(db, guardianId).record({ childId, bookId, mode: storedBookMode(mode, book.level), questionFirstResponses, at: now.toISOString(), coverage })
  return { recorded: true }
}
