// apps/web/src/components/library/books/__tests__/BookDetailClient-import-pending.test.tsx
// 서버가 가려낸 챕터 세트 담기 부분 성공(importPendingIds) — 새로고침 뒤에도 「구독 중」 대신 「다시 담기」.
//   (a) SSR: 구독 목록에 있어도 지역 구독 상태에 올리지 않는다 — 칩에 「다시 담기」, 구독 수에서 제외, 미리보기는 부분 성공 문구 + importPending
//   (b) 「다시 담기」(같은 onToggle)가 subscribeSet 을 다시 부르고 성공하면 구독 중으로 올리고 표지를 거둔다
//   (c) 이 세션의 부분 성공 응답(subscribed:true)도 같은 표지를 올린다
import { type ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChapterSet } from '../BookDetailClient'
import { IMPORT_PENDING_COPY } from '@/components/library/vocab/subscribe-outcome'

const h = vi.hoisted(() => ({
  frame: { slots: [] as unknown[], cursor: 0 },
  pending: [] as Promise<unknown>[],
  subscribe: vi.fn<[string], Promise<{ ok: boolean; reason?: string; message?: string; subscribed?: true }>>(),
  unsubscribe: vi.fn<[string], Promise<{ ok: boolean; reason?: string; message?: string }>>(),
  modal: null as null | { set: ChapterSet | null; isPending: boolean; isSubscribed: boolean; errorMessage?: string | null; importPending?: boolean; onToggle: (set: ChapterSet) => void },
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
    return props.set ? <output data-subscribed={props.isSubscribed} data-import-pending={props.importPending}>{props.errorMessage}</output> : null
  },
}))

import { BookDetailClient } from '../BookDetailClient'

const base = {
  title: 'Chapter words', description: null, category: 'themed' as const, categoryNode: null,
  additionalCategoryIds: [], cefrLevel: 'B1', coverEmoji: null, sortOrder: 0, wordCount: 30,
  subscriberCount: 0, createdAt: '2026-11-01T00:00:00Z', kind: null, coverImageUrl: null,
  coverImageMeta: null, brandFingerprint: null, ladderStep: null, brandFamily: null,
  brandLockup: null, slug: null, imprintCode: null, qa: null, level: null, curationQuery: {},
}
const PENDING: ChapterSet = { ...base, id: 'set-1', chapterIdx: 1, ownedCount: 0 }
const OK: ChapterSet = { ...base, id: 'set-2', chapterIdx: 2, ownedCount: 9 }

/** 「N개 구독 중」 — renderToString 은 숫자와 글자 사이에 주석 노드를 넣는다 */
function subscribedCountOf(html: string): number | null {
  const m = /(\d+)(?:<!-- -->)?개 구독 중/.exec(html)
  return m ? Number(m[1]) : null
}

function button(node: unknown, match: (props: Record<string, unknown>) => boolean): ReactElement<{ onClick: () => void }> | undefined {
  if (Array.isArray(node)) return node.map((child) => button(child, match)).find(Boolean)
  if (!node || typeof node !== 'object' || !('props' in node)) return undefined
  const element = node as ReactElement<Record<string, unknown>>
  if (element.type === 'button' && match(element.props)) return element as ReactElement<{ onClick: () => void }>
  return button(element.props.children, match)
}

function screen(importPendingIds: string[], subscribedIds = [PENDING.id, OK.id]) {
  const props = { bookId: 'book-1', bookVLevel: 4, chapterSets: [PENDING, OK], subscribedIds, importPendingIds, isLoggedIn: true }
  const render = () => {
    h.frame.cursor = 0
    const view = BookDetailClient(props)
    return { view, html: renderToString(view) }
  }
  button(render().view, (p) => p['aria-expanded'] === false)!.props.onClick()
  return {
    render,
    open: (set: ChapterSet) => {
      button(render().view, (p) => String(p['aria-label']).startsWith(`Ch.${set.chapterIdx} — `))!.props.onClick()
      render()
    },
    toggle: (set: ChapterSet) => h.modal!.onToggle(set),
  }
}

beforeEach(() => {
  h.frame = { slots: [], cursor: 0 }
  h.pending = []
  h.modal = null
  h.subscribe.mockReset().mockResolvedValue({ ok: true })
  h.unsubscribe.mockReset().mockResolvedValue({ ok: true })
})

describe('book chapter set import pending (server-judged)', () => {
  it('(a) SSR — 부분 성공 세트는 구독 중이 아니라 「다시 담기」, 구독 수는 나머지만', () => {
    const current = screen([PENDING.id])
    const { html } = current.render()
    expect(html).toContain('Ch.1 — 30단어 미리보기 · 다시 담기')
    expect(subscribedCountOf(html)).toBe(1)
    expect(subscribedCountOf(html)).not.toBe(2)
    current.open(PENDING)
    expect(h.modal!.isSubscribed).toBe(false)
    expect(h.modal!.importPending).toBe(true)
    expect(h.modal!.errorMessage).toBe(IMPORT_PENDING_COPY)
    current.open(OK)
    expect(h.modal!.isSubscribed).toBe(true)
    expect(h.modal!.importPending).toBe(false)
    expect(h.modal!.errorMessage).toBeNull()
  })

  it('(a) importPendingIds 가 없으면 종전과 같다', () => {
    const current = screen([])
    expect(current.render().html).not.toContain('다시 담기')
    expect(subscribedCountOf(current.render().html)).toBe(2)
    current.open(PENDING)
    expect(h.modal!.isSubscribed).toBe(true)
    expect(h.modal!.errorMessage).toBeNull()
  })

  it('(b) 「다시 담기」는 subscribeSet 을 다시 부른다(해지 아님) — 성공하면 구독 중 · 표지 제거', async () => {
    const current = screen([PENDING.id])
    current.open(PENDING)
    current.toggle(PENDING)
    await Promise.allSettled(h.pending)
    current.render()
    expect(h.subscribe).toHaveBeenCalledTimes(1)
    expect(h.subscribe).toHaveBeenLastCalledWith(PENDING.id)
    expect(h.unsubscribe).not.toHaveBeenCalled()
    expect(h.modal!.isSubscribed).toBe(true)
    expect(h.modal!.importPending).toBe(false)
    expect(h.modal!.errorMessage).toBeNull()
    const { html } = current.render()
    expect(html).not.toContain('다시 담기')
    expect(subscribedCountOf(html)).toBe(2)
  })

  it('(b) 다시 담기가 또 부분 실패하면 표지와 문구를 유지한다', async () => {
    h.subscribe.mockResolvedValueOnce({ ok: false, reason: 'error', message: 'private SQL text', subscribed: true })
    const current = screen([PENDING.id])
    current.open(PENDING)
    current.toggle(PENDING)
    await Promise.allSettled(h.pending)
    current.render()
    expect(h.modal!.isSubscribed).toBe(false)
    expect(h.modal!.importPending).toBe(true)
    expect(h.modal!.errorMessage).toBe(IMPORT_PENDING_COPY)
    expect(current.render().html).not.toContain('private SQL text')
  })

  it('(c) 이 세션의 부분 성공 응답도 같은 표지를 올린다', async () => {
    h.subscribe.mockResolvedValueOnce({ ok: false, reason: 'error', message: 'boom', subscribed: true })
    const current = screen([], [])
    current.open(OK)
    current.toggle(OK)
    await Promise.allSettled(h.pending)
    current.render()
    expect(h.modal!.isSubscribed).toBe(false)
    expect(h.modal!.importPending).toBe(true)
    expect(current.render().html).toContain('Ch.2 — 30단어 미리보기 · 다시 담기')
  })
})
