// apps/web/src/components/kids/__tests__/play-open-sea.test.tsx
// @vitest-environment happy-dom
// 57차 열린 바다 — 항구에서 책을 고르면 혼자 읽기 → 끝에서 닫으면 읽은 뒤 한 가지(그 책 하나치만 받는다) → 항구로(연 배 그대로).
// 읽은 뒤 자료가 없는 책은 바로 항구로 · 도중에 닫으면 읽은 뒤 화면 없음 · 항구 장면을 못 그리면 표지 책장 · Esc 로 닫기.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { OpenSeaHarborTheme } from '@/lib/play-content/open-sea-harbor'

const CHILD = '11111111-1111-4111-8111-111111111111'
const themes: OpenSeaHarborTheme[] = [{ id: 'animals', label: 'Animals', picture: '/w/dog.webp', levels: [[{ id: 'a', title: 'Cat', cover: 'https://x/a.png' }], [{ id: 'b', title: 'Dog', cover: 'https://x/b.png' }], [], []] }]
const mocks = vi.hoisted(() => ({
  harbor: vi.fn(), book: vi.fn(), after: vi.fn(), check: vi.fn(),
  harborProps: [] as { at?: string | null }[],
}))
vi.mock('@/app/kids/_data/open-sea-actions', () => ({ loadOpenSeaHarbor: mocks.harbor, openOpenSeaBook: mocks.book, openOpenSeaAfterRead: mocks.after, checkOpenSeaAnswer: mocks.check }))
vi.mock('../papercut/motion/harbor/OpenHarbor', () => ({
  OpenHarbor: (props: { themes: OpenSeaHarborTheme[]; at?: string | null; onBook: (id: string) => void; onTheme?: (id: string | null) => void; onFallback?: (r: string) => void }) => {
    mocks.harborProps.push({ at: props.at })
    return <div data-testid="harbor">
      <button type="button" aria-label="ship" onClick={() => props.onTheme?.('animals')} />
      {props.themes.flatMap(t => t.levels.flat()).map(b => <button key={b.id} type="button" aria-label={`book-${b.id}`} onClick={() => props.onBook(b.id)} />)}
      <button type="button" aria-label="fail" onClick={() => props.onFallback?.('no-gpu')} />
    </div>
  },
}))
vi.mock('../PlayTodayBook', () => ({
  PlayTodayBook: ({ pick, onDone }: { pick: { book: { id: string } }; onDone?: (id: string) => void }) => <div data-testid="book" data-book={pick.book.id}>
    <button type="button" aria-label="finish" onClick={() => onDone?.(pick.book.id)} />
  </div>,
}))

let host: HTMLDivElement, root: Root
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
  mocks.harbor.mockResolvedValue(themes)
  mocks.book.mockImplementation(async (_c: string, id: string) => ({ book: { id, title: id, pages: [], questions: [] }, coverage: 0, mode: 'alone', independentEligible: false, levelShortage: false, reading: 'solo' }))
  mocks.after.mockImplementation(async (_c: string, id: string) => (id === 'a' ? { question: 'What is it?', pictures: ['https://x/1.png', 'https://x/2.png'], retell: { lines: ['It is a ___.'], hints: ['cat'] } } : null))
  mocks.harborProps.length = 0
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.clearAllMocks() })

const { PlayOpenSea } = await import('../PlayOpenSea')
const flush = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve() }) }
const press = async (label: string) => { await act(async () => { host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click() }); await flush() }
const mount = async (onClose = vi.fn()) => { await act(async () => root.render(<PlayOpenSea childId={CHILD} onClose={onClose} />)); await flush(); return onClose }

describe('열린 바다 항구 · 읽은 뒤 한 가지(57차)', () => {
  it('책 → 끝에서 닫기 → 그 책 하나의 읽은 뒤 화면 → 항구(연 배 그대로)', async () => {
    await mount()
    expect(host.querySelector('[data-testid="harbor"]')).not.toBeNull()
    await press('ship')
    await press('book-a')
    expect(mocks.book).toHaveBeenCalledWith(CHILD, 'a')
    expect(mocks.after).toHaveBeenCalledWith(CHILD, 'a')
    expect(host.querySelector('[data-testid="book"]')?.getAttribute('data-book')).toBe('a')
    expect(host.querySelector('[data-testid="harbor"]')).toBeNull()
    await press('finish')
    expect(host.querySelector('[data-testid="book"]')).toBeNull()
    expect(host.querySelector('[data-after-step="look"]')?.textContent).toContain('What is it?')
    await press('다음')
    await press('다 했어요')
    expect(host.querySelector('[data-after-step]')).toBeNull()
    expect(host.querySelector('[data-testid="harbor"]')).not.toBeNull()
    expect(mocks.harborProps.at(-1)?.at).toBe('animals')
    expect(mocks.check).not.toHaveBeenCalled()
  })
  it('읽은 뒤 자료가 없는 책은 끝에서 닫으면 바로 항구로', async () => {
    await mount()
    await press('book-b')
    await press('finish')
    expect(host.querySelector('[data-after-step]')).toBeNull()
    expect(host.querySelector('[data-testid="harbor"]')).not.toBeNull()
  })
  it('책장으로(도중에 나가기)는 읽은 뒤 화면을 띄우지 않는다', async () => {
    await mount()
    await press('book-a')
    await press('책장으로')
    expect(host.querySelector('[data-after-step]')).toBeNull()
    expect(host.querySelector('[data-testid="harbor"]')).not.toBeNull()
  })
  it('항구 장면을 못 그리면 같은 차림의 표지 책장 · 글·수 없음 · Esc 로 닫기', async () => {
    const onClose = await mount()
    await press('fail')
    expect(host.querySelector('[data-testid="harbor"]')).toBeNull()
    expect([...host.querySelectorAll('[data-book-id]')].map(b => b.getAttribute('data-book-id'))).toEqual(['a', 'b'])
    expect((host.textContent ?? '').trim()).toBe('')
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })) })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
