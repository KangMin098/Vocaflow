// apps/web/src/components/library/books/__tests__/BookDetailClient-toggle-failure.test.tsx
// Actual book toggle callbacks and rendered modal props; action, modal and React state boundaries only.
import { type ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChapterSet } from '../BookDetailClient'

const h = vi.hoisted(() => ({
  frame: { slots: [] as unknown[], cursor: 0 },
  pending: [] as Promise<unknown>[],
  subscribe: vi.fn<[string], Promise<{ ok: boolean; reason?: string; message?: string }>>(),
  unsubscribe: vi.fn<[string], Promise<{ ok: boolean; reason?: string; message?: string }>>(),
  modal: null as null | { set: ChapterSet | null; isPending: boolean; isSubscribed: boolean; errorMessage?: string | null; onToggle: (set: ChapterSet) => void },
}))

vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useState: (initial: unknown) => {
    const index = h.frame.cursor++
    if (!(index in h.frame.slots)) h.frame.slots[index] = typeof initial === 'function' ? initial() : initial
    return [h.frame.slots[index], (next: unknown) => {
      h.frame.slots[index] = typeof next === 'function' ? next(h.frame.slots[index]) : next
    }]
  },
  useTransition: () => [false, (action: () => unknown) => {
    const pending = Promise.resolve(action())
    void pending.catch(() => {})
    h.pending.push(pending)
  }],
}))
vi.mock('@/app/(main)/library/vocab/actions', () => ({ subscribeSet: h.subscribe, unsubscribeSet: h.unsubscribe }))
vi.mock('@/components/game/CourseLauncher', () => ({ default: () => null }))
vi.mock('@/components/library/vocab/VocabSetPreviewModal', () => ({
  VocabSetPreviewModal: (props: NonNullable<typeof h.modal>) => {
    h.modal = props
    return props.set ? <output data-pending={props.isPending} data-subscribed={props.isSubscribed}>{props.errorMessage}</output> : null
  },
}))

import { BookDetailClient } from '../BookDetailClient'

const SET: ChapterSet = {
  id: 'set-1', title: 'Chapter words', description: null, category: 'themed', categoryNode: null,
  additionalCategoryIds: [], cefrLevel: 'B1', coverEmoji: null, sortOrder: 0, wordCount: 8,
  subscriberCount: 0, createdAt: '2026-11-01T00:00:00Z', kind: null, coverImageUrl: null,
  coverImageMeta: null, brandFingerprint: null, ladderStep: null, brandFamily: null,
  brandLockup: null, slug: null, imprintCode: null, qa: null, level: null,
  chapterIdx: 1, curationQuery: {},
}

function button(node: unknown, match: (props: Record<string, unknown>) => boolean): ReactElement<{ onClick: () => void }> | undefined {
  if (Array.isArray(node)) return node.map((child) => button(child, match)).find(Boolean)
  if (!node || typeof node !== 'object' || !('props' in node)) return undefined
  const element = node as ReactElement<Record<string, unknown>>
  if (element.type === 'button' && match(element.props)) return element as ReactElement<{ onClick: () => void }>
  return button(element.props.children, match)
}

function screen(subscribed: boolean, isLoggedIn = true) {
  const props = { bookId: 'book-1', bookVLevel: 4, chapterSets: [SET], subscribedIds: subscribed ? [SET.id] : [], isLoggedIn }
  const render = () => {
    h.frame.cursor = 0
    const view = BookDetailClient(props)
    return { view, html: renderToString(view) }
  }
  button(render().view, (p) => p['aria-expanded'] === false)!.props.onClick()
  button(render().view, (p) => p['aria-label'] === 'Ch.1 — 8단어 미리보기')!.props.onClick()
  render()
  return {
    render, toggle: () => h.modal!.onToggle(SET),
    reopen: () => {
      button(render().view, (p) => p['aria-label'] === 'Ch.1 — 8단어 미리보기')!.props.onClick()
      render()
    },
  }
}

beforeEach(() => {
  h.frame = { slots: [], cursor: 0 }
  h.pending = []
  h.modal = null
  h.subscribe.mockReset().mockResolvedValue({ ok: true })
  h.unsubscribe.mockReset().mockResolvedValue({ ok: true })
})

describe('book chapter vocabulary toggle recovery', () => {
  for (const subscribed of [false, true]) {
    it.each(['reject', 'returned failure'])('subscribed=' + subscribed + ': %s unlocks the same preview action and permits a successful retry', async (outcome) => {
      const action = subscribed ? h.unsubscribe : h.subscribe
      if (outcome === 'reject') action.mockRejectedValueOnce(new Error('private SQL identifier and URL'))
      else action.mockResolvedValueOnce({ ok: false, reason: 'error', message: 'private SQL identifier and URL' })
      const current = screen(subscribed)
      current.toggle()
      expect(current.render().html).toContain('data-pending="true"')
      const results = await Promise.allSettled(h.pending)
      expect(results.every((result) => result.status === 'fulfilled')).toBe(true)
      expect(current.render().html).toContain('data-pending="false"')
      expect(h.modal!.isSubscribed).toBe(subscribed)
      expect(h.modal!.errorMessage).toBe('단어장 변경 결과를 확인하지 못했어요. 다시 시도해 주세요.')
      expect(current.render().html).not.toContain('private SQL identifier and URL')
      expect(action).toHaveBeenCalledTimes(1)
      current.toggle()
      expect(current.render().html).not.toContain('단어장 변경 결과')
      await Promise.allSettled(h.pending)
      current.render()
      expect(h.modal!.isPending).toBe(false)
      expect(h.modal!.isSubscribed).toBe(!subscribed)
      expect(action).toHaveBeenCalledTimes(2)
      expect(action).toHaveBeenLastCalledWith(SET.id)
      expect(h.modal!.errorMessage).toBeNull()
    })

    it('subscribed=' + subscribed + ': success updates only the confirmed state', async () => {
      const current = screen(subscribed)
      current.toggle()
      await Promise.allSettled(h.pending)
      current.render()
      expect(h.modal!.isPending).toBe(false)
      expect(h.modal!.isSubscribed).toBe(!subscribed)
      expect(h.modal!.errorMessage).toBeNull()
    })
  }

  it('an anonymous preview does not invoke either action', () => {
    const current = screen(false, false)
    current.toggle()
    current.render()
    expect(h.modal!.isPending).toBe(false)
    expect(h.subscribe).not.toHaveBeenCalled()
    expect(h.unsubscribe).not.toHaveBeenCalled()
    expect(h.modal!.errorMessage).toBeNull()
  })

  it('reopening a chapter preview clears its old error without changing the subscription', async () => {
    h.subscribe.mockResolvedValueOnce({ ok: false })
    const current = screen(false)
    current.toggle()
    await Promise.allSettled(h.pending)
    current.render()
    expect(h.modal!.errorMessage).toBeTruthy()
    current.reopen()
    expect(h.modal!.errorMessage).toBeNull()
    expect(h.modal!.isSubscribed).toBe(false)
  })
})
