// apps/web/src/app/kids/_data/today-book-server.ts
// 오늘의 책 고르기(서버) — 아이가 끝낸 코스의 낱말을 known 으로 TextFit 적합도를 잰다(PROGRESS R4 어댑터).
import 'server-only'
import { activityWords } from '@/components/kids/contracts'
import { pickTodayBook, type TodayBookPick } from '@/lib/play-content/book-reads'
import { TODAY_BOOKS_FIXTURE } from '@/lib/play-content/today-books.fixture'
import { loadKidsCourse } from './load-course'
import { guardianClient, ownedChild } from './profiles'
import { createSupabaseBookReads } from './play-motto-db'

/** 이 아이가 읽은 오늘의 책 기록(보호자 소유 확인 뒤 play_book_reads). */
export async function loadBookReads(childId: string) {
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  return createSupabaseBookReads(db, guardianId).list(childId)
}

export async function learnedWordsOf(completedCourseIds: readonly string[]): Promise<string[]> {
  const courses = await Promise.all([...new Set(completedCourseIds)].map(id => loadKidsCourse(id).then(result => result.course).catch(() => null)))
  return [...new Set(courses.flatMap(course => course ? course.activities.flatMap(activityWords).map(word => word.word.toLowerCase()) : []))]
}

export async function loadTodayBook(childId: string, completedCourseIds: readonly string[], now: Date): Promise<TodayBookPick | null> {
  const [learnedWords, reads] = await Promise.all([learnedWordsOf(completedCourseIds), loadBookReads(childId)])
  return pickTodayBook(TODAY_BOOKS_FIXTURE, { learnedWords, readBookIds: reads.map(read => read.bookId), now })
}
