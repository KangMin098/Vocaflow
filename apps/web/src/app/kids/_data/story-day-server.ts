// apps/web/src/app/kids/_data/story-day-server.ts
// 이 코스를 마친 뒤 오늘의 책에 보는 이야기가 있는가 — 코스 화면이 「이야기가 나오는 날」을 미리 알게(M5 · 27차 조율 22:40).
// 마침 화면과 같은 고르기(loadDayBookFor · 지금 코스를 마친 것으로 셈)를 쓴다. 영상 주소가 없거나 고르기가 실패하면 null — 지금과 같다.
import 'server-only'
import { watchStoryFor } from '@/lib/play-content/watch-story'
import { playStoryVideoBase } from './motion-server'
import { loadDayBookFor } from './today-book-server'

export async function loadStoryBookId(childId: string, courseId: string, now: Date, env: Record<string, string | undefined> = process.env, load = loadDayBookFor): Promise<string | null> {
  if (!playStoryVideoBase(env)) return null
  try {
    const { todayBook } = await load('complete', childId, now, courseId)
    const id = todayBook?.book.id
    return id && watchStoryFor(id) ? id : null
  } catch { return null }
}
