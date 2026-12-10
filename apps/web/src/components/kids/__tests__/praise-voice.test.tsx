// apps/web/src/components/kids/__tests__/praise-voice.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayPraiseButton, PlayPraiseRecorder, type PraiseClip, type PraiseStore } from '../PlayPraiseVoice'

let host: HTMLDivElement, root: Root
const flush = async () => { for (let i = 0; i < 5; i++) await act(async () => { await Promise.resolve() }) }
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); URL.createObjectURL = vi.fn(() => 'blob:praise'); URL.revokeObjectURL = vi.fn() })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const memoryStore = (initial: PraiseClip | null = null): PraiseStore & { data: PraiseClip | null } => {
  const store = { data: initial, read: async () => store.data, write: async (clip: PraiseClip) => { store.data = clip }, remove: async () => { store.data = null } }
  return store
}
const clip = (): PraiseClip => ({ childId: 'c1', createdAt: 1, blob: new Blob(['x'], { type: 'audio/webm' }) })

describe('보호자 목소리 칭찬', () => {
  it('shows the heart on the complete screen only when a praise exists, and plays it on tap', async () => {
    const play = vi.fn()
    await act(async () => root.render(<PlayPraiseButton childId="c1" play={play} store={memoryStore()} />)); await flush()
    expect(host.querySelector('.play-praise-button')).toBeNull()
    await act(async () => root.render(<PlayPraiseButton key="2" childId="c1" play={play} store={memoryStore(clip())} />)); await flush()
    await act(async () => host.querySelector<HTMLButtonElement>('.play-praise-button')!.click())
    expect(play).toHaveBeenCalledWith('blob:praise')
  })
  it('lets the guardian replay and delete a saved praise (device only)', async () => {
    const store = memoryStore(clip())
    await act(async () => root.render(<PlayPraiseRecorder childId="c1" store={store} />)); await flush()
    expect(host.querySelector('audio')?.getAttribute('src')).toBe('blob:praise')
    expect(host.textContent).toContain('다시 녹음')
    await act(async () => [...host.querySelectorAll('button')].find(b => b.textContent?.includes('지우기'))!.click()); await flush()
    expect(store.data).toBeNull()
    expect(host.querySelector('audio')).toBeNull()
  })
})
