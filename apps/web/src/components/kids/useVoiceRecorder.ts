// apps/web/src/components/kids/useVoiceRecorder.ts
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

export type VoiceRecorderStatus = 'idle' | 'requesting' | 'recording' | 'finalizing' | 'ready' | 'unavailable'

/** Local-only, fifteen-second capture. No recording or transcript leaves this hook. */
export function useVoiceRecorder() {
  const [status, setStatus] = useState<VoiceRecorderStatus>('idle')
  const [unavailableReason, setUnavailableReason] = useState<'unsupported' | 'permission' | 'capture' | null>(null)
  const [recording, setRecording] = useState<string | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const objectUrl = useRef<string | null>(null)
  const alive = useRef(true)
  const generation = useRef(0)
  const requesting = useRef<number | null>(null)
  const timer = useRef<number | null>(null)
  const clearTimer = useCallback(() => { if (timer.current !== null) window.clearTimeout(timer.current); timer.current = null }, [])
  const cancelCapture = useCallback(() => {
    // Invalidate first: stop may dispatch callbacks immediately or much later.
    generation.current += 1; requesting.current = null; clearTimer()
    const previous = recorder.current, media = stream.current
    recorder.current = null; stream.current = null
    try { if (previous?.state === 'recording') previous.stop() }
    catch { /* Releasing the microphone still takes priority if the recorder failed. */ }
    finally { media?.getTracks().forEach(track => track.stop()) }
  }, [clearTimer])
  const revokeRecording = useCallback(() => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    objectUrl.current = null
  }, [])
  /** Discard the current request/capture and any completed local recording. */
  const cancel = useCallback(() => {
    cancelCapture(); revokeRecording()
    if (alive.current) { setRecording(null); setStatus('idle'); setUnavailableReason(null) }
  }, [cancelCapture, revokeRecording])
  useEffect(() => {
    alive.current = true
    const suspend = () => { cancelCapture(); setStatus(objectUrl.current ? 'ready' : 'idle') }
    const visibility = () => { if (document.visibilityState === 'hidden') suspend() }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', suspend)
    return () => {
      alive.current = false
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', suspend)
      cancelCapture(); revokeRecording()
    }
  }, [cancelCapture, revokeRecording])
  const stopRecording = useCallback(() => {
    clearTimer()
    const media = stream.current
    try { if (recorder.current?.state === 'recording') { setStatus('finalizing'); recorder.current.stop() } }
    catch { cancelCapture(); if (alive.current) { setUnavailableReason('capture'); setStatus('unavailable') } }
    finally { media?.getTracks().forEach(track => track.stop()) }
  }, [cancelCapture, clearTimer])
  const start = useCallback(async () => {
    const pageHidden = () => document.visibilityState === 'hidden'
    if (!alive.current || recorder.current || requesting.current !== null || pageHidden()) return
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) { setUnavailableReason('unsupported'); setStatus('unavailable'); return }
    const request = ++generation.current
    requesting.current = request; setUnavailableReason(null); setStatus('requesting')
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current || request !== generation.current || pageHidden()) { media.getTracks().forEach(track => track.stop()); return }
      stream.current = media
      const mimeType = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(type => MediaRecorder.isTypeSupported(type))
      const next = new MediaRecorder(media, mimeType ? { mimeType } : undefined)
      const chunks: Blob[] = []
      const isCurrent = () => alive.current && request === generation.current && recorder.current === next
      next.ondataavailable = event => { if (isCurrent() && event.data.size) chunks.push(event.data) }
      next.onstop = () => {
        media.getTracks().forEach(track => track.stop())
        if (!isCurrent()) return
        clearTimer(); recorder.current = null; stream.current = null
        const blob = new Blob(chunks, { type: next.mimeType })
        if (!blob.size) { setUnavailableReason('capture'); setStatus('unavailable'); return }
        revokeRecording()
        objectUrl.current = URL.createObjectURL(blob)
        setRecording(objectUrl.current); setStatus('ready')
      }
      next.onerror = () => { media.getTracks().forEach(track => track.stop()); if (isCurrent()) { cancelCapture(); setUnavailableReason('capture'); setStatus('unavailable') } }
      recorder.current = next; next.start(); setStatus('recording')
      timer.current = window.setTimeout(stopRecording, 15000)
    } catch (error) { if (alive.current && request === generation.current) { cancelCapture(); setUnavailableReason(error instanceof Error && (error.name === 'NotAllowedError' || error.name === 'SecurityError') ? 'permission' : 'capture'); setStatus('unavailable') } }
    finally { if (requesting.current === request) requesting.current = null }
  }, [cancelCapture, clearTimer, revokeRecording, stopRecording])
  return { status, unavailableReason, recording, start, stopRecording, cancel }
}
