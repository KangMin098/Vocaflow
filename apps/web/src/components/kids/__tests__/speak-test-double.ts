// apps/web/src/components/kids/__tests__/speak-test-double.ts
// 시험 전용 — 화면이 speakEnglish 에 어떤 글을 넘기는지 보려고, 시험이 심어 둔 가짜 window.speechSynthesis 로 흘려보낸다.
// 실제 speak.ts 는 R64 부터 검수 클립만 틀고 브라우저 음성을 부르지 않는다(no-browser-speech.test.ts · speak.test.ts).
type FakeSynth = { getVoices?: () => { lang: string }[]; cancel?: () => void; speak?: (u: unknown) => void }
type FakeUtter = new (text: string) => { lang: string; rate: number }
const synth = () => (globalThis as { window?: { speechSynthesis?: FakeSynth } }).window?.speechSynthesis
export function canSpeakEnglish(): boolean {
  const s = synth(); if (!s?.speak) return false
  const voices = s.getVoices?.() ?? []
  return voices.length === 0 || voices.some(v => /^en/i.test(v.lang))
}
export const subscribeVoices = () => () => {}
export function speakEnglish(text: string, rate = 0.85): void {
  const s = synth(), U = (globalThis as { SpeechSynthesisUtterance?: FakeUtter }).SpeechSynthesisUtterance
  if (!s?.speak || !U) return
  s.cancel?.()
  const u = new U(text); u.lang = 'en-US'; u.rate = rate
  s.speak(u)
}
