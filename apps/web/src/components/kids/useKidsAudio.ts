// apps/web/src/components/kids/useKidsAudio.ts
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

export function useKidsAudio() {
  const current = useRef<HTMLAudioElement | null>(null)
  const mounted = useRef(true)
  const failedSrc = useRef<string | null>(null)
  const retryPending = useRef<Promise<void> | null>(null)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [activeSrc, setActiveSrc] = useState<string | null>(null)
  const stop = useCallback(() => {
    const audio = current.current
    current.current = null
    retryPending.current = null
    failedSrc.current = null
    if (audio) { audio.onended = null; audio.onerror = null; audio.pause() }
    setPlaying(false); setActiveSrc(null); setFailed(false)
  }, [])
  useEffect(() => {
    mounted.current = true
    const visibility = () => { if (document.visibilityState === 'hidden') stop() }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', stop)
    return () => { mounted.current = false; document.removeEventListener('visibilitychange', visibility); window.removeEventListener('pagehide', stop); stop() }
  }, [stop])
  const play = useCallback(async (src: string) => {
    if (!mounted.current) return
    stop()
    if (document.visibilityState === 'hidden') return
    let audio: HTMLAudioElement
    try { audio = new Audio(src) }
    catch { failedSrc.current = src; setFailed(true); return }
    current.current = audio
    setActiveSrc(src)
    audio.onended = () => { if (current.current === audio) stop() }
    const fail = () => { if (current.current === audio) { stop(); failedSrc.current = src; setFailed(true) } }
    audio.onerror = fail
    // Call native play before any await: Safari needs the original tap activation.
    try { await audio.play(); if (current.current === audio) setPlaying(true) }
    catch { fail() }
  }, [stop])
  const retry = useCallback((): Promise<void> => {
    if (!mounted.current || document.visibilityState === 'hidden') return Promise.resolve()
    if (retryPending.current) return retryPending.current
    const src = failedSrc.current
    if (!src) return Promise.resolve()
    // Only an explicit retry reuses a failure. A different play() remains free to replace it.
    const pending = play(src)
    retryPending.current = pending
    void pending.finally(() => { if (retryPending.current === pending) retryPending.current = null })
    return pending
  }, [play])
  /** 지금 재생 중인 소리의 위치(초). 따라 읽기 하이라이트에만 쓴다. */
  const position = useCallback(() => current.current?.currentTime ?? 0, [])
  return { play, retry, stop, failed, playing, activeSrc, position }
}
