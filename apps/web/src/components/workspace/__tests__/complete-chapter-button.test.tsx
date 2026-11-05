// apps/web/src/components/workspace/__tests__/complete-chapter-button.test.tsx
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'
import type { CompleteChapterResult } from '@/lib/library/complete-chapter'

const h = vi.hoisted(() => ({
  frame: { slots: [] as unknown[], cursor: 0, effects: [] as Array<() => void | (() => void)> },
  refresh: vi.fn(),
}))
vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useState: (initial: unknown) => {
    const frame = h.frame
    const index = frame.cursor++
    if (!(index in frame.slots)) frame.slots[index] = initial
    return [frame.slots[index], (value: unknown) => { frame.slots[index] = value }]
  },
  useRef: (initial: unknown) => {
    const index = h.frame.cursor++
    if (!(index in h.frame.slots)) h.frame.slots[index] = { current: initial }
    return h.frame.slots[index]
  },
  useEffect: (effect: () => void | (() => void)) => { h.frame.effects.push(effect) },
  useTransition: () => [false, (action: () => void) => action()],
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: h.refresh, push: vi.fn() }) }))
vi.mock('@/lib/library/complete-chapter', () => ({ completeChapter: () => { throw new Error('UNEXPECTED_RECORD_ACTION') } }))

import { ChapterCompleteAction, CompleteChapterButton } from '../CompleteChapterButton'

beforeEach(() => {
  h.frame = { slots: [], cursor: 0, effects: [] }
  h.refresh.mockReset()
})

function deferred() {
  let resolve!: (value: CompleteChapterResult) => void
  let reject!: (error: Error) => void
  const promise = new Promise<CompleteChapterResult>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
const SUCCESS: CompleteChapterResult = { ok: true, alreadyCompleted: false, nextChapterTextId: 'next', bookCompleted: false }
const flush = async () => { await Promise.resolve(); await Promise.resolve() }

// Isolated effect setup/cleanup runs the actual component callback and completion controller; no browser or record action.
function mount(textId: string, complete: (id: string) => Promise<CompleteChapterResult>, strictReplay = false) {
  h.frame = { slots: [], cursor: 0, effects: [] }
  const view = CompleteChapterButton({ textId, currentStatus: 'in_progress', complete }) as ReactElement<{ onComplete: () => void }>
  const setup = () => h.frame.effects.map((effect) => effect()).filter((cleanup): cleanup is () => void => typeof cleanup === 'function')
  let cleanups = setup()
  if (strictReplay) {
    cleanups.forEach((cleanup) => cleanup())
    cleanups = setup()
  }
  return { start: () => view.props.onComplete(), leave: () => cleanups.forEach((cleanup) => cleanup()) }
}

describe('completion callback lifetime', () => {
  it.each(['success', 'failed', 'rejected'] as const)('leaving during a request prevents a late %s response from refreshing the new screen', async (outcome) => {
    const pending = deferred()
    const complete = vi.fn(() => pending.promise)
    const screen = mount('chapter-A', complete)
    screen.start()
    screen.leave()
    if (outcome === 'rejected') pending.reject(new Error('fixture network error'))
    else pending.resolve({ ...SUCCESS, ok: outcome === 'success' })
    await flush()
    expect(complete).toHaveBeenCalledTimes(1)
    expect(complete).toHaveBeenCalledWith('chapter-A')
    expect(h.refresh).not.toHaveBeenCalled()
  })

  it('returning to the same chapter accepts only the new screen response', async () => {
    const oldRequest = deferred()
    const oldScreen = mount('chapter-A', () => oldRequest.promise)
    oldScreen.start()
    oldScreen.leave()
    const newRequest = deferred()
    const newScreen = mount('chapter-A', () => newRequest.promise)
    newScreen.start()
    oldRequest.resolve(SUCCESS)
    await flush()
    expect(h.refresh).not.toHaveBeenCalled()
    newRequest.resolve(SUCCESS)
    await flush()
    expect(h.refresh).toHaveBeenCalledTimes(1)
  })

  it.each([false, true])('keeps the mounted completion refresh, including Strict Mode setup replay: %s', async (strictReplay) => {
    const pending = deferred()
    const screen = mount('chapter-A', () => pending.promise, strictReplay)
    screen.start()
    pending.resolve(SUCCESS)
    await flush()
    expect(h.refresh).toHaveBeenCalledTimes(1)
    screen.leave()
  })
})

describe('ChapterCompleteAction 마크업', () => {
  it('기본: 44px 완료 버튼 · 보이는 focus · 오류 없음', () => {
    const html = renderToString(<ChapterCompleteAction phase="idle" onComplete={() => {}} />)
    expect(html).toContain('이 장 완료')
    expect(html).toContain('min-h-[44px]')
    expect(html).toContain('focus-visible:ring-2')
    expect(html).not.toContain('role="alert"')
    expect(html).not.toContain('aria-busy')
  })
  it('저장 중: aria-busy · aria-disabled(포커스 유지) · 상태 알림', () => {
    const html = renderToString(<ChapterCompleteAction phase="submitting" onComplete={() => {}} />)
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('aria-disabled="true"')
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""/)
    expect(html).toContain('완료 표시를 저장하는 중')
  })
  it('실패: role=alert 안내 · 읽기 위치 보존 문구 · 다시 시도', () => {
    const html = renderToString(<ChapterCompleteAction phase="failed" onComplete={() => {}} />)
    expect(html).toContain('role="alert"')
    expect(html).toContain('읽던 곳은 그대로예요')
    expect(html).toContain('다시 시도')
  })
})

describe('reopened read completion state', () => {
  it.each(['completed', 'conquered'] as const)('keeps %s chapters completed without offering a repeat completion write', (currentStatus) => {
    const complete = vi.fn()
    const view = CompleteChapterButton({ textId: 'chapter-A', currentStatus, complete })
    const html = renderToString(view)
    expect(html).toContain('완료됨')
    expect(html).toContain('role="status"')
    expect(html).not.toContain('data-testid="complete-chapter"')
    expect(html).not.toContain('이 장 완료')
    expect(complete).not.toHaveBeenCalled()
    expect(h.refresh).not.toHaveBeenCalled()
  })

  it.each(['not_started', 'in_progress', 'extracted'] as const)('preserves the explicit completion action for unfinished %s chapters', (currentStatus) => {
    const complete = vi.fn()
    const view = CompleteChapterButton({ textId: 'chapter-A', currentStatus, complete })
    const html = renderToString(view)
    expect(html).toContain('data-testid="complete-chapter"')
    expect(html).toContain('이 장 완료')
    expect(html).not.toContain('완료됨')
    expect(complete).not.toHaveBeenCalled()
    expect(h.refresh).not.toHaveBeenCalled()
  })
})
