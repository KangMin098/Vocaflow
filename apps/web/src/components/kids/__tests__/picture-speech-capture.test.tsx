// apps/web/src/components/kids/__tests__/picture-speech-capture.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PlayFreeChoice } from '../PlayFreeChoice'
import type { KidsCourse, KidsWord } from '../contracts'

const voice = vi.hoisted(() => ({ status: 'idle', recording: null as string | null, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() }))
const local = vi.hoisted(() => ({ enabled: true, ready: true, saveRecording: vi.fn() }))
vi.mock('../useVoiceRecorder', () => ({ useVoiceRecorder: () => voice }))
vi.mock('../PlayLocalRecordings', () => ({ usePlayLocalRecordings: () => local, usePlayClipCourse: () => null }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
const word: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio: '/kids/media/test/sun.wav', picture: { src: '/kids/media/test/words.webp', x: 0, y: 0, columns: 4, rows: 4 } }
const course: KidsCourse = { id: 'c1', revision: '1', title: 'unit', unitId: 'u1', welcomeAudio: word.audio, completeAudio: word.audio, activities: [{ id: 'pic', kind: 'picture-card', words: [word], instruction: 'see', instructionAudio: word.audio }] }
let host: HTMLDivElement, root: Root
const close = vi.fn(), play = vi.fn(), stop = vi.fn()
function render() { act(() => root.render(<PlayFreeChoice courses={[course]} speechPracticeCourses={[{ id: 'c1', revision: '1' }]} onClose={close} play={play} stop={stop} />)) }
function button(label: string) { const result = host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`); if (!result) throw new Error(`missing ${label}`); return result }
function click(label: string) { act(() => button(label).click()) }
beforeEach(() => { Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); HTMLDialogElement.prototype.showModal = vi.fn(); HTMLDialogElement.prototype.close = vi.fn(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); voice.status = 'idle'; voice.recording = null; vi.clearAllMocks(); local.saveRecording.mockResolvedValue(true) })
afterEach(() => { act(() => root.unmount()); host.remove() })

it('keeps picture speaking open while microphone access, recording, and finalization are in progress', () => {
  render(); click('그림 보고 말하기 연습'); click('그림 보고 말하기 연습 1'); click('I said it')
  expect(button('Next activity').disabled).toBe(false)
  for (const status of ['requesting', 'recording', 'finalizing']) {
    voice.status = status; render()
    expect(button('홈으로').disabled).toBe(true)
    expect(button('고르기로 돌아가기').disabled).toBe(true)
    expect(host.querySelector('button[aria-label="Next activity"]')).toBeNull()
    expect(button('Hear Moru').disabled).toBe(true)
    click('홈으로'); expect(close).not.toHaveBeenCalled()
    if (status !== 'recording') { click('Cancel'); expect(voice.cancel).toHaveBeenCalled() }
  }
  voice.status = 'idle'; render()
  expect(button('홈으로').disabled).toBe(false)
  expect(button('Next activity').disabled).toBe(false)
  click('고르기로 돌아가기')
  expect(button('그림 보고 말하기 연습 1')).toBeTruthy()
})

it.each([true, false])('waits for local voice saving to settle (%s) before allowing navigation', async saved => {
  let finish!: (value: boolean) => void
  local.saveRecording.mockReturnValueOnce(new Promise<boolean>(resolve => { finish = resolve }))
  render(); click('그림 보고 말하기 연습'); click('그림 보고 말하기 연습 1'); click('I said it')
  voice.status = 'ready'; voice.recording = 'blob:https://localhost/voice'; render()
  expect(local.saveRecording).toHaveBeenCalledOnce()
  expect(button('홈으로').disabled).toBe(true)
  expect(host.querySelector('button[aria-label="Next activity"]')).toBeNull()
  expect(host.textContent).toContain('Saving your voice.')
  await act(async () => { finish(saved) })
  expect(button('홈으로').disabled).toBe(false)
  expect(button('Next activity').disabled).toBe(false)
  expect(Boolean(host.querySelector('button[aria-label="Voice saved"]'))).toBe(saved)
  expect(local.saveRecording).toHaveBeenCalledOnce()
})
