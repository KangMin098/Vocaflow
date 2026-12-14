// apps/web/src/app/kids/_data/today-book-actions.ts
'use server'
// 오늘의 책 읽기 기록(PLAY_MOTTO_DESIGN §5.2). 승인 ① 전에는 메모리 포트에만 쓴다.
// 정답 여부·적합도는 클라이언트 값을 믿지 않고 서버가 책 열쇠와 아이 낱말로 다시 판정한다.
import { guardianClient, ownedChild, UUID } from './profiles'
import { loadKidsCurriculum } from './curriculum-server'
import { learnedWordsOf } from './today-book-server'
import { bookCoverage, memoryBookReads, type TodayBookMode } from '@/lib/play-content/book-reads'
import { GRADUATION } from '@/lib/play-content/motto'
import { TODAY_BOOKS_FIXTURE } from '@/lib/play-content/today-books.fixture'

export async function recordTodayBookRead(childId: string, bookId: string, mode: TodayBookMode, responses: { index: number; choice: string }[]): Promise<{ recorded: true }> {
  if (!UUID.test(childId)) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const book = TODAY_BOOKS_FIXTURE.find(item => item.id === bookId)
  if (!book || (mode !== 'alone' && mode !== 'aloud') || !Array.isArray(responses) || responses.length > GRADUATION.questions) throw new Error('잘못된 요청이에요.')
  const questionFirstResponses = responses.map(({ index, choice }) => ({ index: Number(index), choice: String(choice), correct: book.questions[Number(index)]?.answer === choice }))
  const now = new Date()
  const coverage = bookCoverage(book, await learnedWordsOf((await loadKidsCurriculum(childId)).completedCourseIds), now)
  await memoryBookReads.record({ childId, bookId, mode, questionFirstResponses, at: now.toISOString(), coverage })
  return { recorded: true }
}
