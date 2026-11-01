// output/claude-team/dictation-relisten-recovery/entry.tsx
// 실제 DictationAttemptRows 를 speaker 주입 없이(기본 systemSpeaker → 실제 AudioController) 마운트한다.
// 기기 음성은 window.speechSynthesis 대역 — __speech.mode 로 다음 발화의 끝(onerror · onend · 무응답)을 고른다.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { DictationAttemptRows } from '@/components/dictation/DictationResultsClient'

type U = { text: string; onend?: () => void; onerror?: (e: { error: string }) => void; onstart?: () => void }
type Speech = { mode: 'error' | 'end' | 'hang'; spoken: string[]; cancels: number; current: U | null; finish: (k: 'end' | 'error') => void }
declare global { interface Window { __writes: string[]; __speech: Speech; __fetches: number; __setReview: (v: boolean) => void; __unmount: () => void } }
window.__writes = []
window.__fetches = 0
const realFetch = window.fetch
window.fetch = (...a) => { window.__fetches++; return realFetch(...a) }
const speech: Speech = { mode: 'error', spoken: [], cancels: 0, current: null,
  finish(k) { const u = speech.current; speech.current = null; if (!u) return; if (k === 'end') u.onend?.(); else u.onerror?.({ error: 'synthesis-failed' }) } }
window.__speech = speech
class FakeUtterance { text: string; lang = ''; rate = 1; pitch = 1; volume = 1; voice: unknown = null; onend?: () => void; onerror?: (e: { error: string }) => void; onstart?: () => void; constructor(t: string) { this.text = t } }
Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true })
Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
  getVoices: () => [{ lang: 'en-US', voiceURI: 'double-en', name: 'double', default: true, localService: true }],
  addEventListener() {}, removeEventListener() {},
  speak(u: U) { speech.spoken.push(u.text); speech.current = u; const m = speech.mode; if (m !== 'hang') setTimeout(() => { if (speech.current === u) speech.finish(m) }, 30) },
  // Chrome 처럼 진행 중 발화를 끊으면 onerror('interrupted') 를 보낸다.
  cancel() { speech.cancels++; const u = speech.current; speech.current = null; u?.onerror?.({ error: 'interrupted' }) },
} })

const base = { accuracy: 60, hintsUsed: 0, replayCount: 0, skipped: false, targetWords: [], targetHits: [] }
const attempts = [
  { ...base, itemIdx: 0, expected: 'The cats sat down by the window.', userInput: 'the cat sat down', wordResults: [
    { expected: 'the', actual: 'the', status: 'correct' as const, similarity: 1 },
    { expected: 'cats', actual: 'cat', status: 'misspelled' as const, similarity: 0.8 },
    { expected: 'window', actual: '', status: 'missing' as const, similarity: 0 }], errorTags: ['inflection', 'tail-drop'] },
  { ...base, itemIdx: 1, expected: 'She opened the second door slowly.', userInput: 'she opened the door', wordResults: [], errorTags: [] },
]

function App() {
  const [review, setReview] = useState(true)
  const [mounted, setMounted] = useState(true)
  window.__setReview = setReview
  window.__unmount = () => setMounted(false)
  return (
    <main className="mx-auto max-w-[720px] p-6">
      <section className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)]">
        {mounted && <DictationAttemptRows attempts={attempts} reviewEnabled={review} voiceAvailable />}
      </section>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
