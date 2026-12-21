// apps/web/src/app/kids/_data/today-book-server.ts
// 오늘의 책 고르기(서버) — 아이가 끝낸 코스의 낱말을 known 으로 TextFit 적합도를 잰다(PROGRESS R4 어댑터).
import 'server-only'
import { activityWords } from '@/components/kids/contracts'
import { pickTodayBook, todayBookSlot, withoutAnswers, type TodayBookPick } from '@/lib/play-content/book-reads'
import { todayBookShelf, type ShelfBook, type ShelfBundleRow } from '@/lib/play-content/today-book-shelf'
import { createAdminClient } from '@/lib/supabase/admin'
import type { SupabaseClient } from '@supabase/supabase-js'
import { stairOfCourse } from './receipt-response'
import { loadKidsCourse } from './load-course'
import { guardianClient, ownedChild } from './profiles'
import { createSupabaseBookReads } from './play-motto-db'
import { isTodayBookRead } from '@/lib/play-content/reading-amount'
import { kidsCurriculumContext } from './curriculum-server'
import { bundleRelease, isReadableRelease, releaseEnvFromProcess, type ReleaseEnv } from '@/lib/play-factory/dev-release'

/** 개발 발행(release:'dev') 꾸러미는 개발 환경에서만 오늘의 책 후보가 된다(PLAY_CONTRACT_HANDOFF 요청-to-app). */
export function readableBundleRows<T extends { elements?: unknown }>(rows: readonly T[], env: ReleaseEnv): T[] {
  return rows.filter(row => isReadableRelease(bundleRelease(row.elements), env))
}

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

/**
 * 승인된 책 꾸러미에서 오늘의 책 후보를 읽는다(F2 — fixture 대신 실제 재료). 꾸러미에는 정답이 있어 인증된 클라이언트로 직접 읽지 않고,
 * 보호자 확인 뒤 서버 전용 관리 클라이언트로 읽는다(bundle-server.ts 와 같은 원칙). 조회 실패 시 오늘의 책 추천은 건너뛰고, 다시 읽기 책장은 재시도를 제공한다.
 */
export async function loadTodayBookShelf(failure: 'empty' | 'retry' = 'empty'): Promise<ReturnType<typeof todayBookShelf>> {
  try {
    const db = createAdminClient() as unknown as SupabaseClient
    const bundles = await db.from('play_book_bundles').select('book_id,status,revision,elements').eq('status', 'approved').order('book_id').order('revision', { ascending: false }).limit(2000)
    if (bundles.error || !Array.isArray(bundles.data)) throw new Error('bundles unavailable')
    if (!bundles.data.length) return []
    const rows = readableBundleRows(bundles.data as ShelfBundleRow[], releaseEnvFromProcess())
    if (!rows.length) return []
    const ids = [...new Set(rows.map(row => row.book_id))]
    const books = await db.from('library_books').select('id,title,author,cover_image_url,illustrations').in('id', ids)
    if (books.error || !Array.isArray(books.data)) throw new Error('books unavailable')
    return todayBookShelf(rows, (books.data as ShelfBook[]).map(book => ({ ...book, illustrations: Array.isArray(book.illustrations) ? book.illustrations : [] })))
  } catch {
    if (failure === 'retry') throw new Error('책장을 불러오지 못했어요.')
    return []
  }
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
  const slot = todayBookSlot({ limitMinutes, courseCompletedAt, bookReadAt: reads.filter(isTodayBookRead).map(read => read.at), now }, place)
  if (slot === 'none') return null
  const [learnedWords, shelf] = await Promise.all([learnedWordsOf(context.state.completedCourseIds), loadTodayBookShelf()])
  const island = context.state.unitId ? stairOfCourse({ unitId: context.state.unitId }, context.catalog.islands) : undefined
  // 아이 화면으로 나가는 값 — 정답은 지운다(채점·정답 보여 주기는 서버 액션).
  const pick = pickTodayBook(shelf, { learnedWords, readBookIds: reads.map(read => read.bookId), now, island: island ?? (context.catalog.islands.length ? undefined : 1) })
  return pick ? withoutAnswers(pick) : null
}
