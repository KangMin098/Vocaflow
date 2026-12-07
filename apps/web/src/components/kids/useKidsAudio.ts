// apps/web/src/components/kids/useKidsAudio.ts
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

export function useKidsAudio() {
  const current = useRef<HTMLAudioElement | null>(null)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const stop = useCallback(() => {
    if (current.current) { current.current.pause(); current.current.onended = null; current.current.onerror = null }
    current.current = null
    setPlaying(false)
  }, [])
  useEffect(() => stop, [stop])
  const play = useCallback(async (src: string) => {
    stop()
    setFailed(false)
    const audio = new Audio(src)
    current.current = audio
    audio.onended = () => { if (current.current === audio) setPlaying(false) }
    audio.onerror = () => { if (current.current === audio) { setFailed(true); setPlaying(false) } }
    try { await audio.play(); if (current.current === audio) setPlaying(true) }
    catch { if (current.current === audio) { setFailed(true); setPlaying(false) } }
  }, [stop])
  return { play, stop, failed, playing }
}
