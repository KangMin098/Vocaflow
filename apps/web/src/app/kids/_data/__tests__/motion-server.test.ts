// apps/web/src/app/kids/_data/__tests__/motion-server.test.ts
// PLAY_MOTION_ENABLED — 값이 정확히 '1' 일 때만 켠다(KIDS_CURRICULUM_ENABLED · PLAY_BUNDLES_ENABLED 와 같은 꼴). 보는 이야기 주소도 그때만.
import { describe, expect, it, vi } from 'vitest'

const catalog = vi.hoisted(() => ({ load: vi.fn() }))
vi.mock('../bundle-server', () => ({ loadPlayCatalog: catalog.load }))
import { loadPlayMotionView, playMotionEnabled, playStoryVideoBase } from '../motion-server'

describe('움직임 켜기', () => {
  it("정확히 '1' 일 때만 켠다", () => {
    expect(playMotionEnabled({ PLAY_MOTION_ENABLED: '1' })).toBe(true)
    for (const value of [undefined, '', '0', 'true', 'on', ' 1', '1 ', 'yes']) expect(playMotionEnabled({ PLAY_MOTION_ENABLED: value })).toBe(false)
  })
  it('보는 이야기 주소는 움직임이 켜져 있고 값이 있을 때만', () => {
    expect(playStoryVideoBase({ PLAY_STORY_VIDEO_BASE: 'https://cdn.example/v1' })).toBeNull()
    expect(playStoryVideoBase({ PLAY_MOTION_ENABLED: '1' })).toBeNull()
    expect(playStoryVideoBase({ PLAY_MOTION_ENABLED: '1', PLAY_STORY_VIDEO_BASE: '  ' })).toBeNull()
    expect(playStoryVideoBase({ PLAY_MOTION_ENABLED: '1', PLAY_STORY_VIDEO_BASE: 'https://cdn.example/v1' })).toBe('https://cdn.example/v1')
  })
  it('성문 다리는 꾸러미의 1-11 을 마쳤을 때만 · 꾸러미를 못 읽으면 권하지 않는다', async () => {
    catalog.load.mockResolvedValueOnce({ units: [{ id: 'big-small', courseIds: ['a', 'b'] }] })
    expect(await loadPlayMotionView('c', ['a'], 'b')).toEqual({ gate: true })
    catalog.load.mockResolvedValueOnce({ units: [{ id: 'big-small', courseIds: ['a', 'b'] }] })
    expect(await loadPlayMotionView('c', [], 'b')).toEqual({ gate: false })
    catalog.load.mockRejectedValueOnce(new Error('db'))
    expect(await loadPlayMotionView('c', ['a', 'b'], 'b')).toEqual({ gate: false })
  })
})
