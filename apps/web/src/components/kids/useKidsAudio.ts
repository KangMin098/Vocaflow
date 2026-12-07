// apps/web/src/components/kids/useKidsAudio.ts
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

export function useKidsAudio() {
  const current = useRef<HTMLAudioElement | null>(null)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [activeSrc, setActiveSrc] = useState<string | null>(null)
  const stop = useCallback(() => {
    const audio = current.current
    current.current = null
    if (audio) { audio.onended = null; audio.onerror = null; audio.pause() }
    setPlaying(false); setActiveSrc(null)
  }, [])
  useEffect(() => {
    const visibility = () => { if (document.visibilityState === 'hidden') stop() }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', stop)
    return () => { document.removeEventListener('visibilitychange', visibility); window.removeEventListener('pagehide', stop); stop() }
  }, [stop])
  const play = useCallback(async (src: string) => {
    stop()
    setFailed(false)
    if (document.visibilityState === 'hidden') return
    const audio = new Audio(src)
    current.current = audio
    setActiveSrc(src)
    audio.onended = () => { if (current.current === audio) stop() }
    audio.onerror = () => { if (current.current === audio) { stop(); setFailed(true) } }
    // Call native play before any await: Safari needs the original tap activation.
    try { await audio.play(); if (current.current === audio) setPlaying(true) }
    catch { if (current.current === audio) { stop(); setFailed(true) } }
  }, [stop])
  return { play, stop, failed, playing, activeSrc }
}
