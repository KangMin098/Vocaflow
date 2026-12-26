// apps/web/src/lib/play-content/__tests__/watch-first-time.test.ts
// M5(27차 조율 22:40): 보는 이야기는 그 책을 처음 펼칠 때 한 번만 · 이야기가 나오는 날 판정.
import { describe, expect, it } from 'vitest'
import { isStoryDay, markWatchSeen, readWatchSeen, watchFirstTime, watchSeenKey, WATCH_STORIES } from '../watch-story'

const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } }
const story = WATCH_STORIES[0]

describe('처음 펼칠 때 한 번만', () => {
  it('처음에는 튼다 · 적은 뒤에는 안 튼다 · 가장 이른 날을 지킨다', () => {
    const s = memory()
    expect(watchFirstTime(story, readWatchSeen(s, 'c1'))).toBe(true)
    expect(markWatchSeen(s, 'c1', story.storyId, '2026-12-26')).toBe(true)
    expect(watchFirstTime(story, readWatchSeen(s, 'c1'))).toBe(false)
    markWatchSeen(s, 'c1', story.storyId, '2026-12-30')
    expect(readWatchSeen(s, 'c1')[story.storyId]).toBe('2026-12-26')
    expect(watchFirstTime(story, readWatchSeen(s, 'c2'))).toBe(true) // 아이마다 따로
  })
  it('이야기가 없으면 틀지 않는다 · 저장소가 없거나 깨졌으면 지금처럼 튼다', () => {
    expect(watchFirstTime(null, {})).toBe(false)
    expect(watchFirstTime(story, readWatchSeen(null, 'c1'))).toBe(true)
    const s = memory(); s.setItem(watchSeenKey('c1'), '{bad'); expect(readWatchSeen(s, 'c1')).toEqual({})
    s.setItem(watchSeenKey('c1'), JSON.stringify({ [story.storyId]: 'yesterday', x: 3 })); expect(readWatchSeen(s, 'c1')).toEqual({})
    expect(markWatchSeen(null, 'c1', story.storyId, '2026-12-26')).toBe(false)
    expect(markWatchSeen(memory(), '', story.storyId, '2026-12-26')).toBe(false)
  })
  it('이야기가 나오는 날: 아직 안 틀었거나 오늘 처음 틀었을 때', () => {
    expect(isStoryDay(story, {}, '2026-12-26')).toBe(true)
    expect(isStoryDay(story, { [story.storyId]: '2026-12-26' }, '2026-12-26')).toBe(true)
    expect(isStoryDay(story, { [story.storyId]: '2026-12-25' }, '2026-12-26')).toBe(false)
    expect(isStoryDay(null, {}, '2026-12-26')).toBe(false)
  })
})
