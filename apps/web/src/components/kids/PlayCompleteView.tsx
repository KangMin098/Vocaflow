// apps/web/src/components/kids/PlayCompleteView.tsx
'use client'
import { useEffect, useState, type ComponentProps } from 'react'
import { KidsComplete, KidsCompletionRoute } from './KidsApp'
import { PlayTodayBook } from './PlayTodayBook'
import { PlayPictureWalk } from './PlayPictureWalk'
import type { PlayCommands } from '@/lib/play-port/contract'
import type { PlayCompleteData } from '@/lib/play-port/complete'
import type { TodayBookPick } from '@/lib/play-content/book-reads'
import type { PictureWalkBook } from '@/lib/play-content/picture-walk'
import { flatArt } from '@/lib/play-content/flat-art'
import { checkTodayBookAnswer, loadCourseFinishBook, loadMoreBooks, recordTodayBookRead } from '@/app/kids/_data/today-book-actions'

/** 완료 화면의 오늘의 책 자리: 읽어 주기 책 → 없으면 그림 산책 → 둘 다 없으면 비움. */
export function completeBookSlot(childId: string | null, todayBook: TodayBookPick | null | undefined, pictureWalks: readonly PictureWalkBook[] | undefined) {
  if (todayBook) return <PlayTodayBook key={childId} childId={childId} pick={todayBook} island={todayBook.island} onRecord={childId ? (bookId, mode, responses, reading) => recordTodayBookRead(childId, bookId, mode, responses, reading) : undefined} onCheck={childId ? (bookId, index, choice) => checkTodayBookAnswer(childId, bookId, index, choice) : undefined} onMore={childId ? (afterId, bookmarkId) => loadMoreBooks(childId, afterId, bookmarkId) : undefined} />
  return pictureWalks?.length ? <PlayPictureWalk key={childId} childId={childId} walks={pictureWalks} /> : undefined
}

/** 종이 마침 가운데 책의 대신 표지 — 오늘의 책 표지 → 그림 산책 표지 차례(16차 표 5: 코스 책 그림이 없으면 빈 종이였다). */
export function completeCoverFallbacks(todayBook: TodayBookPick | null | undefined, pictureWalks: readonly PictureWalkBook[] | undefined): string[] {
  return [todayBook?.book?.cover ? flatArt(todayBook.book.cover) : null, ...(pictureWalks ?? []).map(walk => walk?.cover)].filter((src): src is string => !!src)
}

/** 완료 스냅샷 + 데이터 입구 → 완료 화면(그림책 다시 읽기는 보상이 켜진 아이만 기록). 오늘의 책은 코스 뒤 별도 순서. */
export function PlayCompleteView({ data, port }: { data: PlayCompleteData; port: PlayCommands }) {
  if (data.view === 'none') return <KidsCompletionRoute course={null} />
  const { course, childId } = data
  const book = data.rewardsEnabled && childId ? { onBookBegin: port.beginBookRead.bind(null, childId, course.id, course.revision), onBookPage: port.recordBookPage.bind(null, childId, course.id, course.revision) } : {}
  return <KidsComplete course={course} todayBook={completeBookSlot(childId, data.todayBook, data.pictureWalks)} metBefore={data.metBefore} coverFallbacks={completeCoverFallbacks(data.todayBook, data.pictureWalks)} {...book} />
}

type FinishBook = Awaited<ReturnType<typeof loadCourseFinishBook>>
/** 미리 받아 둔 완료 화면 책 자리(아이·코스별). 완료 화면이 한 번 쓰면 지운다 — 다음에 열면 새로 묻는다(오늘 읽은 뒤엔 비어야 하므로). */
const finishAhead = new Map<string, { promise: Promise<FinishBook | null>; value?: FinishBook }>()
const aheadKey = (childId: string, courseId: string) => `${childId}:${courseId}`

/** 마지막 활동에 들어갈 때 완료 화면의 책 자리를 미리 묻는다(9차 — 완료 화면과 함께 보이게). 이미 묻는 중이면 그대로 둔다. 실패하면 지워 완료 화면이 다시 묻는다. */
export function prefetchCourseFinish(childId: string | null, courseId: string): Promise<FinishBook | null> | null {
  if (!childId) return null
  const key = aheadKey(childId, courseId)
  const known = finishAhead.get(key)
  if (known) return known.promise
  const entry: { promise: Promise<FinishBook | null>; value?: FinishBook } = { promise: Promise.resolve(null) }
  entry.promise = loadCourseFinishBook(childId, courseId).then(result => { entry.value = result; return result }, () => { if (finishAhead.get(key) === entry) finishAhead.delete(key); return null })
  finishAhead.set(key, entry)
  return entry.promise
}

/**
 * 코스 화면 안의 완료(코스를 막 마쳤거나 오늘 마친 코스를 다시 연 때) — 방법 정렬 8차.
 * 완료 주소와 같은 오늘의 책 자리를 서버에서 받아 붙인다. 마지막 활동에서 미리 받아 두었으면(9차) 첫 그림부터 함께 보인다.
 * 받기 전·실패하면 책 자리 없이 완료 화면만(지금과 같음).
 */
export function PlayCourseFinish({ childId, ...props }: { childId: string | null } & Omit<ComponentProps<typeof KidsComplete>, 'todayBook' | 'metBefore' | 'coverFallbacks'>) {
  const courseId = props.course.id
  const [extra, setExtra] = useState<FinishBook | null>(() => (childId ? finishAhead.get(aheadKey(childId, courseId))?.value : undefined) ?? null)
  useEffect(() => {
    if (!childId) return
    let live = true
    const key = aheadKey(childId, courseId)
    const ahead = finishAhead.get(key)
    const load = ahead?.value ? Promise.resolve(ahead.value) : (ahead?.promise ?? loadCourseFinishBook(childId, courseId))
    finishAhead.delete(key)
    load.then(result => { if (live && result) setExtra(result) }, () => undefined)
    return () => { live = false }
  }, [childId, courseId])
  return <KidsComplete {...props} todayBook={extra ? completeBookSlot(childId, extra.todayBook, extra.pictureWalks) : undefined} metBefore={extra?.metBefore} coverFallbacks={extra ? completeCoverFallbacks(extra.todayBook, extra.pictureWalks) : undefined} />
}

/** 시험용 — 미리 받아 둔 책 자리를 지운다. */
export function resetCourseFinishAhead(): void { finishAhead.clear() }
