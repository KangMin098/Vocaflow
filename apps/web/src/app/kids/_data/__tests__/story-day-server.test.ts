// apps/web/src/app/kids/_data/__tests__/story-day-server.test.ts
// 코스 화면이 「이야기가 나오는 날」을 미리 알게: 마침 화면과 같은 고르기로 오늘의 책을 보고, 이야기가 있는 책일 때만 id(M5).
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('../today-book-server', () => ({ loadDayBookFor: vi.fn() }))
import { loadStoryBookId } from '../story-day-server'
import { WATCH_STORIES } from '@/lib/play-content/watch-story'

const ON = { PLAY_MOTION_ENABLED: '1', PLAY_STORY_VIDEO_BASE: 'https://cdn.example/v1' }
const now = new Date('2026-12-26T09:00:00+09:00')
const dayBook = (id: string | null) => vi.fn(async () => ({ todayBook: id ? { book: { id } } : null, pictureWalks: [] })) as never

describe('loadStoryBookId', () => {
  it('이야기가 있는 책이면 그 id · 지금 코스를 마친 것으로 고른다', async () => {
    const load = dayBook(WATCH_STORIES[0].bookId)
    expect(await loadStoryBookId('c1', 'course-1', now, ON, load)).toBe(WATCH_STORIES[0].bookId)
    expect(load).toHaveBeenCalledWith('complete', 'c1', now, 'course-1')
  })
  it('이야기 없는 책 · 책 없음 · 고르기 실패 → null', async () => {
    expect(await loadStoryBookId('c1', 'x', now, ON, dayBook('other'))).toBeNull()
    expect(await loadStoryBookId('c1', 'x', now, ON, dayBook(null))).toBeNull()
    expect(await loadStoryBookId('c1', 'x', now, ON, vi.fn(async () => { throw new Error('db') }) as never)).toBeNull()
  })
  it('영상 주소가 없으면 고르지도 않는다', async () => {
    const load = dayBook(WATCH_STORIES[0].bookId)
    expect(await loadStoryBookId('c1', 'x', now, { PLAY_MOTION_ENABLED: '1' }, load)).toBeNull()
    expect(await loadStoryBookId('c1', 'x', now, { PLAY_STORY_VIDEO_BASE: 'https://cdn.example/v1' }, load)).toBeNull()
    expect(load).not.toHaveBeenCalled()
  })
})
