// apps/web/src/components/kids/__tests__/open-room.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayOpenRoom, readRoom, roomWords, ROOM_MAX_PROPS } from '../PlayOpenRoom'
import type { KidsUnit } from '../contracts'
import { PLAY_WORDS } from '@/lib/play-content/words'

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
const words = ['cat', 'dog', 'cup'].map(word => PLAY_WORDS[word])
const units = [{ id: 'u1', wordIds: ['cat', 'dog'] }, { id: 'u2', wordIds: ['cup'] }] as unknown as KidsUnit[]
const btn = (label: string) => host.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!

describe('열린 놀이 방', () => {
  it('only words from finished units become props', () => {
    expect(roomWords(words, units, ['u1']).map(word => word.word)).toEqual(['cat', 'dog'])
    expect(roomWords(words, units, [])).toEqual([])
  })
  it('shows a hint when nothing is learned yet', async () => {
    await act(async () => root.render(<PlayOpenRoom words={[]} play={() => {}} />))
    expect(host.querySelector('[role=status]')?.textContent).toContain('유닛을 끝내면')
  })
  it('placing and tapping a prop says the word; capped and clearable', async () => {
    const play = vi.fn()
    const [cat, dog] = words
    await act(async () => root.render(<PlayOpenRoom words={[cat, dog]} play={play} />))
    await act(async () => btn(`${cat.ko} 방에 놓기`).click())
    expect(play).toHaveBeenLastCalledWith(cat.audio)
    await act(async () => btn(`${cat.ko} 소리 듣기`).click())
    expect(play).toHaveBeenCalledTimes(2)
    for (let i = 1; i < ROOM_MAX_PROPS; i++) await act(async () => btn(`${dog.ko} 방에 놓기`).click())
    expect(btn(`방에 놓인 소품 ${ROOM_MAX_PROPS}개`)).toBeTruthy()
    expect(btn(`${dog.ko} 방에 놓기`).disabled).toBe(true)
    await act(async () => btn('소품 모두 치우기').click())
    expect(btn('방에 놓인 소품 0개')).toBeTruthy()
  })
})

describe('놀이 방 기기 저장', () => {
  beforeEach(() => localStorage.clear())
  it('remembers placed props per child and drops words no longer learned', async () => {
    const [cat, dog] = words
    await act(async () => root.render(<PlayOpenRoom words={[cat, dog]} play={vi.fn()} childId="kid-a" />))
    await act(async () => btn(`${dog.ko} 방에 놓기`).click())
    expect(JSON.parse(localStorage.getItem('everyen-play-open-room:kid-a')!)).toEqual(['dog'])
    expect(readRoom('kid-a', [cat]).length).toBe(0)
    expect(readRoom('kid-b', [cat, dog]).length).toBe(0)
    await act(async () => root.unmount()); root = createRoot(host)
    await act(async () => root.render(<PlayOpenRoom words={[cat, dog]} play={vi.fn()} childId="kid-a" />))
    expect(btn('방에 놓인 소품 1개')).toBeTruthy()
  })
})
