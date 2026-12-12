// apps/web/src/components/kids/__tests__/play-local-recordings.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayLocalRecordingsProvider, usePlayLocalRecordings, type PlayLocalRecordingRecord, type PlayLocalRecordingStore } from '../PlayLocalRecordings'

let state: NonNullable<ReturnType<typeof usePlayLocalRecordings>>
function Harness() { state = usePlayLocalRecordings()!; return <output>{state.clips.length}</output> }
const blob = new Blob(['private local voice'], { type: 'audio/mp4' })
const now = () => 1796688000000
let root: Root, host: HTMLDivElement, data: Map<string, PlayLocalRecordingRecord>, store: PlayLocalRecordingStore
beforeEach(() => { Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); host = document.createElement('div'); document.body.append(host); root = createRoot(host); data = new Map(); store = { read: vi.fn(async id => data.get(id) ?? null), write: vi.fn(async record => { data.set(record.childId, record) }) }; vi.stubGlobal('fetch', vi.fn(async () => ({ blob: async () => blob }))) })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals() })
async function render(id = 'child-a') { await act(async () => root.render(<PlayLocalRecordingsProvider childId={id} store={store} now={now}><Harness /></PlayLocalRecordingsProvider>)) }
const url = (id: string) => `blob:${window.location.origin}/${id}`
async function enable() { await act(async () => state.setEnabled(true)) }
async function save(id: string) { let result = false; await act(async () => { result = await state.saveRecording(url(id)) }); return result }

describe('explicit per-child device recording opt-in', () => {
  it('defaults off and neither fetches nor stores voice before guardian opt-in', async () => {
    await render(); expect(state.enabled).toBe(false); expect(await save('voice')).toBe(false)
    expect(fetch).not.toHaveBeenCalled(); expect(store.write).not.toHaveBeenCalled()
  })
  it('stores finalized audio blobs locally, deduplicates URLs and restores per-child opt-in', async () => {
    await render(); await enable(); expect(await save('voice')).toBe(true); expect(await save('voice')).toBe(false)
    expect(state.clips).toHaveLength(1); expect(state.clips[0]).toMatchObject({ createdAt: now(), blob })
    await render('child-b'); expect(state.enabled).toBe(false); expect(state.clips).toHaveLength(0)
    await render('child-a'); expect(state.enabled).toBe(true); expect(state.clips).toHaveLength(1)
  })
  it('accepts only same-origin blob audio, never fetching arbitrary remote media', async () => {
    await render(); await enable()
    for (const target of ['https://remote.invalid/voice.mp4', 'blob:https://remote.invalid/id', '/kids/media/word.wav']) await act(async () => { expect(await state.saveRecording(target)).toBe(false) })
    expect(fetch).not.toHaveBeenCalled()
  })
  it('keeps at most ten clips and does not silently delete an old recording', async () => {
    await render(); await enable(); for (let index = 0; index < 11; index++) await save(`voice-${index}`)
    expect(state.clips).toHaveLength(10); expect(fetch).toHaveBeenCalledTimes(10)
    expect(state.clips[0].id).toEqual(data.get('child-a')!.clips[0].id)
  })
  it('opt-out preserves existing clips until the guardian explicitly clears this child', async () => {
    await render(); await enable(); await save('voice'); await act(async () => state.setEnabled(false))
    expect(state.clips).toHaveLength(1); expect(await save('voice-new')).toBe(false)
    await act(async () => state.clear()); expect(state.clips).toHaveLength(0); expect(state.enabled).toBe(false)
  })
  it('guardian clear also wipes this child\'s expedition postcard voices, never another child\'s', async () => {
    data.set('child-a::postcard-voice', { childId: 'child-a::postcard-voice', enabled: true, clips: [{ id: 'p1', createdAt: 1, blob }] })
    data.set('child-b::postcard-voice', { childId: 'child-b::postcard-voice', enabled: true, clips: [{ id: 'p2', createdAt: 1, blob }] })
    await render(); await act(async () => state.clear())
    expect(data.get('child-a::postcard-voice')!.clips).toHaveLength(0)
    expect(data.get('child-b::postcard-voice')!.clips).toHaveLength(1)
  })
  it.each(['disable', 'clear', 'switch'] as const)('%s invalidates a pending blob read', async action => {
    await render(); await enable(); let resolve!: (value: Blob) => void
    vi.mocked(fetch).mockResolvedValueOnce({ blob: () => new Promise<Blob>(done => { resolve = done }) } as Response)
    let pending!: Promise<boolean>
    await act(async () => { pending = state.saveRecording(url('pending')) })
    if (action === 'disable') await act(async () => state.setEnabled(false))
    else if (action === 'clear') await act(async () => state.clear())
    else await render('child-b')
    await act(async () => { resolve(blob); expect(await pending).toBe(false) })
    expect(state.clips).toHaveLength(0); expect(data.get('child-a')?.clips).toHaveLength(0)
  })
  it('storage errors leave local speech usable and never send audio elsewhere', async () => {
    await render(); await enable(); vi.mocked(store.write).mockRejectedValueOnce(new Error('quota'))
    expect(await save('voice')).toBe(false); expect(state.clips).toHaveLength(0); expect(state.failed).toBe(true)
    expect(fetch).toHaveBeenCalledWith(url('voice'))
  })
})
