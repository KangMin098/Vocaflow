// apps/web/src/components/kids/__tests__/play-guardian-planning.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayLearningPlan } from '../PlayLearningPlan'
import { PlayCurriculumPreview } from '../PlayCurriculumPreview'
import type { PlayLearningScheduleState } from '@/app/kids/_data/learning-schedule'
import type { PlayGuardianPreview } from '@/lib/play-content/guardian-preview'

const analytics = vi.hoisted(() => ({ track: vi.fn() }))
vi.mock('@/lib/analytics/client', () => analytics)
const ready = (): PlayLearningScheduleState => ({ available: true, reason: 'ready', schedule: { days: [1, 3, 5], startMinute: 1020, endMinute: 1080 } })
let host: HTMLDivElement, root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
async function render(node: React.ReactNode) { await act(async () => root.render(node)) }
async function submit() { await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) }) }
function input(label: string) { return [...host.querySelectorAll('label')].find(item => item.textContent === label)!.querySelector('input')! }
async function value(label: string, text: string) { await act(async () => { const field = input(label); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, text); field.dispatchEvent(new Event('input', { bubbles: true })); field.dispatchEvent(new Event('change', { bubbles: true })) }) }

describe('guardian learning preferences', () => {
  it('initializes a newly available schedule once without replacing an open draft', async () => {
    const save = vi.fn()
    await render(<PlayLearningPlan state={{ available: false, schedule: null, reason: 'source_unavailable' }} onSave={save} />)
    await render(<PlayLearningPlan state={ready()} onSave={save} />)
    expect(input('시작 시간').value).toBe('17:00')
    await value('시작 시간', '17:30')
    await render(<PlayLearningPlan state={ready()} onSave={save} />)
    expect(input('시작 시간').value).toBe('17:30')
  })
  it('renders saved weekdays and KST times without imposing an access restriction', async () => {
    await render(<PlayLearningPlan state={ready()} onSave={vi.fn()} />)
    expect([...host.querySelectorAll<HTMLInputElement>('input[type=checkbox]')].filter(item => item.checked)).toHaveLength(3)
    expect(input('시작 시간').value).toBe('17:00')
    expect(host.textContent).toContain('다른 날에도 하루 한 코스를 할 수 있고')
    expect(host.textContent).toContain('알림 발송은 포함하지 않습니다.')
  })
  it('fails closed when migration or callback is unavailable', async () => {
    await render(<PlayLearningPlan state={{ available: false, schedule: null, reason: 'source_unavailable' }} />)
    expect(host.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(true)
    expect(host.textContent).toContain('저장을 아직 사용할 수 없습니다')
  })
  it('rejects an empty week before calling the server', async () => {
    const save = vi.fn(); await render(<PlayLearningPlan state={ready()} onSave={save} />)
    for (const checkbox of [...host.querySelectorAll<HTMLInputElement>('input[type=checkbox]')].filter(item => item.checked)) await act(async () => checkbox.click())
    await submit(); expect(save).not.toHaveBeenCalled()
    expect(host.querySelector('[role=alert]')?.textContent).toContain('요일을 하나 이상')
  })
  it('rejects reversed or incomplete times and retains the draft', async () => {
    const save = vi.fn(); await render(<PlayLearningPlan state={ready()} onSave={save} />)
    await value('시작 시간', '19:00'); await submit(); expect(save).not.toHaveBeenCalled()
    expect(host.querySelector('[role=alert]')?.textContent).toContain('마치는 시간을 더 늦게')
    await value('시작 시간', ''); await submit(); expect(save).not.toHaveBeenCalled()
  })
  it('serializes a valid plan, suppresses duplicate submits and preserves failed input for retry', async () => {
    let resolve!: (value: PlayLearningScheduleState) => void
    const save = vi.fn().mockRejectedValueOnce(new Error('offline')).mockImplementationOnce(() => new Promise(done => { resolve = done }))
    await render(<PlayLearningPlan state={ready()} onSave={save} />)
    await value('시작 시간', '17:30'); await value('마치는 시간', '18:15'); await submit()
    expect(save).toHaveBeenLastCalledWith({ days: [1, 3, 5], startMinute: 1050, endMinute: 1095 })
    expect(input('시작 시간').value).toBe('17:30')
    expect(host.querySelector('[role=alert]')?.textContent).toContain('입력은 그대로')
    await act(async () => { const form = host.querySelector('form')!; form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
    expect(save).toHaveBeenCalledTimes(2)
    expect(host.querySelector<HTMLFieldSetElement>('fieldset')!.disabled).toBe(true)
    await act(async () => resolve({ ...ready(), schedule: { days: [1, 3, 5], startMinute: 1050, endMinute: 1095 } }))
    expect(host.textContent).toContain('학습 계획을 저장했어요.')
    expect(analytics.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'guardian_schedule', activity: 'none' } })
  })
  it('allows an explicitly unspecified time window', async () => {
    const save = vi.fn().mockResolvedValue({ ...ready(), schedule: { days: [1, 3, 5], startMinute: null, endMinute: null } })
    await render(<PlayLearningPlan state={ready()} onSave={save} />)
    await act(async () => [...host.querySelectorAll('button')].find(item => item.textContent === '시간대 정하지 않기')!.click())
    await submit(); expect(save).toHaveBeenCalledWith({ days: [1, 3, 5], startMinute: null, endMinute: null })
  })
  it('ignores late success after the guardian panel closes', async () => {
    let resolve!: (value: PlayLearningScheduleState) => void
    const save = vi.fn().mockImplementation(() => new Promise(done => { resolve = done }))
    await render(<PlayLearningPlan state={ready()} onSave={save} />); await submit()
    await render(<div>닫힘</div>); await act(async () => resolve(ready()))
    expect(host.textContent).toBe('닫힘'); expect(analytics.track).not.toHaveBeenCalled()
  })
})

describe('published curriculum preview', () => {
  const preview: PlayGuardianPreview[] = [{ islandId: 'sound', title: '소리 섬', levels: [{ id: 'one', title: '첫 묶음', vLevel: 0, units: [{ id: 'sun', title: '하늘', courseCount: 5, words: [{ word: 'sun', ko: '해' }], books: [{ courseId: 'day5', title: '하늘 이야기', pageCount: 3 }] }] }, { id: 'two', title: '다음 묶음', vLevel: 0, units: [{ id: 'colors', title: '색깔', courseCount: 2, words: [{ word: 'red', ko: '빨강' }], books: [] }] }] }]
  it('starts at the current unit and changes the actual words/books with the selected bundle', async () => {
    await render(<PlayCurriculumPreview preview={preview} currentUnitId="sun" />)
    expect(host.textContent).toContain('하늘 이야기 · 3장면'); expect(host.textContent).toContain('sun · 해')
    expect(host.textContent).toContain('코스 5개')
    await act(async () => { const select = host.querySelector('select')!; select.value = 'two'; select.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(host.textContent).toContain('red · 빨강'); expect(host.textContent).not.toContain('하늘 이야기')
    expect(host.textContent).toContain('코스 2개'); expect(host.textContent).toContain('그림책 활동이 없습니다')
    expect(analytics.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'guardian_preview', activity: 'none' } })
  })
  it('keeps missing content distinct from zero learning results', async () => {
    await render(<PlayCurriculumPreview currentUnitId={null} />)
    expect(host.textContent).toContain('커리큘럼을 아직 확인하지 못했습니다')
    expect(host.querySelectorAll('select')).toHaveLength(0)
  })
})
