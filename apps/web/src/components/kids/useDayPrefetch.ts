// apps/web/src/components/kids/useDayPrefetch.ts
'use client'
import { useEffect } from 'react'
import type { KidsCourse } from './contracts'
import { prefetchCourseFinish } from './PlayCompleteView'
import { dayManifest, prefetchDay } from '@/lib/play-device/day-prefetch'

/**
 * 하루가 시작되면(코스 화면을 열면) 그날 코스의 소리 · 그림과 오늘의 책(완료 화면 책 자리)의 쪽 낭독 · 그림을 미리 받는다.
 * 아이 화면에는 아무것도 띄우지 않는다 — 실패해도 원래 주소로 틀린다.
 */
export function useDayPrefetch(childId: string | null, course: KidsCourse | null): void {
  const key = course ? `${childId ?? ''}:${course.id}:${course.revision}` : null
  useEffect(() => {
    if (!course) return
    let live = true
    void (async () => {
      // 책 자리는 코스 받기를 기다리지 않고 바로 묻는다 — 완료 화면이 먼저 써서 지운 뒤 다시 묻지 않게.
      const bookAhead = prefetchCourseFinish(childId, course.id) ?? Promise.resolve(null)
      await prefetchDay(dayManifest([course]))
      const book = await bookAhead
      if (live && book) await prefetchDay(dayManifest([book]))
    })().catch(() => {})
    return () => { live = false }
    // key 가 같으면 같은 날 — 다시 받지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}
