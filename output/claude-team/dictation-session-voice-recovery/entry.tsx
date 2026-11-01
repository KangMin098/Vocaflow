// output/claude-team/dictation-session-voice-recovery/entry.tsx
// 실제 DictationSessionClient + 실제 useAudioControl + 실제 AudioController 를 마운트한다(세션 저장은 대역).
// 기기 음성은 window.speechSynthesis 대역 — __speech.mode 로 다음 발화의 끝(onerror · onend · 무응답)을 고른다.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { DictationSessionClient } from '@/components/dictation/DictationSessionClient'

type U = { text: string; onend?: () => void; onerror?: (e: { error: string }) => void; onstart?: () => void }
type Speech = { mode: 'error' | 'end' | 'hang'; spoken: string[]; cancels: number; current: U | null; all: U[]; finish: (k: 'end' | 'error') => void }
declare global { interface Window { __writes: string[]; __speech: Speech; __fetches: number; __unmount: () => void } }
window.__writes = []
window.__fetches = 0
const realFetch = window.fetch
window.fetch = (...a) => { window.__fetches++; return realFetch(...a) }
const speech: Speech = { mode: 'error', spoken: [], cancels: 0, current: null, all: [],
  finish(k) { const u = speech.current; speech.current = null; if (!u) return; if (k === 'end') u.onend?.(); else u.onerror?.({ error: 'synthesis-failed' }) } }
window.__speech = speech
class FakeUtterance { text: string; lang = ''; rate = 1; pitch = 1; volume = 1; voice: unknown = null; onend?: () => void; onerror?: (e: { error: string }) => void; onstart?: () => void; constructor(t: string) { this.text = t } }
Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true })
Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
  getVoices: () => [{ lang: 'en-US', voiceURI: 'double-en', name: 'double', default: true, localService: true }],
  addEventListener() {}, removeEventListener() {}, speaking: false, pause() {}, resume() {},
  speak(u: U) { speech.spoken.push(u.text); speech.all.push(u); speech.current = u; const m = speech.mode; if (m !== 'hang') setTimeout(() => { if (speech.current === u) speech.finish(m) }, 30) },
  // Chrome 처럼 진행 중 발화를 끊으면 onerror('interrupted') 를 보낸다.
  cancel() { speech.cancels++; const u = speech.current; speech.current = null; u?.onerror?.({ error: 'interrupted' }) },
} })

function App() {
  const [mounted, setMounted] = useState(true)
  window.__unmount = () => setMounted(false)
  return <main className="mx-auto max-w-[960px] p-6">{mounted && <DictationSessionClient />}</main>
}
createRoot(document.getElementById('root')!).render(<App />)
