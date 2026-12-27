// apps/web/src/app/dev/play-day/day.tsx
'use client'
import type { KidsCourse } from '@/components/kids/contracts'
import { PlayCourseView } from '@/components/kids/PlayCourseView'
import type { PlayCommands } from '@/lib/play-port/contract'
import type { PlayCourseData } from '@/lib/play-port/course'

/** 어떤 동작이든 받아 주고 아무것도 저장하지 않는 입구 */
const PORT = new Proxy({}, { get: () => async () => undefined }) as unknown as PlayCommands

export function PlayDayDev({ course, motion, storyBookId, gate = false, initialProgress = 0 }: {
  course: KidsCourse; motion: boolean; storyBookId?: string; gate?: boolean; initialProgress?: number
}) {
  const data: Extract<PlayCourseData, { view: 'player' }> = {
    view: 'player', key: course.id, childId: '', course, rewardsEnabled: false, initialProgress,
    ...(motion ? { motion: { gate, ...(storyBookId ? { storyBookId } : {}) } } : {}),
  }
  return <div className="kids-root"><PlayCourseView key={course.id} data={data} port={PORT} /></div>
}
