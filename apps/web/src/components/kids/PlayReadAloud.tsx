// apps/web/src/components/kids/PlayReadAloud.tsx
'use client'
/* eslint-disable @next/next/no-img-element -- Render the selected published book page. */
import { flatArt } from '@/lib/play-content/flat-art'
import { reviewedStoryImage } from '@/lib/play-content/reviewed-story-art'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Ear, Mic, Play, RotateCcw, Square, X } from 'lucide-react'
import type { KidsActivity } from './contracts'
import { useVoiceRecorder } from './useVoiceRecorder'
import { track } from '@/lib/analytics/client'
import { useStayAwake } from '@/lib/play-device/stay-awake'
import './play-read-aloud.css'

/** Page-local voice exploration. No upload, grade, completion receipt or reward. */
export function PlayReadAloud({ activity, canRead, play, stop, onClose, audioRecovery }: {
  activity: Extract<KidsActivity, { kind: 'book' }>; canRead: boolean
  play: (src: string) => void; stop: () => void; onClose: () => void; audioRecovery?: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null), replay = useRef<HTMLAudioElement>(null)
  const voice = useVoiceRecorder()
  const cancelVoice = voice.cancel
  const [pageIndex, setPageIndex] = useState(0), [imageFailed, setImageFailed] = useState(false)
  const [imageRatio, setImageRatio] = useState(1.6)
  const [replayError, setReplayError] = useState(false), [withoutMic, setWithoutMic] = useState(false)
  const alive = useRef(true), playbackGeneration = useRef(0), captureLock = useRef(false), callbacks = useRef({ stop, cancel: voice.cancel })
  callbacks.current = { stop, cancel: voice.cancel }
  const busy = ['requesting', 'recording', 'finalizing'].includes(voice.status)
  const page = activity.pages[pageIndex]
  useStayAwake(canRead)
  useEffect(() => { captureLock.current = busy }, [busy, voice.status])
  useEffect(() => {
    alive.current = true
    const element = dialog.current, previous = document.activeElement as HTMLElement | null
    element?.showModal()
    const silence = () => { playbackGeneration.current += 1; replay.current?.pause(); callbacks.current.stop() }
    const suspend = () => { silence(); callbacks.current.cancel(); captureLock.current = false }
    const hidden = () => { if (document.visibilityState === 'hidden') suspend() }
    window.addEventListener('pagehide', suspend); document.addEventListener('visibilitychange', hidden)
    return () => {
      alive.current = false; silence(); callbacks.current.cancel(); element?.close()
      window.removeEventListener('pagehide', suspend); document.removeEventListener('visibilitychange', hidden)
      if (previous?.isConnected) previous.focus()
    }
  }, [])
  useEffect(() => { if (!canRead) { playbackGeneration.current += 1; replay.current?.pause(); stop(); cancelVoice(); captureLock.current = false } }, [canRead, stop, cancelVoice])
  function silence() { playbackGeneration.current += 1; replay.current?.pause(); stop(); setReplayError(false) }
  function cancel() { silence(); voice.cancel(); captureLock.current = false }
  function close() { if (captureLock.current) return; cancel(); onClose() }
  function move(next: number) {
    if (captureLock.current || !canRead || next < 0 || next >= activity.pages.length) return
    cancel(); setPageIndex(next); setImageFailed(false); setWithoutMic(false)
  }
  async function record() {
    if (!canRead || captureLock.current || imageFailed || document.visibilityState === 'hidden') return
    captureLock.current = true; silence(); setWithoutMic(false); await voice.start()
  }
  async function hear() {
    if (!canRead || captureLock.current || !replay.current) return
    stop(); setReplayError(false)
    const generation = ++playbackGeneration.current
    try { await replay.current.play(); if (alive.current && generation === playbackGeneration.current) track({ name: 'kids_action', props: { action: 'read_aloud_replay', activity: 'book' } }) } catch { if (alive.current && generation === playbackGeneration.current) setReplayError(true) }
  }
  return <dialog ref={dialog} className="kids-book-dialog play-read-aloud-dialog" lang="en" aria-label="Read the book out loud" onCancel={event => { event.preventDefault(); close() }}>
    <header><BookOpen size={36} aria-hidden="true" /><button className="kids-button" aria-label="Close" disabled={busy} onClick={close}><X size={36} /></button></header>
    <div className="play-read-aloud-page" style={{ width: `min(100%, ${44 * imageRatio}dvh)`, aspectRatio: imageRatio }}>
      {!imageFailed ? <img key={page.image} src={flatArt(reviewedStoryImage(page.image, pageIndex, page.line?.text ?? ''))} alt={page.imageAlt} draggable={false} onLoad={event => { const image = event.currentTarget; if (image.naturalWidth > 0 && image.naturalHeight > 0) setImageRatio(image.naturalWidth / image.naturalHeight) }} onError={() => { cancel(); setImageFailed(true) }} /> : <button className="kids-button" aria-label="Load the picture again" onClick={() => setImageFailed(false)}><RotateCcw size={40} /></button>}
      {!imageFailed && page.hotspots.map((spot, index) => <button key={index} className="kids-button play-read-aloud-hotspot" aria-label={`Hear ${page.words[spot.wordIndex].word}`} disabled={busy || !canRead} style={{ left: `${spot.x}%`, top: `${spot.y}%` }} onClick={() => { silence(); play(page.words[spot.wordIndex].audio) }}><Ear size={30} /></button>)}
    </div>
    <div className="play-read-aloud-controls">
      <button className="kids-button" aria-label="Previous page" disabled={busy || !canRead || pageIndex === 0} onClick={() => move(pageIndex - 1)}><ArrowLeft size={38} /></button>
      <button className="kids-button" aria-label="Hear this page" disabled={busy || !canRead || imageFailed} onClick={() => { silence(); play(page.audio) }}><Ear size={38} /></button>
      <span aria-label={`Page ${pageIndex + 1} of ${activity.pages.length}`}>{pageIndex + 1} / {activity.pages.length}</span>
      {pageIndex < activity.pages.length - 1 ? <button className="kids-button" aria-label="Next page" disabled={busy || !canRead || imageFailed} onClick={() => move(pageIndex + 1)}><ArrowRight size={38} /></button> : <button className="kids-button" aria-label="Back to the books" disabled={busy} onClick={close}><BookOpen size={38} /></button>}
    </div>
    <div className="play-read-aloud-controls" aria-label="Read in my voice">
      {voice.status === 'requesting' || voice.status === 'finalizing' ? <button className="kids-button" aria-label="Cancel recording" onClick={cancel}><X size={38} /></button> : voice.status === 'recording' ? <button className="kids-button" aria-label="Stop recording" onClick={voice.stopRecording}><Square size={38} /></button> : <button className="kids-button" aria-label="Record my voice for this page" disabled={!canRead || imageFailed} onClick={() => void record()}><Mic size={40} /></button>}
      {voice.recording && <><audio ref={replay} src={voice.recording} preload="none" aria-label="My voice for this page" /><button className="kids-button" aria-label={replayError ? 'Play my voice again' : 'Hear my voice'} disabled={busy || !canRead} onClick={() => void hear()}>{replayError ? <RotateCcw size={38} /> : <Play size={38} />}</button></>}
      <button className="kids-button" aria-label="Read out loud without the mic" aria-pressed={withoutMic} disabled={!canRead} onClick={() => { cancel(); setWithoutMic(true) }}><BookOpen size={38} /><Mic size={24} aria-hidden="true" /></button>
    </div>
    {voice.status === 'unavailable' && <p role="status">No mic? You can still read with the pictures and turn the page.</p>}
    {withoutMic && <p role="status">Look at the picture and read in your voice. Turn the page when you are ready.</p>}
    <p className="kids-sr">You can record up to 15 seconds. It plays only on this device and goes away when you turn the page or leave. No scores, no uploads, no stars.</p>
    {audioRecovery}
  </dialog>
}
