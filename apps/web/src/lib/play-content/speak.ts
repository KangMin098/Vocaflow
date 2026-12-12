// apps/web/src/lib/play-content/speak.ts
// Play 영어 소리 — 브라우저 음성(en-US)으로 낱말·문장을 들려준다.
// 음성을 못 쓰는 기기에서는 아무것도 하지 않는다(화면에는 글자로만 남는다). 정원·탐험 엽서가 함께 쓴다.

/** 이 기기에서 영어 음성을 낼 수 있는지 — 음성 목록이 아직 비어 있으면(불러오는 중) 낼 수 있다고 본다. */
export function canSpeakEnglish(): boolean {
  try {
    if (typeof window === 'undefined') return false
    const synth = window.speechSynthesis
    if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') return false
    const voices = synth.getVoices()
    return voices.length === 0 || voices.some(voice => /^en/i.test(voice.lang))
  } catch { return false }
}

/** 음성 목록이 바뀌면 알린다(useSyncExternalStore 구독용). */
export function subscribeVoices(listener: () => void): () => void {
  try {
    const synth = typeof window === 'undefined' ? null : window.speechSynthesis
    if (!synth || typeof synth.addEventListener !== 'function') return () => {}
    synth.addEventListener('voiceschanged', listener)
    return () => synth.removeEventListener('voiceschanged', listener)
  } catch { return () => {} }
}

/** 영어로 들려주기 — 앞서 말하던 소리는 끊고 새로 말한다. */
export function speakEnglish(text: string, rate = 0.85): void {
  try {
    const synth = window.speechSynthesis
    if (!synth) return
    synth.cancel()
    const say = new SpeechSynthesisUtterance(text)
    say.lang = 'en-US'; say.rate = rate
    synth.speak(say)
  } catch { /* 음성을 못 쓰는 기기는 조용히 넘어간다 */ }
}
