// apps/web/src/components/kids/__tests__/speak-check.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SpeakCheck } from '../activities/SpeakCheck'
import { configureSpeech, type SpeechDriver } from '@/lib/play-device/speech'

let host: HTMLDivElement, root: Root
const flush = async () => { for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve() }) }
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); configureSpeech(null) })

const driver = (heard: string[] | Error, available = true): SpeechDriver => ({ available: async () => available, listen: async () => { if (heard instanceof Error) throw heard; return heard }, stop: async () => {} })
const button = () => host.querySelector<HTMLButtonElement>('.kids-speak-check')

describe('speak to Moru', () => {
  it('is hidden on the web and where no on-device recognizer exists', async () => {
    await act(async () => root.render(<SpeakCheck word="cat" replay={vi.fn()} />)); await flush()
    expect(button()).toBeNull()
    configureSpeech(driver(['cat'], false))
    await act(async () => root.render(<SpeakCheck key="b" word="cat" replay={vi.fn()} />)); await flush()
    expect(button()).toBeNull()
  })
  it('sparkles when Moru hears the word', async () => {
    configureSpeech(driver(['a cat']))
    await act(async () => root.render(<SpeakCheck word="cat" replay={vi.fn()} />)); await flush()
    await act(async () => { button()!.click() }); await flush()
    expect(button()!.dataset.state).toBe('heard')
    expect(host.textContent).toContain('알아들었어요')
  })
  it('otherwise plays the word again and invites one more try', async () => {
    configureSpeech(driver(['dog']))
    const replay = vi.fn()
    await act(async () => root.render(<SpeakCheck word="cat" replay={replay} />)); await flush()
    await act(async () => { button()!.click() }); await flush()
    expect(button()!.dataset.state).toBe('again')
    expect(replay).toHaveBeenCalledTimes(1)
  })
  it('a refused microphone quietly removes the button', async () => {
    configureSpeech(driver(new Error('denied')))
    await act(async () => root.render(<SpeakCheck word="cat" replay={vi.fn()} />)); await flush()
    await act(async () => { button()!.click() }); await flush()
    expect(button()).toBeNull()
  })
})
