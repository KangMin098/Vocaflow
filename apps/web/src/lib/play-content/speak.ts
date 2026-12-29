// apps/web/src/lib/play-content/speak.ts
// Play 영어 소리 — 검수를 통과한 녹음 클립(voice.ts 낱말 색인)이 있는 낱말만 들려준다.
// R64(검수 04): 브라우저 즉석 음성(speechSynthesis)은 아이 화면에서 쓰지 않는다. 클립이 없으면 소리 없이
// 화면의 글자·그림 안내만 남는다. 정원·장터·탐험 엽서·박물관·집·말벗·펫·스티커·친구 책이 함께 쓴다.
import { wordClipSrc } from './voice'

type Lookup = (id: string) => string | null
const reviewed: Lookup = id => wordClipSrc(id)

/** 검수 클립 키 — 한 낱말(소문자 · 끝 문장부호 뺌)만. 여러 낱말 문장은 클립이 없다고 본다. */
export function reviewedClipKey(text: string): string | null {
  const plain = text.trim().toLowerCase().replace(/[’]/g, "'").replace(/[.!?,]+$/g, '')
  return /^[a-z']+$/.test(plain) ? `word/${plain}` : null
}

/** 이 글에 검수 클립이 있는지 — 없으면 듣기 단추를 숨기고 글자로만 보인다. 글이 없으면 false. */
export function canSpeakEnglish(text?: string, lookup: Lookup = reviewed): boolean {
  if (!text) return false
  const key = reviewedClipKey(text)
  return !!(key && lookup(key))
}

/** 클립 목록은 빌드 때 정해져 바뀌지 않는다(useSyncExternalStore 구독용 · 아무것도 하지 않는다). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- 구독 꼴을 맞추려고 받기만 한다
export function subscribeVoices(_listener: () => void): () => void {
  return () => {}
}

let playing: HTMLAudioElement | null = null
/**
 * 영어로 들려주기 — 검수 클립이 있으면 그 녹음을 틀고(앞서 틀던 클립은 멈춘다), 없으면 조용히 넘어간다.
 * rate 는 예전 호출과 맞추려고 받기만 한다(녹음은 속도를 바꾸지 않는다).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- 예전 호출과 맞추려고 받기만 한다
export function speakEnglish(text: string, _rate = 0.85, lookup: Lookup = reviewed): void {
  try {
    if (typeof Audio === 'undefined') return
    const key = reviewedClipKey(text)
    const src = key ? lookup(key) : null
    if (!src) return
    playing?.pause()
    const audio = new Audio(src)
    playing = audio
    const started = audio.play()
    if (started && typeof started.catch === 'function') started.catch(() => { /* 재생 막힘은 조용히 */ })
  } catch { /* 소리를 못 내는 기기는 조용히 넘어간다 */ }
}
