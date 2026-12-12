// apps/web/src/app/kids/_data/open-videos.ts
// Play 「열린 영상관」 목록 — 쓸 수 있는 보호자 계정 + 그 보호자의 아이일 때만 발행된 열린 영상 수업을 돌려준다.
// 아이 화면이 깨지지 않도록 실패는 빈 목록으로 바꾸되, 「못 불러옴(unavailable)」과 「아직 없음(ok + 빈 목록)」은 구분한다.
import 'server-only'
import type { PublishedOpenVideoLesson } from '@/lib/play-video-sources/lesson'
import { listPublishedOpenVideoLessons } from '@/lib/play-video-sources/lesson-server'
import { authorizePlayStories } from './published-stories'

export interface OpenVideoCatalog {
  status: 'ok' | 'unavailable'
  lessons: PublishedOpenVideoLesson[]
}

const UNAVAILABLE: OpenVideoCatalog = { status: 'unavailable', lessons: [] }

export async function loadOpenVideoLessons(childId: string): Promise<OpenVideoCatalog> {
  try {
    await authorizePlayStories(childId)
    const lessons = await listPublishedOpenVideoLessons()
    return { status: 'ok', lessons: Array.isArray(lessons) ? lessons : [] }
  } catch {
    return { ...UNAVAILABLE, lessons: [] }
  }
}
