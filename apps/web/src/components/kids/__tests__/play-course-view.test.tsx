// apps/web/src/components/kids/__tests__/play-course-view.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { PLAY_COMMAND_NAMES, type PlayCommands } from '@/lib/play-port/contract'

const seen = vi.hoisted(() => ({ props: null as null | Record<string, (...args: unknown[]) => unknown> }))
vi.mock('../KidsApp', () => ({ KidsCoursePlayer: (props: Record<string, (...args: unknown[]) => unknown>) => { seen.props = props; return null }, KidsComplete: () => null, KidsHome: () => null }))
vi.mock('../KidsUnitQuiz', () => ({ KidsUnitQuiz: () => null, KidsQuizSupport: () => null }))
import { PlayCourseView } from '../PlayCourseView'

describe('PlayCourseView', () => {
  it('binds child and course into progress, book and begin commands', async () => {
    const calls: [string, unknown[]][] = []
    const port = Object.fromEntries(PLAY_COMMAND_NAMES.map(name => [name, (...args: unknown[]) => { calls.push([name, args]); return Promise.resolve() }])) as unknown as PlayCommands
    const host = document.createElement('div'); const root = createRoot(host)
    act(() => root.render(<PlayCourseView port={port} data={{ view: 'player', key: 'k', childId: 'child-a', course: { id: 'c1', revision: '2' } as never, rewardsEnabled: true, initialProgress: 1 }} />))
    await seen.props!.onProgress(3)
    await seen.props!.onCourseBegin()
    await seen.props!.onBookPage('read', 1)
    expect(calls).toEqual([['saveProgress', ['child-a', 'c1', '2', 3]], ['beginCourse', ['child-a', 'c1', '2']], ['recordBookPage', ['child-a', 'c1', '2', 'read', 1]]])
    act(() => root.render(<PlayCourseView port={port} data={{ view: 'player', key: 'k', childId: 'child-a', course: { id: 'c1', revision: '2' } as never, rewardsEnabled: false, initialProgress: 1 }} />))
    expect(seen.props!.onCourseBegin).toBeUndefined()
    expect(seen.props!.onBookPage).toBeUndefined()
    act(() => root.unmount())
  })
})
