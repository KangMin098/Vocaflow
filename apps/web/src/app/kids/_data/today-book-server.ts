// apps/web/src/app/kids/_data/today-book-server.ts
// 오늘의 책 고르기(서버) — 아이가 끝낸 코스의 낱말을 known 으로 TextFit 적합도를 잰다(PROGRESS R4 어댑터).
import 'server-only'
import { activityWords } from '@/components/kids/contracts'
import { pickTodayBook, todayBookSlot, type TodayBookPick } from '@/lib/play-content/book-reads'
import { TODAY_BOOKS_FIXTURE } from '@/lib/play-content/today-books.fixture'
import { loadKidsCourse } from './load-course'
import { guardianClient, ownedChild } from './profiles'
import { createSupabaseBookReads } from './play-motto-db'
import { kidsCurriculumContext } from './curriculum-server'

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

/** 보호자 하루 예산(15·30·45분, 없으면 30). 읽지 못하면 30 으로 본다(책을 숨기지 않는 쪽). */
async function dailyLimitOf(childId: string): Promise<number> {
  const { db, guardianId } = await guardianClient()
  const { data, error } = await db.from('kids_guardian_settings').select('daily_limit').eq('child_id', childId).eq('guardian_id', guardianId).maybeSingle()
  const limit = !error && data ? Number((data as { daily_limit: unknown }).daily_limit) : 30
  return [15, 30, 45].includes(limit) ? limit : 30
}

/**
 * 오늘의 책을 이 자리(완료 화면·홈)에 둘지 정해 고른다(§5.2 예산 15분 → 다음 날 첫 순서).
 * 둘 자리가 아니면 null.
 */
export async function loadTodayBookFor(place: 'complete' | 'home', childId: string, now: Date): Promise<TodayBookPick | null> {
  const [context, reads, limitMinutes] = await Promise.all([kidsCurriculumContext(childId, now), loadBookReads(childId), dailyLimitOf(childId)])
  const courseCompletedAt = context.progress.flatMap(row => row.completed_at ? [row.completed_at] : [])
  const slot = todayBookSlot({ limitMinutes, courseCompletedAt, bookReadAt: reads.map(read => read.at), now }, place)
  if (slot === 'none') return null
  const learnedWords = await learnedWordsOf(context.state.completedCourseIds)
  return pickTodayBook(TODAY_BOOKS_FIXTURE, { learnedWords, readBookIds: reads.map(read => read.bookId), now })
}
