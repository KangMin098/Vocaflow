// apps/web/src/components/kids/PlayCompleteView.tsx
'use client'
import { KidsComplete, KidsCompletionRoute } from './KidsApp'
import { PlayTodayBook } from './PlayTodayBook'
import { PlayPictureWalk } from './PlayPictureWalk'
import type { PlayCommands } from '@/lib/play-port/contract'
import type { PlayCompleteData } from '@/lib/play-port/complete'
import { checkTodayBookAnswer, loadMoreBooks, recordTodayBookRead } from '@/app/kids/_data/today-book-actions'

/** 완료 스냅샷 + 데이터 입구 → 완료 화면(그림책 다시 읽기는 보상이 켜진 아이만 기록). 오늘의 책은 코스 뒤 별도 순서. */
export function PlayCompleteView({ data, port }: { data: PlayCompleteData; port: PlayCommands }) {
  if (data.view === 'none') return <KidsCompletionRoute course={null} />
  const { course, childId } = data
  const book = data.rewardsEnabled && childId ? { onBookBegin: port.beginBookRead.bind(null, childId, course.id, course.revision), onBookPage: port.recordBookPage.bind(null, childId, course.id, course.revision) } : {}
  const todayBook = data.todayBook ? <PlayTodayBook key={childId} childId={childId} pick={data.todayBook} onRecord={childId ? (bookId, mode, responses, reading) => recordTodayBookRead(childId, bookId, mode, responses, reading) : undefined} onCheck={childId ? (bookId, index, choice) => checkTodayBookAnswer(childId, bookId, index, choice) : undefined} onMore={childId ? (afterId, bookmarkId) => loadMoreBooks(childId, afterId, bookmarkId) : undefined} /> : data.pictureWalks?.length ? <PlayPictureWalk key={childId} walks={data.pictureWalks} /> : undefined
  return <KidsComplete course={course} todayBook={todayBook} metBefore={data.metBefore} {...book} />
}
