// apps/web/src/app/dev/play-day/day.tsx
'use client'
import { useEffect } from 'react'
import type { KidsCourse } from '@/components/kids/contracts'
import { PlayCourseView } from '@/components/kids/PlayCourseView'
import { heroesAtCourse } from '@/components/kids/PlayHeroes'
import type { PlayCommands } from '@/lib/play-port/contract'
import type { PlayCourseData } from '@/lib/play-port/course'

/** 어떤 동작이든 받아 주고 아무것도 저장하지 않는 입구 */
const PORT = new Proxy({}, { get: () => async () => undefined }) as unknown as PlayCommands

export function PlayDayDev({ course, motion, storyBookId, gate = false, initialProgress = 0, devChild }: {
  course: KidsCourse; motion: boolean; storyBookId?: string; gate?: boolean; initialProgress?: number
  /** 자란 만큼만 셈하는 개발 아이 이름(게시판 §82). 코스 데이터의 childId 는 비운다 — 오늘의 책 등 서버 읽기가 이 이름으로 가지 않게 */
  devChild?: string
}) {
  // 그 유닛 앞까지 마친 것으로 셈해 그 섬의 주인공으로 선다(이 기기에 그 이름으로 고른 주인공이 있으면 그 아이)
  useEffect(() => { if (devChild) heroesAtCourse(devChild, course.unitId) }, [devChild, course.unitId])
  const data: Extract<PlayCourseData, { view: 'player' }> = {
    view: 'player', key: course.id, childId: '', course, rewardsEnabled: false, initialProgress,
    ...(motion ? { motion: { gate, ...(storyBookId ? { storyBookId } : {}) } } : {}),
  }
  return <div className="kids-root"><PlayCourseView key={course.id} data={data} port={PORT} /></div>
}
