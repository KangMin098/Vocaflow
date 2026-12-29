// apps/web/src/components/kids/useKidsAudio.ts
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { voiceSrc } from '@/lib/play-content/voice'
import { isOpenaiClipUrl } from '@/lib/play-content/voice-openai'
import { isListenSlow, listenRate } from '@/lib/play-device/listen-speed'
import { dayClipUrl } from '@/lib/play-device/day-prefetch'

// 재생이 실제로 진행되는 동안은 길이와 무관하게 기다린다. 시간 초과는 완료가 아니다.
function watchProgress(audio: HTMLAudioElement, timeout: number, fail: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let last = audio.currentTime
  function suspend() {
    clearTimeout(timer)
    audio.ontimeupdate = null
  }
  function resume() {
    clearTimeout(timer)
    last = audio.currentTime
    timer = setTimeout(fail, timeout)
    audio.ontimeupdate = progress
  }
  function progress() {
    if (audio.currentTime > last) resume()
  }
  resume()
  return { suspend, resume }
}

export function useKidsAudio(stallTimeoutMs?: number) {
  const watch = useRef<ReturnType<typeof watchProgress> | null>(null)
  const current = useRef<HTMLAudioElement | null>(null)
  const mounted = useRef(true)
  const failedSrc = useRef<string | null>(null)
  // 바로 앞에 들은 소리 — 같은 소리를 다시 누르면 조금 느리게 들려준다.
  const lastPlayed = useRef<string | null>(null)
  const retryPending = useRef<Promise<void> | null>(null)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [paused, setPaused] = useState(false)
  const [pausedTime, setPausedTime] = useState<number | null>(null)
  const [activeSrc, setActiveSrc] = useState<string | null>(null)
  const stop = useCallback(() => {
    const audio = current.current
    watch.current?.suspend()
    watch.current = null
    current.current = null
    setPausedTime(null)
    retryPending.current = null
    failedSrc.current = null
    if (audio) { audio.onended = null; audio.onerror = null; audio.pause() }
    setPlaying(false); setPaused(false); setActiveSrc(null); setFailed(false)
  }, [])
  useEffect(() => {
    mounted.current = true
    const visibility = () => { if (document.visibilityState === 'hidden') stop() }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', stop)
    return () => { mounted.current = false; document.removeEventListener('visibilitychange', visibility); window.removeEventListener('pagehide', stop); stop() }
  }, [stop])
  const play = useCallback(async (src: string, options?: { rate?: number; onEnd?: (ok: boolean) => void }) => {
    if (!mounted.current) return
    stop()
    if (document.visibilityState === 'hidden') return
    // 소리 없이 읽는 책(혼자 읽기 · 소리 대기)의 빈 주소는 실패가 아니다 — 틀 것이 없을 뿐.
    if (!src) { options?.onEnd?.(true); return }
    let audio: HTMLAudioElement
    // 원어 음성(voice-g1)이 있으면 그 파일을, 없으면 원래 녹음을 튼다. 화면 비교용 activeSrc 는 원래 경로 그대로.
    const voiced = voiceSrc(src)
    // 37차 조용한 자리(받아 적기를 못 넘은 소리): 틀 것이 없을 뿐 — 옛 Gemini 녹음으로 돌아가지 않는다.
    if (!voiced) { options?.onEnd?.(true); return }
    // 하루 미리 받기(60차): 받아 둔 바이트가 있으면 그 blob 주소 — 망이 끊겨도 그날은 소리가 난다.
    try { audio = new Audio(dayClipUrl(voiced)) }
    catch { failedSrc.current = src; setFailed(true); options?.onEnd?.(false); return }
    current.current = audio
    setActiveSrc(src)
    // 이끎 책의 「느리게」는 정해진 속도(GUIDE_FLOW.slowRate)를 그대로 — 음높이는 브라우저 기본(preservesPitch)을 따른다.
    try { audio.playbackRate = options?.rate && options.rate > 0 && options.rate <= 2 ? options.rate : listenRate(src, lastPlayed.current, isListenSlow()) } catch { /* 속도를 못 바꾸는 기기는 보통 속도 */ }
    lastPlayed.current = src
    audio.onended = () => { if (current.current === audio) { stop(); options?.onEnd?.(true) } }
    const fail = () => { if (current.current === audio) { stop(); failedSrc.current = src; setFailed(true); options?.onEnd?.(false) } }
    if (stallTimeoutMs) watch.current = watchProgress(audio, stallTimeoutMs, fail)
    // 새 음성 파일이 없거나 깨졌으면 한 번만 원래 녹음으로 돌아간다.
    // cedar 클립(isOpenaiClipUrl)이 실패하면 그냥 실패 — 옛 Gemini 녹음으로 돌아가지 않는다.
    let fellBack = false
    audio.onerror = () => { if (!fellBack && voiced !== src && !isOpenaiClipUrl(voiced) && current.current === audio) { fellBack = true; audio.src = src; void audio.play().catch(fail) } else fail() }
    // Call native play before any await: Safari needs the original tap activation.
    try { await audio.play(); if (current.current === audio) setPlaying(true) }
    catch { fail() }
  }, [stop, stallTimeoutMs])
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
  const clipProgress = useCallback(() => {
    const audio = current.current
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0 || !Number.isFinite(audio.currentTime)) return null
    return Math.min(1, Math.max(0, audio.currentTime / audio.duration))
  }, [])
  const setSpeed = useCallback((speed: number) => {
    if (current.current && speed > 0 && speed <= 2) {
      try { current.current.playbackRate = speed } catch { /* 속도 조절 미지원 */ }
    }
  }, [])
  const togglePause = useCallback(async () => {
    const audio = current.current
    if (!audio || !playing || document.visibilityState === 'hidden') return
    if (!paused) {
      watch.current?.suspend()
      audio.pause()
      setPausedTime(audio.currentTime)
      setPaused(true)
      return
    }
    try {
      watch.current?.resume()
      await audio.play()
      if (current.current === audio) { setPaused(false); setPausedTime(null) }
    } catch {
      if (current.current === audio) { watch.current?.suspend(); setPaused(true) }
    }
  }, [paused, playing])
  const audio = current.current
  const pausedClip = paused && audio && pausedTime !== null && Number.isFinite(pausedTime)
    && Number.isFinite(audio.duration) && audio.duration > 0.1 ? {
      time: pausedTime, duration: audio.duration,
      seek(seconds: number) {
        if (current.current !== audio || !audio.paused || !Number.isFinite(seconds)) return
        try {
          // Stay short of ended so seeking cannot advance the narration queue.
          audio.currentTime = Math.min(audio.duration - 0.05, Math.max(0, seconds))
          setPausedTime(audio.currentTime)
        } catch { /* A non-seekable source keeps its original position. */ }
      },
    } : undefined
  return { play, retry, stop, failed, playing, activeSrc, position, clipProgress, paused, pausedClip, setSpeed, togglePause }
}
