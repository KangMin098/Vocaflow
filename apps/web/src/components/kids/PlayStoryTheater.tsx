// apps/web/src/components/kids/PlayStoryTheater.tsx
'use client'
/* eslint-disable @next/next/no-img-element -- One authored 2x2 atlas is cropped into narrative scenes. */
import { useEffect, useRef, useState } from 'react'
import { flatArt } from '@/lib/play-content/flat-art'
import { ArrowLeft, ArrowRight, BookOpen, Captions, Ear, Home, Mic, Play, RotateCcw, Square, X } from 'lucide-react'
import { PLAY_PICNIC_STORY, type PlayStory } from '@/lib/play-content/stories'
import { useVoiceRecorder } from './useVoiceRecorder'
import { PlayBurst } from './PlayBurst'
import { useStayAwake } from '@/lib/play-device/stay-awake'
import './play-story-theater.css'

type StoryMode = 'listen' | 'captions' | 'repeat'
export interface PlayStoryTheaterProps { story?: PlayStory; play: (src: string) => void; stop: () => void; onExit: () => void; onFallback?: () => void; onCaptureChange?: (capturing: boolean) => void; captionWordPlayback?: boolean; onModeChange?: (mode: StoryMode) => void; onRepeatInteraction?: (kind: 'local_replay' | 'without_microphone') => void; onImageReady?: (ready: boolean) => void }
/** Picture narrative and local voice exploration only. No attempt, grade, reward or upload. */
export function PlayStoryTheater({ story = PLAY_PICNIC_STORY, play, stop, onExit, onFallback, onCaptureChange, captionWordPlayback = true, onModeChange, onRepeatInteraction, onImageReady }: PlayStoryTheaterProps) {
  const [sceneIndex, setSceneIndex] = useState(0)
  const [mode, setMode] = useState<StoryMode>('listen')
  const [started, setStarted] = useState(false)
  useStayAwake(started)
  const [imageFailed, setImageFailed] = useState(false)
  const [imageAttempt, setImageAttempt] = useState(0)
  const [wordIndex, setWordIndex] = useState<number | null>(null)
  const [localReplayError, setLocalReplayError] = useState(false)
  const voice = useVoiceRecorder()
  const replay = useRef<HTMLAudioElement | null>(null)
  const alive = useRef(true), captureLock = useRef(false)
  const callbacks = useRef({ stop, onCaptureChange, cancel: voice.cancel, pauseReplay: () => replay.current?.pause() })
  callbacks.current = { stop, onCaptureChange, cancel: voice.cancel, pauseReplay: () => replay.current?.pause() }
  const busy = voice.status === 'requesting' || voice.status === 'recording' || voice.status === 'finalizing'
  const scene = story.scenes[sceneIndex]
  useEffect(() => { captureLock.current = busy; onCaptureChange?.(busy) }, [busy, voice.status, onCaptureChange])
  useEffect(() => {
    alive.current = true
    const hide = () => { callbacks.current.pauseReplay(); callbacks.current.stop() }
    const visibility = () => { if (document.visibilityState === 'hidden') hide() }
    window.addEventListener('pagehide', hide); document.addEventListener('visibilitychange', visibility)
    return () => { alive.current = false; window.removeEventListener('pagehide', hide); document.removeEventListener('visibilitychange', visibility); callbacks.current.pauseReplay(); callbacks.current.cancel(); callbacks.current.stop(); callbacks.current.onCaptureChange?.(false) }
  }, [])
  function silence() { replay.current?.pause(); stop(); setLocalReplayError(false) }
  function move(next: number) {
    if (captureLock.current || next < 0 || next >= story.scenes.length) return
    silence(); voice.cancel(); setSceneIndex(next); setWordIndex(null); setStarted(true)
    play(story.scenes[next].audio)
  }
  function chooseMode(next: StoryMode) {
    if (captureLock.current) return
    silence(); voice.cancel(); setMode(next); setWordIndex(null); onModeChange?.(next)
  }
  function exit(fallback = false) { if (captureLock.current) return; silence(); voice.cancel(); onCaptureChange?.(false); if (fallback) onFallback?.(); else onExit() }
  async function record() {
    if (captureLock.current || document.visibilityState === 'hidden') return
    captureLock.current = true; onCaptureChange?.(true); silence()
    await voice.start()
  }
  function cancelCapture() { voice.cancel(); captureLock.current = false; onCaptureChange?.(false) }
  async function hearMyVoice() {
    if (captureLock.current || !replay.current) return
    stop(); setLocalReplayError(false)
    try { await replay.current.play() } catch { if (alive.current) setLocalReplayError(true) }
  }
  return <section className="play-story-theater" aria-label={`${story.title} 그림 이야기`} data-mode={mode} data-story={story.id}>
    <div className="play-story-modes" aria-label="이야기를 만나는 방법">
      <button className="kids-button" aria-label="그림과 소리로 듣기" aria-pressed={mode === 'listen'} disabled={busy} onClick={() => chooseMode('listen')}><Ear size={32} /></button>
      <button className="kids-button" aria-label="낱말 자막과 함께 듣기" aria-pressed={mode === 'captions'} disabled={busy} onClick={() => chooseMode('captions')}><Captions size={32} /></button>
      <button className="kids-button" aria-label="장면을 따라 말하기" aria-pressed={mode === 'repeat'} disabled={busy} onClick={() => chooseMode('repeat')}><Mic size={32} /></button>
    </div>
    <div className="play-story-frame" data-motion={scene.motion} data-started={started} data-last={sceneIndex === story.scenes.length - 1}>
      {started && <span key={`turn-${sceneIndex}`} className="play-story-turn" aria-hidden="true" />}
      {started && <span className="play-story-badge" aria-hidden="true">{sceneIndex + 1}/{story.scenes.length}</span>}
      {started && sceneIndex === story.scenes.length - 1 && !imageFailed && <span className="play-story-end" aria-hidden="true"><PlayBurst big />The End</span>}
      {!imageFailed ? <><img key={imageAttempt} className="play-story-atlas" src={flatArt(story.image)} alt={scene.description} draggable={false} style={{ left: `${-scene.x * 100}%`, top: `${-scene.y * 100}%` }} onLoad={() => onImageReady?.(true)} onError={() => { silence(); cancelCapture(); setImageFailed(true); onImageReady?.(false) }} /><SceneLines motion={scene.motion} />{!started && <button className="kids-button play-story-start" aria-label={`${story.title} 이야기 시작`} onClick={() => { setStarted(true); silence(); play(scene.audio) }}><Play size={65} fill="currentColor" /></button>}</> : <div className="play-story-unavailable" role="status"><BookOpen size={80} /><span className="kids-sr">이야기 그림을 불러오지 못했어요.</span><button className="kids-button" aria-label="이야기 그림 다시 불러오기" onClick={() => { setImageAttempt(i => i + 1); setImageFailed(false); onImageReady?.(false) }}><RotateCcw size={38} /></button>{onFallback && <button className="kids-button" aria-label="준비된 다른 그림책 보기" onClick={() => exit(true)}><BookOpen size={38} /></button>}</div>}
    </div>
    {mode === 'captions' && <div className="play-story-captions" aria-label={scene.caption}>{captionWordPlayback ? scene.words.map((word, index) => <button key={word.word} aria-label={`${word.word} 소리 듣기`} data-active={index === wordIndex} disabled={busy} onClick={() => { silence(); setWordIndex(index); play(word.audio) }}>{word.word}</button>) : <p>{scene.caption}</p>}</div>}
    {mode === 'repeat' && <div className="play-story-recording">
      {voice.recording && <audio ref={replay} src={voice.recording} preload="none" aria-label="이 기기에만 있는 내 목소리" onEnded={() => { if (!captureLock.current) onRepeatInteraction?.('local_replay') }} />}
      {voice.status === 'requesting' || voice.status === 'finalizing' ? <button className="kids-button" aria-label={voice.status === 'requesting' ? '마이크 요청 취소' : '녹음 준비 취소'} onClick={cancelCapture}><X size={38} /></button> : voice.status === 'recording' ? <button className="kids-button play-story-mic" data-recording="true" aria-label="내 목소리 녹음 멈추기" onClick={voice.stopRecording}><Square size={38} fill="currentColor" /></button> : <button className="kids-button play-story-mic" aria-label="장면 속 낱말 내 목소리로 말하기" onClick={() => void record()}><Mic size={38} /></button>}
      {voice.recording && <button className="kids-button" aria-label="내 목소리 다시 듣기" disabled={busy} onClick={() => void hearMyVoice()}><Play size={38} /></button>}
      {voice.status === 'unavailable' && <><span className="kids-sr" role="status">마이크를 쓰지 않아도 그림을 보며 말하고 다음 장면으로 갈 수 있어요.</span>{onRepeatInteraction ? <button className="kids-button" aria-label="마이크 없이 따라 말하기 확인" onClick={() => onRepeatInteraction('without_microphone')}><Ear size={38} aria-hidden="true" /></button> : <Ear size={38} aria-hidden="true" />}</>}
      {localReplayError && <button className="kids-button" aria-label="내 목소리 재생 다시 시도" onClick={() => void hearMyVoice()}><RotateCcw size={38} /></button>}
      <span className="kids-sr">녹음은 기기 안에서만 재생하고 장면을 떠나면 지워요. 발음 점수와 숙달 기록은 만들지 않아요.</span>
    </div>}
    <div className="play-story-controls"><button className="kids-button" aria-label="이전 이야기 장면" disabled={sceneIndex === 0 || busy} onClick={() => move(sceneIndex - 1)}><ArrowLeft size={38} /></button><button className="kids-button" aria-label="이 장면 이야기 다시 듣기" disabled={busy || imageFailed} onClick={() => { silence(); setStarted(true); play(scene.audio) }}><Ear size={40} /></button><div className="play-story-dots" aria-label={`${story.scenes.length}개 장면 중 ${sceneIndex + 1}번째`}>{story.scenes.map((s, index) => <span key={s.id} data-active={index === sceneIndex} data-done={index < sceneIndex} />)}</div>{sceneIndex < story.scenes.length - 1 ? <button className="kids-button" aria-label="다음 이야기 장면" disabled={busy || imageFailed} onClick={() => move(sceneIndex + 1)}><ArrowRight size={38} /></button> : <button className="kids-button" aria-label="이야기를 마치고 홈으로" disabled={busy} onClick={() => exit()}><Home size={38} /></button>}</div>
  </section>
}
function SceneLines({ motion }: { motion: PlayStory['scenes'][number]['motion'] }) {
  if (motion === 'none') return null
  return <svg className="play-story-lines" viewBox="0 0 600 300" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
    {motion === 'rain' ? <><path className="play-story-cloud" d="M45 62q-7-24 16-31 17-29 39-8 26-3 27 23 19 17 0 27H55q-17 0-10-11Z" />{[59, 83, 109].map((x, i) => <path key={x} className="play-story-rain" style={{ animationDelay: `${i * 120}ms` }} d={`M${x} 90l-8 20`} />)}</> : motion === 'sun' ? <g className="play-story-sun"><path d="M500 19V9M468 30l-8-7M458 60h-12M533 30l8-7M544 60h12" /></g> : motion === 'door' ? <path className="play-story-welcome" d="M459 84q21-11 33 3m-31 10q16-8 26 1" /> : <path className="play-story-heart" d="M294 38c-17-21-36 3-18 17l18 15 18-15c18-14-1-38-18-17Z" />}
  </svg>
}
