// apps/web/src/components/kids/__tests__/play-friend-goods.test.tsx
// @vitest-environment happy-dom
// 63차 친구 책 화면: 넘기기는 맞힌 쪽에서만 열리고, 다 맞혀야 친구가 함께한다
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FriendBookView } from '../PlayFriendGoods'
import { makeBook, readBooks } from '@/lib/play-world/friends/books'

let host: HTMLDivElement, root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })
const book = makeBook({ level: 1, island: 1, id: 'word-friend-01', name: 'Momo' }, ['sun', 'moon', 'star', 'rain'])
const next = () => host.querySelector<HTMLButtonElement>('[aria-label="Next page"]')

describe('friend book view', () => {
  it('next is locked on a question page until the right pick; finishing calls onFinish once', async () => {
    const onFinish = vi.fn()
    await act(async () => root.render(<FriendBookView book={book} childId="c" onFinish={onFinish} onClose={() => {}} />))
    expect(next()!.disabled).toBe(false)
    await act(async () => next()!.click())
    for (const page of book.pages.slice(1)) {
      if (page.kind !== 'question') continue
      expect(host.textContent).not.toMatch(/[가-힣]/)
      if (next()) expect(next()!.disabled).toBe(true)
      const wrong = host.querySelector<HTMLButtonElement>(`[data-choice]:not([data-choice="${page.answer}"])`)!
      await act(async () => wrong.click())
      expect(host.querySelector(`[data-choice="${page.answer}"]`)!.getAttribute('data-help')).toBe('true')
      if (next()) expect(next()!.disabled).toBe(true)
      await act(async () => host.querySelector<HTMLButtonElement>(`[data-choice="${page.answer}"]`)!.click())
      if (next()) { expect(next()!.disabled).toBe(false); await act(async () => next()!.click()) }
    }
    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(readBooks(localStorage, 'c').done).toEqual([1])
  })
})
