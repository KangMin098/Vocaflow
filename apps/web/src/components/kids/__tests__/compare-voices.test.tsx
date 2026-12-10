// apps/web/src/components/kids/__tests__/compare-voices.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCompareVoices } from '../activities/RepeatActivity'

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

let api: ReturnType<typeof useCompareVoices>
function Harness({ play, playing }: { play: (src: string) => void; playing: string | null }) { api = useCompareVoices(play, playing); return null }

describe('내 소리 ↔ 모루 소리 이어 듣기', () => {
  it('plays the model, then my recording when the model ends', async () => {
    const play = vi.fn()
    const render = (playing: string | null) => act(async () => root.render(<Harness play={play} playing={playing} />))
    await render(null)
    await act(async () => api.start('/cat.wav', 'blob:mine'))
    expect(play).toHaveBeenLastCalledWith('/cat.wav')
    await render('/cat.wav'); await render(null)
    expect(play).toHaveBeenLastCalledWith('blob:mine')
    expect(api.step).toBe('mine')
    await render('blob:mine'); await render(null)
    expect(api.step).toBeNull()
    expect(play).toHaveBeenCalledTimes(2)
  })
  it('stops chaining when another sound interrupts', async () => {
    const play = vi.fn()
    const render = (playing: string | null) => act(async () => root.render(<Harness play={play} playing={playing} />))
    await render(null)
    await act(async () => api.start('/cat.wav', 'blob:mine'))
    await render('/cat.wav'); await render('/dog.wav'); await render(null)
    expect(api.step).toBeNull()
    expect(play).toHaveBeenCalledTimes(1)
  })
})
