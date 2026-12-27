// apps/web/src/components/kids/papercut/motion/day/__tests__/course-game-offer.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import type { PlayCommands } from '@/lib/play-port/contract'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { CourseGameOffer } from '../CourseGameOffer'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { PlayCourseView } from '@/components/kids/PlayCourseView'

vi.mock('@/components/kids/PlayCompleteView', () => ({ PlayCourseFinish: () => <button>Read</button> }))
vi.mock('@/components/kids/KidsApp', () => ({ KidsHome: () => null, KidsCoursePlayer: () => null }))
vi.mock('@/components/kids/KidsUnitQuiz', () => ({}))

const course = buildLetterIsland().courses.find(c => c.id === 'i2-l06-u6-day-1')!
afterEach(() => { vi.unstubAllGlobals() })

it.each(['disabled', 'missing', 'html', 'ready'])('완료 화면과 책을 유지하고 준비된 날만 한 판을 권한다 (%s)', async state => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const head = vi.fn(async (url: string) => ({
    ok: state !== 'missing', redirected: false,
    headers: new Headers({ 'content-type': state === 'html' ? 'text/html' : url.endsWith('.webp') ? 'image/webp' : 'audio/wav' }),
  }))
  vi.stubGlobal('fetch', head)
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    await act(async () => root.render(<PlayCourseView data={{
      view: 'complete', key: course.id, course, childId: '', rewardsEnabled: false,
      ...(state === 'disabled' ? {} : { motion: { gate: true } }),
    }} port={{} as PlayCommands} />))
    expect(host.textContent).toContain('Read')
    expect(host.querySelectorAll('.pg-offer')).toHaveLength(state === 'ready' ? 1 : 0)
    expect(host.querySelector('[data-gate-offer]')).toBeNull()
    expect(host.querySelector('dialog[open]')).toBeNull()
    if (state === 'disabled') expect(head).not.toHaveBeenCalled()
    else expect(head).toHaveBeenCalledWith(expect.stringMatching(/^\/kids\//), expect.objectContaining({ method: 'HEAD' }))
  } finally {
    await act(async () => root.unmount())
  }
})

it.each(['i3-l11-u4-day-3', 'i3-l11-u6-day-4'])('%s 독립 평가나 연결 불일치 때는 자료 요청도 하지 않는다', async id => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const head = vi.fn(async () => ({ ok: false, headers: new Headers() }))
  vi.stubGlobal('fetch', head)
  const lesson = buildPhonicsIsland().courses.find(c => c.id === id)!
  const root = createRoot(document.createElement('div'))
  const link = {
    course: id, revision: lesson.revision, activity: lesson.activities.find(a => a.kind === 'word-change')!.id,
    pendingAssessment: false, Meaning: () => null,
  }
  try {
    for (const connection of [undefined, { ...link, course: 'other' }, { ...link, revision: 'other' },
      { ...link, activity: 'other' }, { ...link, pendingAssessment: true }]) {
      await act(async () => root.render(<CourseGameOffer course={lesson} gate={false} childId="" connection={connection} />))
      expect(head).not.toHaveBeenCalled()
    }
    await act(async () => root.render(<CourseGameOffer course={lesson} gate={false} childId="" connection={link} />))
    expect(head).toHaveBeenCalled()
  } finally {
    await act(async () => root.unmount())
  }
})
