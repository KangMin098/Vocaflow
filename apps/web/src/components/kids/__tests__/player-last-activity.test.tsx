// apps/web/src/components/kids/__tests__/player-last-activity.test.tsx
// @vitest-environment happy-dom
// 방법 정렬 9차: 코스 플레이어는 마지막 활동에 들어갈 때 한 번 onLastActivity 를 부른다(완료 화면 책 자리를 미리 받기). 그 전 활동에서는 부르지 않는다.
import React, { act } from 'react'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import type { KidsCourse } from '../contracts'

const mocks = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), retry: vi.fn(), track: vi.fn() }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play: mocks.play, stop: mocks.stop, retry: mocks.retry, failed: false, playing: false, activeSrc: null, position: () => 0 }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => '/kids' }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))
import { KidsCoursePlayer } from '../KidsApp'

const repo = path.resolve(__dirname, '../../../../../..')
const course = (JSON.parse(readFileSync(path.join(repo, 'scripts/kids/expansion/island-one.bundle.json'), 'utf8')) as { courses: KidsCourse[] }).courses[0]

async function mount(initialProgress: number, onLastActivity: () => void) {
  const host = document.createElement('div'); const root = createRoot(host)
  await act(async () => root.render(<KidsCoursePlayer course={course} initialProgress={initialProgress} onLastActivity={onLastActivity} />))
  return root
}

describe('코스 플레이어 — 마지막 활동 알림(9차)', () => {
  it('마지막 활동에 들어가면 한 번 부른다', async () => {
    const last = vi.fn()
    const root = await mount(course.activities.length - 1, last)
    expect(last).toHaveBeenCalledTimes(1)
    act(() => root.unmount())
  })

  it('그 전 활동에서는 부르지 않는다', async () => {
    const last = vi.fn()
    const root = await mount(0, last)
    expect(last).not.toHaveBeenCalled()
    act(() => root.unmount())
  })
})
