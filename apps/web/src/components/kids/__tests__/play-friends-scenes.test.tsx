// apps/web/src/components/kids/__tests__/play-friends-scenes.test.tsx
// @vitest-environment happy-dom
// 62차 6 — 말벗 이야기 장면 자리: 한 번만 · 누르면 넘김 · 미리 받기 목록 · media 없으면 막지 않음 · 꺼지면 그대로 · 한국어 없음
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanScenes, frontierScenes, markSceneSeen, sceneMediaAhead, scenesToShow, seenScenes, SCENES, type FriendsScene } from '@/lib/play-world/friends/scenes'

vi.mock('@/lib/play-device/day-prefetch', () => ({ prefetchDay: vi.fn(() => Promise.resolve({ files: 0, bytes: 0, failed: 0, ms: 0 })) }))
import { prefetchDay } from '@/lib/play-device/day-prefetch'
import { FriendsSceneView, FriendsScenes, friendsOverlay } from '../PlayFriendsScenes'
import type { WordFriendsView } from '@/lib/play-world/friends/friends'

const HANGUL = /[ㄱ-ㆎ가-힣]/
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } }
// 64차: 섬 여는 영상(i<n>-arrive · 6)이 콘티 장면 42 앞에 붙는다 — 콘티 장면 시험은 STORY 로, 섬 여는 영상은 play-goods-art 시험이 본다
const STORY = SCENES.filter(s => !s.id.endsWith('-arrive'))
const withMedia = (media: FriendsScene['media']) => STORY.map(s => (s.id === 'i1-l1' || s.id === 'i1-open' ? { ...s, media } : s))
const view = (levels: number): WordFriendsView => ({ friends: Array.from({ length: levels }, (_, i) => ({ level: i + 1, id: `f${i + 1}`, name: `F${i + 1}`, image: '/x.webp', look: 1 as const })) })

describe('scene data', () => {
  it('42 slots: 6 openings, 30 level meetings, 6 finishes — English only', () => {
    expect(SCENES).toHaveLength(48)
    expect(SCENES.filter(s => s.id.endsWith('-arrive'))).toHaveLength(6)
    expect(STORY).toHaveLength(42)
    expect(STORY.filter(s => s.kind === 'island-open')).toHaveLength(6)
    expect(STORY.filter(s => s.kind === 'level-finish').map(s => s.level)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1))
    expect(STORY.filter(s => s.kind === 'island-finish')).toHaveLength(6)
    expect(HANGUL.test(JSON.stringify(SCENES.map(s => s.lines)))).toBe(false)
    expect(cleanScenes({ scenes: [{ id: 'x', kind: 'island-open', island: 1, lines: [{ speaker: 'A', text: '안녕' }] }] })[0].lines).toEqual([])
  })
  it('is generated from the story doc (generator check is clean)', () => {
    const json = readFileSync(join(__dirname, '../../../lib/play-world/friends/scenes.json'), 'utf8')
    expect(JSON.parse(json).scenes).toHaveLength(42)
  })
  it('frontier: level finish → island finish → next island opening', () => {
    expect(frontierScenes(0, STORY).map(s => s.id)).toEqual(['i1-open'])
    expect(frontierScenes(3, STORY).map(s => s.id)).toEqual(['i1-l3', 'i1-open'])
    expect(frontierScenes(5, STORY).map(s => s.id)).toEqual(['i1-l5', 'i1-close', 'i2-open'])
    expect(frontierScenes(30, STORY).map(s => s.id)).toEqual(['i6-l5', 'i6-close'])
  })
})

describe('once only · missing media', () => {
  it('no media → nothing to show (published data today)', () => {
    expect(scenesToShow(1, [], STORY)).toEqual([])
  })
  it('shows once, then never again', () => {
    const scenes = withMedia({ video: '/kids/media/story/i1-l1.mp4' }), m = mem()
    expect(scenesToShow(1, seenScenes(m, 'c'), scenes).map(s => s.id)).toEqual(['i1-l1', 'i1-open'])
    markSceneSeen(m, 'c', 'i1-l1'); markSceneSeen(m, 'c', 'i1-open')
    expect(scenesToShow(1, seenScenes(m, 'c'), scenes)).toEqual([])
    expect(seenScenes(m, 'other')).toEqual([])
  })
})

describe('prefetch manifest', () => {
  it('includes current and next-level scene media', () => {
    const scenes = withMedia({ video: '/kids/media/story/v.mp4', still: '/kids/media/story/v.webp' })
    expect(sceneMediaAhead(0, scenes)).toEqual(['/kids/media/story/v.mp4', '/kids/media/story/v.webp'])
    expect(sceneMediaAhead(10, scenes)).toEqual([])
  })
})

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
const render = (el: React.ReactElement) => { act(() => root.render(el)); return { container: host } }
const click = (el: Element) => act(() => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })) })

describe('scene view', () => {
  beforeEach(() => { localStorage.clear(); vi.mocked(prefetchDay).mockClear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
  afterEach(() => { act(() => root.unmount()); host.remove() })
  it('tap skips', () => {
    const onEnd = vi.fn()
    render(<FriendsSceneView scene={{ id: 'i3-l1', kind: 'level-finish', island: 3, level: 11, lines: [{ speaker: 'Zig', text: 'Ship! A ship!' }], media: { still: '/s.webp' } }} onEnd={onEnd} />)
    click(host.querySelector('[role=dialog]')!)
    expect(onEnd).toHaveBeenCalledTimes(1)
    click(host.querySelector('button')!)
    expect(onEnd).toHaveBeenCalledTimes(2)
  })
  it('broken video without still ends quietly', () => {
    const onEnd = vi.fn()
    const { container } = render(<FriendsSceneView scene={{ id: 'i1-l1', kind: 'level-finish', island: 1, level: 1, lines: [], media: { video: '/nope.mp4' } }} onEnd={onEnd} />)
    act(() => { container.querySelector('video')!.dispatchEvent(new Event('error')) })
    expect(onEnd).toHaveBeenCalledTimes(1)
  })
  it('unregistered component key without video/still does not block', () => {
    const onEnd = vi.fn()
    render(<FriendsSceneView scene={{ id: 'i1-l1', kind: 'level-finish', island: 1, level: 1, lines: [], media: { component: 'not-there' } }} onEnd={onEnd} />)
    expect(onEnd).toHaveBeenCalledTimes(1)
  })
  it('home slot renders nothing without media and child screen has no Korean', () => {
    // 섬 1 여는 영상은 media 가 있어 뜬다(64차) — 콘티 장면은 media 없음 · 한국어 없음
    const { container } = render(<FriendsScenes childId="c" view={view(3)} />)
    expect(container.querySelectorAll('[role=dialog]').length).toBeLessThanOrEqual(1)
    expect(HANGUL.test(container.textContent ?? '')).toBe(false)
    act(() => root.unmount()); root = createRoot(host)
    const shown = render(<FriendsSceneView scene={{ ...SCENES.find(s => s.id === 'i6-close')!, media: { still: '/s.webp' } }} onEnd={() => {}} />)
    expect(HANGUL.test(shown.container.textContent ?? '')).toBe(false)
  })
  it('switch off (no friends view) → nothing, no prefetch', () => {
    const { container } = render(<FriendsScenes childId="c" view={undefined} />)
    expect(container.innerHTML).toBe('')
    expect(prefetchDay).not.toHaveBeenCalled()
  })
})

describe('63차 storyboard scenes', () => {
  it('scenes.json comes from the storyboard: 42 slots, 173 cuts, English only, no media until files exist', () => {
    const raw = JSON.parse(readFileSync(join(__dirname, '../../../lib/play-world/friends/scenes.json'), 'utf8')) as { source: string; scenes: { cuts: number; media?: unknown }[] }
    expect(raw.source).toContain('PLAY_WORD_FRIENDS_STORYBOARD.json')
    expect(raw.scenes).toHaveLength(42)
    expect(raw.scenes.reduce((n, s) => n + s.cuts, 0)).toBe(173)
    expect(SCENES.every(s => s.lines.every(l => !HANGUL.test(l.text + l.speaker)))).toBe(true)
    for (const s of SCENES) if (!s.media) expect(scenesToShow(s.kind === 'level-finish' ? s.level! : 0, [], [s])).toEqual([])
  })
  it('scene first, then the friend meeting; never both; other covers block both', () => {
    expect(friendsOverlay({ scene: true, meet: true, blocked: false })).toBe('scene')
    expect(friendsOverlay({ scene: false, meet: true, blocked: false })).toBe('meet')
    expect(friendsOverlay({ scene: true, meet: true, blocked: true })).toBeNull()
    expect(friendsOverlay({ scene: false, meet: false, blocked: false })).toBeNull()
  })
})
