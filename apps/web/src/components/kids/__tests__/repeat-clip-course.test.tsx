// apps/web/src/components/kids/__tests__/repeat-clip-course.test.tsx
// @vitest-environment happy-dom
// 따라 말하기 녹음이 기기 보관 클립에 코스·판을 붙이고, 「녹음 없이」 경로는 클립을 남기지 않는지(확인 경로 2 결속).
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const voice = vi.hoisted(() => ({ status: 'idle' as string, recording: null as string | null }))
const saveRecording = vi.hoisted(() => vi.fn(async () => true))
vi.mock('../useVoiceRecorder', () => ({ useVoiceRecorder: () => ({ ...voice, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() }) }))
vi.mock('../PlayLocalRecordings', async importOriginal => ({ ...(await importOriginal<typeof import('../PlayLocalRecordings')>()), usePlayLocalRecordings: () => ({ enabled: true, saveRecording }) }))

import { KidsActivityView } from '../Activities'
import { PlayClipCourseProvider } from '../PlayLocalRecordings'
import type { KidsActivity } from '../contracts'

const sun = { word: 'sun', ko: '해', audio: '/a/sun.mp3', image: '/i/sun.png' }
const repeat = { id: 'repeat-sun', kind: 'repeat', target: sun } as unknown as KidsActivity

let host: HTMLDivElement, root: Root | null = null
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; host = document.createElement('div'); document.body.append(host); saveRecording.mockClear(); voice.status = 'idle'; voice.recording = null })
afterEach(() => { act(() => root?.unmount()); root = null; host.remove() })
function render(node: React.ReactNode) { root = createRoot(host); act(() => root!.render(node)) }

describe('repeat clip course binding', () => {
  it('attaches course and revision to the saved device clip', () => {
    voice.status = 'ready'; voice.recording = 'blob:clip-1'
    render(<PlayClipCourseProvider courseId="sky-things-v0-02" revision="r1"><KidsActivityView activity={repeat} play={vi.fn()} onComplete={vi.fn()} /></PlayClipCourseProvider>)
    expect(saveRecording).toHaveBeenCalledOnce()
    expect(saveRecording).toHaveBeenCalledWith('blob:clip-1', { activityId: 'repeat-sun', word: 'sun', courseId: 'sky-things-v0-02', revision: 'r1' })
  })
  it('saves a clip without course outside a course player', () => {
    voice.status = 'ready'; voice.recording = 'blob:clip-2'
    render(<KidsActivityView activity={repeat} play={vi.fn()} onComplete={vi.fn()} />)
    expect(saveRecording).toHaveBeenCalledWith('blob:clip-2', { activityId: 'repeat-sun', word: 'sun' })
  })
  it('leaves no clip when the child speaks without recording', async () => {
    const complete = vi.fn(async () => {})
    render(<PlayClipCourseProvider courseId="sky-things-v0-02" revision="r1"><KidsActivityView activity={repeat} play={vi.fn()} onComplete={complete} /></PlayClipCourseProvider>)
    const button = [...host.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === '녹음 없이 소리 내어 말했어요' || b.textContent?.includes('녹음 없이'))!
    await act(async () => { button.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith({ activityId: 'repeat-sun', kind: 'repeat', firstCorrect: null, assisted: false })
    expect(saveRecording).not.toHaveBeenCalled()
  })
})
