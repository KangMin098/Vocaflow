// apps/web/src/components/kids/activities/RepeatActivity.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { Check, Hourglass, Mic, Play, Square, Volume2, X } from 'lucide-react'
import { KidsFigure as Figure } from '../KidsFigure'
import { useVoiceRecorder } from '../useVoiceRecorder'
import { usePlayLocalRecordings } from '../PlayLocalRecordings'
import { Next } from './Next'
import { SpeakCheck } from './SpeakCheck'
import type { KidsActivityProps as Props, OfKind } from './types'

export function RepeatActivity({ activity, play, stopAudio, onCaptureChange, onComplete }: Props & { activity: OfKind<'repeat'> }) {
  const { status, recording, start, stopRecording, cancel } = useVoiceRecorder()
  const local = usePlayLocalRecordings()
  const saveRecording = local?.saveRecording
  const saved = useRef(new Set<string>())
  useEffect(() => { if (status !== 'ready' || !recording || !local?.enabled || !saveRecording || saved.current.has(recording)) return; saved.current.add(recording); void saveRecording(recording).then(ok => { if (!ok) saved.current.delete(recording) }) }, [status, recording, local?.enabled, saveRecording])
  const [completing, setCompleting] = useState(false)
  const finishing = useRef(false)
  const waiting = status === 'requesting' || status === 'finalizing'
  const capturing = waiting || status === 'recording'
  useEffect(() => { onCaptureChange?.(capturing); return () => onCaptureChange?.(false) }, [capturing, onCaptureChange])
  function record() { if (finishing.current) return; stopAudio?.(); if (status === 'recording') stopRecording(); else void start() }
  async function complete() {
    if (finishing.current) return
    finishing.current = true; setCompleting(true); stopAudio?.(); cancel()
    try { await onComplete({ activityId: activity.id, kind: 'repeat', firstCorrect: null, assisted: false }) }
    finally { finishing.current = false; setCompleting(false) }
  }
  return <div className="kids-repeat-scene kids-activity-board" data-recording={status === 'recording'} data-voice-state={status}>
    <button className="kids-picture" disabled={capturing || completing} aria-label={`${activity.target.ko} 듣고 따라 말하기`} onClick={() => play(activity.target.audio)}><span className="kids-card-art" aria-hidden="true"><Figure word={activity.target} size={180} /></span><Volume2 size={36} aria-hidden="true" /></button>
    <div className="kids-tools">
      <button className={`kids-button kids-record ${status === 'recording' ? 'kids-recording' : ''}`} disabled={waiting || completing} aria-busy={waiting} onClick={record} aria-label={status === 'recording' ? '녹음 끝내기' : '내 목소리 녹음'}>{waiting ? <Hourglass size={40} /> : status === 'recording' ? <Square size={40} /> : <Mic size={40} />}</button>
      {waiting && <button className="kids-button" aria-label="녹음 취소" onClick={() => { stopAudio?.(); cancel() }}><X size={40} /></button>}
      {recording && !capturing && <button className="kids-button" disabled={completing} aria-label="내 목소리 듣기" onClick={() => play(recording)}><Play size={40} /></button>}
      {!capturing && <SpeakCheck word={activity.target.word} replay={() => play(activity.target.audio)} disabled={completing} />}
      {!capturing && <Next label="녹음 없이 소리 내어 말했어요" icon={<Check size={40} />} onClick={complete} />}
    </div>
    <p className="kids-sr" role="status">{waiting ? status === 'requesting' ? '마이크 허용을 기다려요. 엑스 단추로 취소해도 말할 수 있어요.' : '목소리를 준비하고 있어요.' : status === 'unavailable' ? '마이크 없이도 소리 내어 말해요.' : status === 'recording' ? '듣고 있어요…' : local?.enabled ? '목소리는 보호자가 선택한 이 기기에만 보관해요.' : '목소리는 이 화면에서만 들어요.'}</p>
  </div>
}

