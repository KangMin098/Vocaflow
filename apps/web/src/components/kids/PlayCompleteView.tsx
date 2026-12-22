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
import { checkTodayBookAnswer, loadCourseFinishBook, loadMoreBooks, recordTodayBookRead } from '@/app/kids/_data/today-book-actions'

/** 완료 화면의 오늘의 책 자리: 읽어 주기 책 → 없으면 그림 산책 → 둘 다 없으면 비움. */
export function completeBookSlot(childId: string | null, todayBook: TodayBookPick | null | undefined, pictureWalks: readonly PictureWalkBook[] | undefined) {
  if (todayBook) return <PlayTodayBook key={childId} childId={childId} pick={todayBook} onRecord={childId ? (bookId, mode, responses, reading) => recordTodayBookRead(childId, bookId, mode, responses, reading) : undefined} onCheck={childId ? (bookId, index, choice) => checkTodayBookAnswer(childId, bookId, index, choice) : undefined} onMore={childId ? (afterId, bookmarkId) => loadMoreBooks(childId, afterId, bookmarkId) : undefined} />
  return pictureWalks?.length ? <PlayPictureWalk key={childId} walks={pictureWalks} /> : undefined
}

/** 완료 스냅샷 + 데이터 입구 → 완료 화면(그림책 다시 읽기는 보상이 켜진 아이만 기록). 오늘의 책은 코스 뒤 별도 순서. */
export function PlayCompleteView({ data, port }: { data: PlayCompleteData; port: PlayCommands }) {
  if (data.view === 'none') return <KidsCompletionRoute course={null} />
  const { course, childId } = data
  const book = data.rewardsEnabled && childId ? { onBookBegin: port.beginBookRead.bind(null, childId, course.id, course.revision), onBookPage: port.recordBookPage.bind(null, childId, course.id, course.revision) } : {}
  return <KidsComplete course={course} todayBook={completeBookSlot(childId, data.todayBook, data.pictureWalks)} metBefore={data.metBefore} {...book} />
}

/**
 * 코스 화면 안의 완료(코스를 막 마쳤거나 오늘 마친 코스를 다시 연 때) — 방법 정렬 8차.
 * 완료 주소와 같은 오늘의 책 자리를 서버에서 받아 붙인다. 받기 전·실패하면 책 자리 없이 완료 화면만(지금과 같음).
 */
export function PlayCourseFinish({ childId, ...props }: { childId: string | null } & Omit<ComponentProps<typeof KidsComplete>, 'todayBook' | 'metBefore'>) {
  const [extra, setExtra] = useState<Awaited<ReturnType<typeof loadCourseFinishBook>> | null>(null)
  const courseId = props.course.id
  useEffect(() => {
    if (!childId) return
    let live = true
    loadCourseFinishBook(childId, courseId).then(result => { if (live) setExtra(result) }, () => undefined)
    return () => { live = false }
  }, [childId, courseId])
  return <KidsComplete {...props} todayBook={extra ? completeBookSlot(childId, extra.todayBook, extra.pictureWalks) : undefined} metBefore={extra?.metBefore} />
}
