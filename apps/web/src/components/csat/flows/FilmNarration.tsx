// apps/web/src/components/csat/flows/FilmNarration.tsx
'use client'
// 학습지도 첫 진입 필름(8장면판)의 내레이션 — 필름 아래 자막 한 줄(기본 켜짐) + 첫 장면의 글자 단추 「소리 켜고 보기」.
// 누르기 전에는 소리를 내지 않는다(자동 재생 아님). 글은 lectureL0() 의 그 장면 큐 그대로 — 여기서 짓지 않는다.
import { useEffect, useMemo, useState } from 'react'

import { lectureL0 } from '@/lib/csat/lecture/guide-scripts'

/** 장면 n(1부터)의 내레이션 글 — film:scene:n 큐. 없으면 null */
export function filmCueText(n: number): string | null {
  const cue = lectureL0().cues.find((c) => c.target.kind === 'film' && c.target.id === `scene:${n}`)
  return cue ? cue.segments.map((g) => g.text).join(' ') : null
}

/** 한국어 음성으로 한 번 읽는다(WebSpeech · 없으면 조용히) — 각인 층 자막도 같은 길을 쓴다 */
export function speak(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'ko-KR'
    const ko = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith('ko'))
    if (ko) u.voice = ko
    window.speechSynthesis.speak(u)
  } catch { /* 소리를 못 내도 자막은 그대로 */ }
}

export function FilmNarration({ scene }: { scene: number }) {
  const [sound, setSound] = useState(false)
  const [captions, setCaptions] = useState(true)
  const text = useMemo(() => (scene > 0 ? filmCueText(scene) : null), [scene])
  // 소리를 켠 뒤에만 장면이 바뀔 때 그 장면 글을 읽는다
  useEffect(() => { if (sound && text) speak(text) }, [sound, text])
  useEffect(() => () => { try { window.speechSynthesis?.cancel() } catch { /* 없음 */ } }, [])
  if (!text) return null
  return (
    <div className="mt-2 flex flex-wrap items-start gap-x-4 gap-y-1" data-testid="film-narration" data-scene={scene}>
      {captions ? <p className="m-0 min-w-0 flex-1 text-[15px] leading-relaxed text-[var(--t1)] break-keep" aria-live="polite" data-testid="film-caption">{text}</p> : <span className="flex-1" />}
      <span className="flex shrink-0 gap-3">
        {scene === 1 && !sound ? (
          <button type="button" className="min-h-[44px] text-[14px] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" onClick={() => setSound(true)} data-testid="film-sound-on">소리 켜고 보기</button>
        ) : null}
        {sound ? (
          <button type="button" className="min-h-[44px] text-[14px] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" onClick={() => { setSound(false); try { window.speechSynthesis?.cancel() } catch { /* 없음 */ } }} data-testid="film-sound-off">소리 끄기</button>
        ) : null}
        <button type="button" className="min-h-[44px] text-[14px] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" onClick={() => setCaptions((v) => !v)} data-testid="film-caption-toggle">{captions ? '자막 끄기' : '자막 켜기'}</button>
      </span>
    </div>
  )
}
