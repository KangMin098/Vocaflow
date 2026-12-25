// apps/web/src/components/kids/papercut/motion/day/useStoryDay.ts
// 오늘이 「이야기가 나오는 날」인가(M5 · 27차 조율 22:40) — 서버가 고른 오늘의 책 이야기(storyBookId)와 기기의 「처음 튼 날」로 정한다.
// 그날은 낱말 뜻 장면 0 · 유닛 마침 짧은 판. 처음 그림에서는 false(서버 그림과 같게) — 첫 활동을 마치기 전에 기기를 읽어 맞춘다.
'use client'
import { useEffect, useState } from 'react'
import { deviceStorage, kstDay } from '@/lib/play-content/decode-check'
import { isStoryDay, readWatchSeen, watchStoryFor } from '@/lib/play-content/watch-story'

export function useStoryDay(childId: string, storyBookId: string | null | undefined, now: () => Date = () => new Date()): boolean {
  const [storyDay, setStoryDay] = useState(false)
  useEffect(() => {
    const story = watchStoryFor(storyBookId)
    setStoryDay(!!story && isStoryDay(story, readWatchSeen(deviceStorage(), childId), kstDay(now())))
    // now 는 시험용 — 바뀌어도 다시 읽지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [childId, storyBookId])
  return storyDay
}
