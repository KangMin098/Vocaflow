// apps/web/src/components/course/__tests__/course-progress.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CourseProgressSnapshot, CourseProgressCheck } from '@/lib/course/progress'
import { CourseProgress } from '../CourseProgress'

const mocks = vi.hoisted(() => ({ status: 'same', refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))
vi.mock('@/components/library/story/use-story-auth-guard', () => ({ useStoryAuthGuard: () => ({ status: mocks.status }) }))
const emptyCheck = (): CourseProgressCheck => ({ state: 'unanswered', correct: 0, total: 1, receipts: [], support: { state: 'none', causes: [], transferCorrect: null } })
function snapshot(): CourseProgressSnapshot {
  return { available: true, viewerId: 'private-owner', evidenceAvailable: true, catalog: [{ id: 'course-a', title: '발행된 읽기 과정', series: 'reader', volume_step: 0, units: [] }], course: {
    id: 'course-a', title: '문장과 문장 잇기', series: 'reader', volumeStep: 0, totalSteps: 5, completedSteps: 2, skippedSteps: 1, completionPercent: 40, totalUnits: 3, completedUnits: 1,
    next: { unitId: 'u2', stepId: 'u2-check', activity: 'check' },
    causes: [{ cause: 'structure', count: 1, repeated: false, unitIds: ['u1'], evidence: [{ unitId: 'u1', parentRecordId: 'private-parent', recordId: 'private-probe' }] }],
    units: [
      { id: 'u1', goal: '문장 속 원인과 결과', wordTags: ['because'], structureTags: ['인과 연결'], totalSteps: 2, completedSteps: 2, skippedSteps: 0, status: 'completed', steps: [{ id: 'u1-read', activity: 'read', minutes: 4, status: 'completed', isNext: false }, { id: 'u1-check', activity: 'check', minutes: 3, status: 'completed', isNext: false }], check: { state: 'recorded', correct: 1, total: 2, receipts: [{ itemId: 'private-item-1', recordId: 'private-record-1', correct: true }, { itemId: 'private-item-2', recordId: 'private-record-2', correct: false }], support: { state: 'complete', causes: ['structure'], transferCorrect: true } } },
      { id: 'u2', goal: '이어지는 문장의 뜻', wordTags: [], structureTags: [], totalSteps: 2, completedSteps: 0, skippedSteps: 1, status: 'in_progress', steps: [{ id: 'u2-read', activity: 'read', minutes: 4, status: 'skipped', isNext: false }, { id: 'u2-check', activity: 'check', minutes: 3, status: 'paused', isNext: true }], check: emptyCheck() },
      { id: 'u3', goal: '다른 글에서 연결 찾기', wordTags: [], structureTags: [], totalSteps: 1, completedSteps: 0, skippedSteps: 0, status: 'pending', steps: [{ id: 'u3-read', activity: 'read', minutes: 5, status: 'pending', isNext: false }], check: emptyCheck() },
    ],
  } }
}
let root: Root | null = null, container: HTMLDivElement
;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
async function render(data = snapshot(), props: Partial<React.ComponentProps<typeof CourseProgress>> = {}) {
  if (!root) { container = document.createElement('div'); document.body.append(container); root = createRoot(container) }
  await act(async () => root!.render(<CourseProgress snapshot={data} variant="map" {...props} />))
}
async function select(index: number) { await act(async () => container.querySelectorAll<HTMLButtonElement>('[data-testid="course-unit-node"]')[index].click()) }
beforeEach(() => { vi.clearAllMocks(); mocks.status = 'same' })
afterEach(async () => { if (root) await act(async () => root!.unmount()); root = null; container?.remove() })

describe('Course progress shared projection view', () => {
  it('keeps completed, skipped and paused steps distinct and initially selects the next unit', async () => {
    await render()
    expect(container.querySelector('[data-testid="course-unit-detail"]')?.textContent).toContain('이어지는 문장의 뜻')
    expect(container.querySelector('[data-step-state="skipped"]')?.textContent).toContain('건너뜀')
    expect(container.querySelector('[data-step-state="paused"]')?.textContent).toContain('이어하기')
    expect(container.querySelector('[aria-current="step"]')?.getAttribute('data-step-state')).toBe('paused')
    expect(container.querySelector('[data-testid="course-progress-totals"]')?.textContent).toContain('완료한 걸음2/ 5')
    expect(container.querySelector('[data-testid="course-progress-totals"]')?.textContent).toContain('건너뛴 걸음1')
    expect(container.querySelectorAll('a[href="/hub"]')).toHaveLength(2)
  })
  it('unit selection changes the path detail without changing aggregate progress', async () => {
    const data = snapshot(), original = structuredClone(data), onInteraction = vi.fn()
    await render(data, { onInteraction }); await select(0)
    expect(container.querySelector('[data-testid="course-unit-detail"]')?.textContent).toContain('문장 속 원인과 결과')
    expect(container.querySelectorAll('[data-step-state="completed"]')).toHaveLength(2)
    expect(container.querySelectorAll('[data-testid="course-unit-node"][aria-pressed="true"]')).toHaveLength(1)
    expect(onInteraction).toHaveBeenCalledWith('unit'); expect(data).toEqual(original)
  })
  it('shows original responses separately from assisted transfer and keeps private IDs out of the DOM', async () => {
    await render(); await select(0)
    expect(container.textContent).toContain('2문항 중 1문항 정답')
    expect(container.textContent).toContain('2개 응답 저장')
    expect(container.textContent).toContain('도움 뒤 새 글의 이번 문항을 맞혔어요.')
    expect(container.textContent).toContain('도움받은 수행은 독립 점검과 구분해요.')
    expect(container.innerHTML).not.toContain('private-')
    expect(container.querySelector('[data-testid="course-assisted-evidence"]')?.textContent).not.toContain('숙달 완료')
  })
  it('distinguishes partial response evidence from unanswered items', async () => {
    const data = snapshot(); data.course!.units[0].check.receipts.pop()
    await render(data); await select(0)
    expect(container.textContent).toContain('2문항 중 1문항 정답 · 1개 응답 저장')
    expect(container.querySelectorAll('[data-testid="course-check-evidence"] ol li')).toHaveLength(1)
    expect(container.querySelector('[data-testid="course-check-evidence"]')?.textContent).not.toContain('다시 확인할 응답')
  })
  it('growth renders only the supplied cause evidence and repeated flag', async () => {
    const data = snapshot()
    await render(data, { variant: 'growth' })
    expect(container.textContent).toContain('구조 · 1개 유닛에서 확인')
    expect(container.textContent).not.toContain('여러 유닛에서 반복')
    data.course!.causes[0].count = 2; data.course!.causes[0].repeated = true
    await render(data, { variant: 'growth' })
    expect(container.textContent).toContain('구조 · 2개 유닛에서 확인 · 여러 유닛에서 반복')
  })
  it('does not infer zero or correctness when evidence reads fail', async () => {
    const data = snapshot(); data.evidenceAvailable = false
    data.course!.units[1].check = { ...emptyCheck(), state: 'unavailable', support: { state: 'unavailable', causes: [], transferCorrect: null } }
    await render(data, { variant: 'growth' })
    expect(container.textContent).toContain('점검 근거를 불러오지 못했어요.')
    expect(container.textContent).toContain('정오를 추정하지 않아요.')
    expect(container.textContent).toContain('학습 지원 기록을 확인하지 못했어요.')
    expect(container.querySelector('[data-testid="course-check-evidence"]')?.textContent).not.toContain('문항 정답')
    expect(container.querySelector('[data-testid="course-progress-totals"]')).not.toBeNull()
  })
  it('offers retry without exposing stale totals on unavailable projection', async () => {
    const data = snapshot(); data.available = false; const onReload = vi.fn()
    await render(data, { onReload })
    expect(container.querySelector('[data-testid="course-progress-totals"]')).toBeNull()
    await act(async () => container.querySelector('button')!.click())
    expect(onReload).toHaveBeenCalledTimes(1)
  })
  it('hides personal evidence after an account switch and allows refresh', async () => {
    mocks.status = 'changed'; await render()
    expect(container.textContent).toContain('로그인 계정이 바뀌었어요.')
    expect(container.textContent).not.toContain('문장과 문장 잇기')
    await act(async () => container.querySelector('button')!.click()); expect(mocks.refresh).toHaveBeenCalledTimes(1)
  })
  it('lists available courses with a single destination for choosing one', async () => {
    const data = snapshot()
    data.course = null
    data.catalog = [...data.catalog, { ...data.catalog[0], id: 'second', title: '다른 과정' }]
    await render(data)
    expect(container.textContent).toContain('다른 과정')
    expect(container.textContent).toContain('발행된 읽기 과정')
    expect(container.querySelectorAll('a[href="/hub"]')).toHaveLength(1)
  })
  it('offers an actual catalog without fabricated personal progress when signed out', async () => {
    const data = snapshot(); data.viewerId = null; data.course = null
    await render(data)
    expect(container.textContent).toContain('발행된 읽기 과정')
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/login?next=%2Fhub')
    expect(container.querySelector('[data-testid="course-progress-totals"]')).toBeNull()
  })
  it('resets selected unit for a changed course and retains minimum target/focus contracts', async () => {
    await render(); await select(0)
    const next = snapshot(); next.course!.id = 'course-b'
    await render(next)
    expect(container.querySelector('[data-testid="course-unit-detail"]')?.textContent).toContain('이어지는 문장의 뜻')
    for (const button of container.querySelectorAll('button')) { expect(button.className).toContain('min-h-[72px]'); expect(button.className).toContain('focus-visible:outline') }
    for (const link of container.querySelectorAll('a')) { expect(link.className).toContain('min-h-[44px]'); expect(link.className).toContain('focus-visible:outline') }
    expect(container.querySelector('section')?.className).toContain('break-keep')
  })
  it('does not equate the end of the navigation path with full completion', async () => {
    const data = snapshot(); data.course!.next = null
    await render(data)
    expect(container.textContent).toContain('오늘에서 과정 고르기')
    expect(container.querySelector('[data-testid="course-progress-totals"]')?.textContent).toContain('완료한 유닛1/ 3')
    expect(container.textContent).not.toContain('모든 유닛 완료')
  })
})
