// output/claude-team/librivox-playback-recovery/harness/entry.tsx
// 실제 FloatingAudioPlayer(LibriVox 소스)를 대역 미디어로 띄운다 — 소리는 나지 않는다(HTMLMediaElement.play/pause 는 check-http 의 init script 가 바꾼다).
// 숨은 조작 단추로 챕터 A→B 교체 · 소스 browser/librivox 전환 · 언마운트를 일으킨다.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'

import { FloatingAudioPlayer, type AudioSource } from '@/components/workspace/FloatingAudioPlayer'
import type { ChapterAudio } from '@/lib/workspace/chapter-audio'

const part = (url: string, title: string) => ({ url, title, reader: 'Fake Reader', secs: 120 })
const chapter = (key: string, parts: ReturnType<typeof part>[]): ChapterAudio =>
  ({ url: parts[0]!.url, title: key, reader: 'Fake Reader', secs: 120, librivoxUrl: null, consistency: 'solo', sectionNumber: 1, parts }) as unknown as ChapterAudio
const A = chapter('A', [part('/fake-media/a1.mp3', 'A1'), part('/fake-media/a2.mp3', 'A2')])
const B = chapter('B', [part('/fake-media/b1.mp3', 'B1')])

function App() {
  const [ch, setCh] = useState(A)
  const [source, setSource] = useState<AudioSource>('librivox')
  const [mounted, setMounted] = useState(true)
  return (
    <div>
      <div style={{ position: 'fixed', top: 0, left: 0, opacity: 0.01 }}>
        <button id="h-ch-b" tabIndex={-1} onClick={() => setCh(B)}>chapter-b</button>
        <button id="h-src-browser" tabIndex={-1} onClick={() => setSource('browser')}>browser</button>
        <button id="h-src-librivox" tabIndex={-1} onClick={() => setSource('librivox')}>librivox</button>
        <button id="h-unmount" tabIndex={-1} onClick={() => setMounted(false)}>unmount</button>
      </div>
      <main style={{ padding: 24 }}><h1>harness</h1></main>
      {mounted && <FloatingAudioPlayer sentences={[]} onClose={() => {}} isVisible chapterAudio={ch} source={source} onSourceChange={setSource} />}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
