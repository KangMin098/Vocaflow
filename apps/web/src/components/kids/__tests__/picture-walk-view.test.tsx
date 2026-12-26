// apps/web/src/components/kids/__tests__/picture-walk-view.test.tsx
// @vitest-environment happy-dom
// 그림 산책 화면(계약 판 10): 낭독 없이 쪽 넘기기 · 섬 낱말 클립만 · 끝내면 기기의 본 책에만 · 하루 한 권 · 보이는 한글 없음.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayPictureWalk } from '../PlayPictureWalk'
import { PlayReadShelf } from '../PlayReadShelf'
import { WALK_SEEN_KEY } from '@/lib/play-device/walk-seen'
import type { PictureWalkBook } from '@/lib/play-content/picture-walk'

vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))

const book: PictureWalkBook = {
  id: 'walk-1', revision: 1, title: 'Dog Day', cover: '/c.png',
  pages: [
    { image: '/0.png', imageAlt: 'A red doll.', point: 'red', sound: '/red.wav' },
    { image: '/1.png', imageAlt: 'A dog.', point: 'dog', sound: null },
  ],
}
const played: string[] = []
let root: Root | null = null
let host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
async function render(node: React.ReactNode) {
  if (!root) { host = document.createElement('div'); document.body.append(host); root = createRoot(host) }
  await act(async () => root?.render(node))
}
const control = (pattern: RegExp) => [...host.querySelectorAll<HTMLButtonElement>('button')].find(element => pattern.test(element.getAttribute('aria-label') ?? ''))
async function click(pattern: RegExp) { await act(async () => control(pattern)!.click()) }

beforeEach(() => {
  played.length = 0
  localStorage.clear()
  vi.stubGlobal('Audio', class { src: string; constructor(src: string) { this.src = src } play() { played.push(this.src); return Promise.resolve() } pause() {} })
})
afterEach(async () => { await act(async () => root?.unmount()); root = null; host?.remove(); vi.unstubAllGlobals() })

const now = () => new Date('2026-12-22T01:00:00Z')

describe('그림 산책 화면', () => {
  it('쪽을 넘기며 가리킨 낱말 소리(있을 때만)를 듣고, 끝내면 기기의 본 책에만 남는다', async () => {
    const done = vi.fn()
    await render(<PlayPictureWalk walks={[book]} now={now} onDone={done} />)
    await click(/^그림 산책 Dog Day 보기$/)
    expect(control(/^red 다시 듣기$/)).toBeTruthy()
    expect(played).toEqual(['/red.wav'])
    await click(/^다음 쪽$/)
    // 섬 낱말 소리가 없으면 가리키기만 — 새 소리 없음
    expect(played).toEqual(['/red.wav'])
    // 소리 없는 낱말은 꺼진(흐린) 단추가 아니라 또렷한 글자(10차) — 누를 것이 없다.
    expect(control(/^dog$/)).toBeUndefined()
    expect(host.querySelector('.picture-walk-word[data-silent]')?.textContent).toBe('dog')
    await click(/^그림 산책 마치기$/)
    expect(done).toHaveBeenCalledWith('walk-1')
    expect(JSON.parse(localStorage.getItem(WALK_SEEN_KEY)!)).toEqual([{ bookId: 'walk-1', at: '2026-12-22T01:00:00.000Z', title: 'Dog Day', cover: '/c.png' }])
    expect(control(/그림 산책/)).toBeUndefined()
  })
  it('가리킬 것 없음 쪽(계약 판 13)은 그림만 — 손·낱말·소리 없이 다음 쪽으로 넘긴다(9차)', async () => {
    const withBlank: PictureWalkBook = { ...book, pages: [book.pages[0], { image: '/2.png', imageAlt: 'A quiet hill.', point: null, sound: null }, book.pages[1]] }
    await render(<PlayPictureWalk walks={[withBlank]} now={now} />)
    await click(/^그림 산책 Dog Day 보기$/)
    await click(/^다음 쪽$/)
    expect(host.querySelector('.picture-walk-art')?.getAttribute('src')).toBe('/2.png')
    expect(host.querySelector('.picture-walk-point')).toBeNull()
    expect(played).toEqual(['/red.wav'])
    await click(/^다음 쪽$/)
    expect(host.querySelector('.picture-walk-point')?.textContent).toBe('dog')
  })
  it('오늘 이미 걸었으면 책 자리를 그리지 않는다', async () => {
    localStorage.setItem(WALK_SEEN_KEY, JSON.stringify([{ bookId: 'other', at: '2026-12-21T16:00:00Z' }]))
    await render(<PlayPictureWalk walks={[book]} now={now} />)
    expect(control(/그림 산책/)).toBeUndefined()
  })
  it('하루 한 권은 아이별 — 형제가 오늘 본 책은 막지 않고, 끝낸 기록에 아이를 적는다(10차)', async () => {
    localStorage.setItem(WALK_SEEN_KEY, JSON.stringify([{ bookId: 'other', at: '2026-12-21T16:00:00Z', childId: 'sibling' }]))
    await render(<PlayPictureWalk walks={[book]} childId="na" now={now} />)
    await click(/^그림 산책 Dog Day 보기$/)
    await click(/^다음 쪽$/)
    await click(/^그림 산책 마치기$/)
    const stored = JSON.parse(localStorage.getItem(WALK_SEEN_KEY)!) as { bookId: string; childId?: string }[]
    expect(stored.at(-1)).toMatchObject({ bookId: 'walk-1', childId: 'na' })
    // 아이를 모르는 옛 줄(10차 전)은 하루 한 권 판정에 함께 본다.
    localStorage.setItem(WALK_SEEN_KEY, JSON.stringify([{ bookId: 'other', at: '2026-12-21T16:00:00Z' }]))
    await render(<PlayPictureWalk key="again" walks={[book]} childId="na" now={now} />)
    expect(control(/그림 산책/)).toBeUndefined()
  })
  it('보이는 글에 한글이 없다(한국어는 aria·kids-sr 만)', async () => {
    await render(<PlayPictureWalk walks={[book]} now={now} />)
    const entry = host.cloneNode(true) as HTMLElement
    expect(entry.textContent).not.toMatch(/[가-힣ㄱ-ㆎ]/)
    await click(/^그림 산책 Dog Day 보기$/)
    const open = host.cloneNode(true) as HTMLElement
    open.querySelectorAll('.kids-sr').forEach(node => node.remove())
    expect(open.textContent).not.toMatch(/[가-힣ㄱ-ㆎ]/)
  })
  it('본 책은 책장의 따로 된 줄에만 — 읽은 책 목록·이정표와 섞이지 않는다', async () => {
    localStorage.setItem(WALK_SEEN_KEY, JSON.stringify([{ bookId: 'walk-1', at: '2026-12-21T01:00:00Z', title: 'Dog Day', cover: '/c.png' }]))
    await render(<PlayReadShelf shelf={{ books: [], milestones: [] }} />)
    const seen = host.querySelector('.play-read-shelf-seen')
    expect(seen?.querySelectorAll('li')).toHaveLength(1)
    expect(host.querySelectorAll('.play-read-shelf > .play-read-shelf-books')).toHaveLength(0)
    expect(host.querySelector('.play-read-shelf-flags')).toBeNull()
    const visible = host.cloneNode(true) as HTMLElement
    visible.querySelectorAll('.kids-sr').forEach(node => node.remove())
    expect(visible.textContent).not.toMatch(/[가-힣ㄱ-ㆎ]/)
  })
})
