// apps/web/src/components/kids/PlayReadAloud.tsx
'use client'
/* eslint-disable @next/next/no-img-element -- Render the selected published book page. */
import { flatArt } from '@/lib/play-content/flat-art'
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
  return <dialog ref={dialog} className="kids-book-dialog play-read-aloud-dialog" aria-label="그림책 소리 내어 읽기" onCancel={event => { event.preventDefault(); close() }}>
    <header><BookOpen size={36} aria-hidden="true" /><button className="kids-button" aria-label="소리 내어 읽기 닫기" disabled={busy} onClick={close}><X size={36} /></button></header>
    <div className="play-read-aloud-page" style={{ width: `min(100%, ${44 * imageRatio}dvh)`, aspectRatio: imageRatio }}>
      {!imageFailed ? <img key={page.image} src={flatArt(page.image)} alt={page.imageAlt} draggable={false} onLoad={event => { const image = event.currentTarget; if (image.naturalWidth > 0 && image.naturalHeight > 0) setImageRatio(image.naturalWidth / image.naturalHeight) }} onError={() => { cancel(); setImageFailed(true) }} /> : <button className="kids-button" aria-label="책 그림 다시 불러오기" onClick={() => setImageFailed(false)}><RotateCcw size={40} /></button>}
      {!imageFailed && page.hotspots.map((spot, index) => <button key={index} className="kids-button play-read-aloud-hotspot" aria-label={`${page.words[spot.wordIndex].word} 소리 듣기`} disabled={busy || !canRead} style={{ left: `${spot.x}%`, top: `${spot.y}%` }} onClick={() => { silence(); play(page.words[spot.wordIndex].audio) }}><Ear size={30} /></button>)}
    </div>
    <div className="play-read-aloud-controls">
      <button className="kids-button" aria-label="이전 책장" disabled={busy || !canRead || pageIndex === 0} onClick={() => move(pageIndex - 1)}><ArrowLeft size={38} /></button>
      <button className="kids-button" aria-label="이 책장 소리 듣기" disabled={busy || !canRead || imageFailed} onClick={() => { silence(); play(page.audio) }}><Ear size={38} /></button>
      <span aria-label={`${activity.pages.length}장 중 ${pageIndex + 1}장`}>{pageIndex + 1} / {activity.pages.length}</span>
      {pageIndex < activity.pages.length - 1 ? <button className="kids-button" aria-label="다음 책장" disabled={busy || !canRead || imageFailed} onClick={() => move(pageIndex + 1)}><ArrowRight size={38} /></button> : <button className="kids-button" aria-label="책장으로 돌아가기" disabled={busy} onClick={close}><BookOpen size={38} /></button>}
    </div>
    <div className="play-read-aloud-controls" aria-label="내 목소리로 책 읽기">
      {voice.status === 'requesting' || voice.status === 'finalizing' ? <button className="kids-button" aria-label="책 읽기 녹음 취소" onClick={cancel}><X size={38} /></button> : voice.status === 'recording' ? <button className="kids-button" aria-label="책 읽기 녹음 멈추기" onClick={voice.stopRecording}><Square size={38} /></button> : <button className="kids-button" aria-label="이 책장 내 목소리 녹음" disabled={!canRead || imageFailed} onClick={() => void record()}><Mic size={40} /></button>}
      {voice.recording && <><audio ref={replay} src={voice.recording} preload="none" aria-label="이 책장에만 남는 내 목소리" /><button className="kids-button" aria-label={replayError ? '책 읽기 내 목소리 다시 재생' : '책 읽기 내 목소리 듣기'} disabled={busy || !canRead} onClick={() => void hear()}>{replayError ? <RotateCcw size={38} /> : <Play size={38} />}</button></>}
      <button className="kids-button" aria-label="마이크 없이 책 소리 내어 읽기" aria-pressed={withoutMic} disabled={!canRead} onClick={() => { cancel(); setWithoutMic(true) }}><BookOpen size={38} /><Mic size={24} aria-hidden="true" /></button>
    </div>
    {voice.status === 'unavailable' && <p role="status">마이크를 쓰지 않아도 그림을 보며 읽고 다음 장으로 갈 수 있어요.</p>}
    {withoutMic && <p role="status">그림을 보며 내 목소리로 읽어요. 준비되면 다음 장으로 가요.</p>}
    <p className="kids-sr">녹음은 최대 15초이며 이 기기에서만 다시 들어요. 책장을 바꾸거나 나가면 지워요. 발음 채점·업로드·완료 별은 없어요.</p>
    {audioRecovery}
  </dialog>
}
