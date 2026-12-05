// apps/web/src/components/play-kid/useSpeech.ts
//
// 브라우저 내장 음성 합성(임시 음성). 영어 목소리가 없거나 API 가 없으면 `available=false` —
// 화면은 낱말을 크게 보여 주는 것으로 대신한다. `onWord` 는 낱말 경계마다 부른다
// (경계 이벤트가 없는 엔진은 끝에서 한 번에 다 읽은 것으로 친다).

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export function useSpeech() {
  const [available, setAvailable] = useState(false)
  const voice = useRef<SpeechSynthesisVoice | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const pick = () => {
      const vs = window.speechSynthesis.getVoices()
      voice.current = vs.find((v) => v.lang?.toLowerCase().startsWith('en')) ?? null
      setAvailable(!!voice.current)
    }
    pick()
    window.speechSynthesis.addEventListener('voiceschanged', pick)
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', pick)
      window.speechSynthesis.cancel()
    }
  }, [])

  const speak = useCallback(
    (text: string, opts?: { onWord?: (index: number) => void; onEnd?: () => void }) => {
      if (!available || !voice.current) {
        opts?.onEnd?.()
        return
      }
      const synth = window.speechSynthesis
      synth.cancel()
      const u = new SpeechSynthesisUtterance(text)
      u.voice = voice.current
      u.lang = voice.current.lang
      u.rate = 0.8
      const starts: number[] = []
      text.split(' ').reduce((pos, w) => (starts.push(pos), pos + w.length + 1), 0)
      u.onboundary = (e) => {
        if (e.name && e.name !== 'word') return
        let i = 0
        while (i + 1 < starts.length && (starts[i + 1] as number) <= e.charIndex) i++
        opts?.onWord?.(i)
      }
      u.onend = () => opts?.onEnd?.()
      u.onerror = () => opts?.onEnd?.()
      synth.speak(u)
    },
    [available],
  )

  return { available, speak }
}
