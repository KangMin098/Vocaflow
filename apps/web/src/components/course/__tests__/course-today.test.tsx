// apps/web/src/components/course/__tests__/course-today.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { CourseSnapshot, CourseOutcome } from '@/lib/course/model'
import { CourseTodayClient } from '../CourseTodayClient'

const mocks = vi.hoisted(() => ({ register: vi.fn(), open: vi.fn(), save: vi.fn(), grade: vi.fn(), refresh: vi.fn(), track: vi.fn(), status: 'same' }))
;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))
vi.mock('@/lib/course/actions', () => ({ registerCourse: mocks.register, openCourseStep: mocks.open, saveCourseOutcome: mocks.save, gradeCourseItem: mocks.grade }))
vi.mock('@/components/library/story/use-story-auth-guard', () => ({ useStoryAuthGuard: () => ({ status: mocks.status, guard: { token: () => 0, isCurrent: () => mocks.status === 'same' } }) }))
vi.mock('@/components/practice/DcpPlayer', () => ({ DcpPlayer: ({ items, doneSlot }: { items: { id: string }[]; doneSlot: React.ReactNode }) => <div><p>현재 문항 {items[0].id}</p>{doneSlot}</div> }))
vi.mock('../CourseUnitCheck', () => ({ CourseUnitCheck: () => <div data-testid="unit-check-integration" /> }))

const snapshot: CourseSnapshot = {
  viewerId: 'owner', available: true, enrollment: { course_id: 'reading-2', active: true, budget_minutes: 20 }, outcomes: [],
  courses: [{ id: 'reading-2', series: 'reading', volume_step: 2, title: '읽기 과정', units: [{ id: 'u1', goal: '원인과 결과 찾기', wordTags: [], structureTags: [],
    steps: [{ id: 's1', activity: 'syntax', materialId: 'source', itemIds: ['first', 'second'], minutes: 10 }] }] }],
}
const outcome: CourseOutcome = { attempt_id: 'attempt', course_id: 'reading-2', unit_id: 'u1', step_id: 's1', activity: 'syntax', status: 'paused', elapsed_ms: 100,
  resume: { index: 1, itemId: 'second' }, evidence: [{ itemId: 'first', recordId: 'record' }], revision: 1, updated_at: '2026-12-01T00:00:00Z' }

let root: Root
let container: HTMLDivElement
async function render(element: React.ReactNode) {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => { root.render(element) })
}
function button(label: string) {
  const found = Array.from(container.querySelectorAll('button')).find(b => b.textContent === label)
  if (!found) throw new Error(`Missing button: ${label}`)
  return found
}
async function click(label: string) { await act(async () => { button(label).click() }) }
beforeEach(() => { vi.clearAllMocks(); mocks.status = 'same' })
afterEach(async () => { if (root) await act(async () => root.unmount()); container?.remove() })

it('places the learner plan before the optional course launch', async () => {
  await render(<CourseTodayClient snapshot={snapshot} priority="plan" />)
  const plan = container.querySelector('a[href="/plan"]')!
  const start = button('과정 걸음 시작')
  expect(plan.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

it('opens the persisted current question and keeps it visible on failed save', async () => {
  mocks.open.mockResolvedValue({ ok: true, outcome, items: [{ id: 'first' }, { id: 'second' }] })
  mocks.save.mockResolvedValue({ ok: false, error: '저장을 확인하지 못했어요' })
  await render(<CourseTodayClient snapshot={snapshot} priority="course" clock={() => 1000} />)
  await click('과정 걸음 시작')
  expect(container.textContent).toContain('현재 문항 second')
  await click('걸음 마치기')
  expect(container.querySelector('[role="alert"]')).toBeTruthy()
  expect(container.textContent).toContain('현재 문항 second')
  expect(mocks.save).toHaveBeenCalledWith('owner', expect.objectContaining({ attempt_id: 'attempt', revision: 1, status: 'completed', resume: { index: 2, itemId: null } }))
  expect(mocks.refresh).not.toHaveBeenCalled()
})

it('saves chosen budget and free-learning choice without deleting records', async () => {
  mocks.register.mockResolvedValue({ ok: true })
  await render(<CourseTodayClient snapshot={snapshot} priority="course" />)
  await act(async () => {
    const select = container.querySelector('select')!
    select.value = ''
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await click('60분')
  await click('선택 저장')
  expect(mocks.register).toHaveBeenCalledWith('owner', null, 60)
  expect(mocks.track).toHaveBeenCalledWith({ name: 'course_viewed', props: { enrolled: true, priority: 'course' } })
  expect(mocks.track).toHaveBeenCalledWith({ name: 'course_action', props: { action: 'register', budget: 60 } })
  expect(mocks.refresh).toHaveBeenCalledOnce()
})

it('hides course and question data when the browser account changes', async () => {
  mocks.status = 'changed'
  await render(<CourseTodayClient snapshot={snapshot} priority="course" />)
  expect(container.textContent).not.toContain('원인과 결과 찾기')
  expect(container.querySelector('button')).toBeNull()
  expect(container.querySelector('[role="status"]')?.textContent).toContain('계정이 바뀌었어요')
})

it('allows free learning when the enrolled course is withdrawn and the catalog is empty', async () => {
  mocks.register.mockResolvedValue({ ok: true })
  await render(<CourseTodayClient snapshot={{ ...snapshot, courses: [] }} priority="course" />)
  expect(container.textContent).toContain('선택한 과정은 지금 열 수 없어요')
  await click('선택 저장')
  expect(mocks.register).toHaveBeenCalledWith('owner', null, 20)
})
