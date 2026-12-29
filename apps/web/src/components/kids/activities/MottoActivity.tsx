// apps/web/src/components/kids/activities/MottoActivity.tsx
'use client'
import { PaperActivityStage } from '../papercut/PaperActivityStage'
import { PickStage } from '../papercut/motion/pick/PickStage'
// 「스스로」 여섯 틀(PLAY_MOTTO_DESIGN §1.1 · §5.3 · §5.4 · §7.3).
// 모범을 먼저 주지 않는다. 다시 듣기·읽어 주기를 쓰면 independent=false 로 보낸다(연습량으로만 센다).
// 화면의 맞다/다시는 연습 피드백일 뿐이고, 기록 판정은 서버가 첫 응답으로 한다. 자유 입력·발음 점수는 없다.
import { useEffect, useRef, useState } from 'react'
import { BookOpen, Check, ChevronRight, Ear, Mic, RotateCcw, Square, Volume2, X } from 'lucide-react'
import { MOTTO_KINDS, type KidsActivity, type KidsPicture, type KidsWord, type MottoActivity } from '../contracts'
import { KidsFigure as Figure } from '../KidsFigure'
import { usePlayLocalRecordings, usePlayClipCourse } from '../PlayLocalRecordings'
import { useVoiceRecorder } from '../useVoiceRecorder'
import { LetterTilesActivity } from './LetterFrames'
import { Next } from './Next'
import { SpeakCheck } from './SpeakCheck'
import type { KidsActivityProps as Props, OfKind } from './types'
import '../kids-motto.css'

const MOTTO = new Set<string>(MOTTO_KINDS)
export function isMottoActivity(activity: KidsActivity): activity is MottoActivity { return MOTTO.has(activity.kind) }

export function MottoActivityView(props: Props & { activity: MottoActivity }) {
  const { activity } = props
  switch (activity.kind) {
    case 'listen-story': return <ListenStory {...props} activity={activity} />
    case 'read-alone': return <ReadAlone {...props} activity={activity} />
    case 'say-picture': return <SayPicture {...props} activity={activity} />
    case 'say-frame': return activity.retell ? <SayRetell {...props} activity={activity} /> : <SayFrame {...props} activity={activity} />
    case 'write-picture': return <WritePicture {...props} activity={activity} />
    case 'write-frame': return <WriteFrame {...props} activity={activity} />
  }
}

const Scene = ({ picture }: { picture: KidsPicture }) => <span className="kids-card-art kids-scene-art" aria-hidden="true"><img src={picture.image} alt="" draggable={false} /></span>

/** 질문 그림 고르기: 첫 선택이 첫 응답. 1번 틀리면 접고, 2번 틀리면 정답을 비춘다(도움 기록 — 첫 응답 뒤라 스스로 여부는 바꾸지 않는다). */
export function PicturePick({ choices, answer, promptAudio, play, onFeedback, onDone }: { choices: KidsPicture[]; answer: string; promptAudio: string; play: Props['play']; onFeedback?: Props['onFeedback']; onDone: (first: { correct: boolean; response: string[]; assisted: boolean }) => void | Promise<void> }) {
  const [out, setOut] = useState<string[]>([]), [solved, setSolved] = useState(false)
  const first = useRef<{ correct: boolean; response: string[] } | null>(null)
  function choose(image: string) {
    if (solved || out.includes(image)) return
    const correct = image === answer
    if (!first.current) first.current = { correct, response: [image] }
    if (correct) { setSolved(true); onFeedback?.('correct'); return }
    const next = [...out, image]; setOut(next); onFeedback?.(next.length >= 2 ? 'help' : 'retry')
  }
  const hint = !solved && out.length >= 2
  return <>
    <button type="button" className="kids-prompt" aria-label="질문 듣기" onClick={() => play(promptAudio)}><Ear size={40} aria-hidden="true" /><Volume2 size={30} aria-hidden="true" /></button>
    <div className="kids-choices">{choices.map((choice, index) => { const state = solved ? (choice.image === answer ? 'solved' : 'idle') : hint && choice.image === answer ? 'hint' : out.includes(choice.image) ? 'out' : 'idle'
      return <button key={choice.image} type="button" className={`kids-answer ${state === 'hint' ? 'kids-hint' : ''}`} data-choice-state={state} aria-label={`${index + 1}번 그림: ${choice.imageAlt}`} disabled={solved || out.includes(choice.image)} onClick={() => choose(choice.image)}><Scene picture={choice} />{solved && choice.image === answer && <Check className="kids-correct" size={38} aria-hidden="true" />}</button> })}</div>
    <p className="kids-sr" role="status">{solved ? 'You found it! Tap the arrow.' : hint ? 'Tap the shiny picture.' : out.length ? 'Try another picture.' : 'Listen and pick a picture.'}</p>
    <div className="kids-response-dock">{solved && first.current && <Next onClick={() => onDone({ ...first.current!, assisted: out.length >= 2 })} />}</div>
  </>
}

/** 처음 듣는 이야기: 한 번 듣고 질문에 답한다. 다시 들으면 스스로가 아니다. */
function ListenStory({ activity, play, onComplete, onFeedback }: Props & { activity: OfKind<'listen-story'> }) {
  const [plays, setPlays] = useState(0), [asking, setAsking] = useState(false)
  const replayed = plays > 1
  function listen() { setPlays(count => count + 1); play(activity.audio) }
  return <div className="kids-choice-scene kids-activity-board kids-motto kids-listen-story" data-state={asking ? 'asking' : 'listening'} data-independent={!replayed}>
    {!asking && <>
      {activity.withPictures && <div className="kids-choices kids-story-scenes" aria-label="이야기 그림">{activity.scenes.map(scene => <span key={scene.image} className="kids-answer" role="img" aria-label={scene.imageAlt}><Scene picture={scene} /></span>)}</div>}
      <button type="button" className="kids-prompt" aria-label={plays ? '이야기 다시 듣기(도움)' : '이야기 듣기'} onClick={listen}>{plays ? <RotateCcw size={40} aria-hidden="true" /> : <Ear size={44} aria-hidden="true" />}<Volume2 size={30} aria-hidden="true" /></button>
      <div className="kids-response-dock">{plays > 0 && <button type="button" className="kids-button kids-next" aria-label="질문으로 가기" onClick={() => setAsking(true)}><ChevronRight size={44} aria-hidden="true" /></button>}</div>
    </>}
    {asking && <PicturePick choices={activity.choices} answer={activity.answer} promptAudio={activity.promptAudio} play={play} onFeedback={onFeedback} onDone={first => onComplete({ activityId: activity.id, kind: 'listen-story', firstCorrect: first.correct, assisted: first.assisted || replayed, firstResponse: first.response, independent: !replayed })} />}
    {!asking && <p className="kids-sr" role="status">{plays ? replayed ? 'You listened again.' : 'Tap the arrow for the question.' : activity.instruction}</p>}
  </div>
}

/** 혼자 읽기: 글과 그림만. 「읽어 주기」를 켜면 그 쪽 소리를 들려주고, 그 시도는 스스로가 아니다. */
function ReadAlone({ activity, play, stopAudio, onComplete, onFeedback }: Props & { activity: OfKind<'read-alone'> }) {
  const [page, setPage] = useState(0), [aloud, setAloud] = useState(false), [used, setUsed] = useState(false)
  const asking = page >= activity.pages.length
  const current = activity.pages[Math.min(page, activity.pages.length - 1)]
  function toggle() { const next = !aloud; setAloud(next); if (next) { setUsed(true); play(current.audio) } else stopAudio?.() }
  function turn() { const next = page + 1; setPage(next); if (aloud && next < activity.pages.length) play(activity.pages[next].audio) }
  return <div className="kids-choice-scene kids-activity-board kids-motto kids-read-alone" data-state={asking ? 'asking' : 'reading'} data-independent={!used}>
    {!asking && <>
      <figure className="kids-read-page">
        <img src={current.image} alt={current.imageAlt} draggable={false} />
        <figcaption lang="en" className="kids-read-text">{current.text}</figcaption>
      </figure>
      <div className="kids-tools">
        <button type="button" className="kids-button kids-read-aloud" aria-pressed={aloud} onClick={toggle}><Volume2 size={32} aria-hidden="true" /><span className="break-keep" lang="en" aria-hidden="true">Read to me</span><span className="kids-sr">읽어 주기</span></button>
        <button type="button" className="kids-button kids-next" aria-label={page + 1 < activity.pages.length ? `다음 쪽 (${page + 1}/${activity.pages.length})` : '질문으로 가기'} onClick={turn}><ChevronRight size={44} aria-hidden="true" /></button>
      </div>
      <p className="kids-sr" role="status">{used ? 'You heard it read.' : activity.instruction}</p>
    </>}
    {asking && <PicturePick choices={activity.choices} answer={activity.answer} promptAudio={activity.promptAudio} play={play} onFeedback={onFeedback} onDone={first => onComplete({ activityId: activity.id, kind: 'read-alone', firstCorrect: first.correct, assisted: first.assisted || used, firstResponse: first.response, independent: !used })} />}
  </div>
}

/** 말하기 공통: 인식기가 처음에 알아들었으면 스스로, 못 알아들으면 모범 소리가 나오므로 그 뒤 성공은 도움 받은 것. 인식기가 없으면 「말해 봄」(firstCorrect=null). */
function useSpoken() {
  const tries = useRef(0), modelPlayed = useRef(false), [heard, setHeard] = useState<'none' | 'first' | 'later'>('none'), [spoke, setSpoke] = useState(false)
  function onHeard(ok: boolean) { tries.current += 1; setSpoke(true); if (ok) setHeard(previous => previous !== 'none' ? previous : tries.current === 1 && !modelPlayed.current ? 'first' : 'later') }
  return { heard, spoke, onHeard, markSpoke: () => setSpoke(true), markModelPlayed: () => { modelPlayed.current = true } }
}

/** 그림 보고 말하기: 그림만 보여 주고 모범 소리는 말한 뒤에만. */
function SayPicture({ activity, play, onComplete, onCaptureChange }: Props & { activity: OfKind<'say-picture'> }) {
  const spoken = useSpoken()
  const [capturing, setCapturing] = useState(false)
  const captureCallback = useRef(onCaptureChange); captureCallback.current = onCaptureChange
  useEffect(() => { captureCallback.current?.(capturing) }, [capturing])
  useEffect(() => () => captureCallback.current?.(false), [])
  const done = () => onComplete({ activityId: activity.id, kind: 'say-picture', firstCorrect: spoken.heard !== 'none' ? true : null, assisted: spoken.heard === 'later', independent: spoken.heard === 'first' })
  return <div className="kids-repeat-scene kids-activity-board kids-motto kids-say-picture" data-heard={spoken.heard}>
    <PaperActivityStage scene="speak" />
    <span className="kids-picture" role="img" aria-label={`${activity.target.ko} 그림`}><span className="kids-card-art" aria-hidden="true"><Figure word={activity.target} size={180} /></span></span>
    <div className="kids-tools">
      <SpeakCheck word={activity.target.word} disabled={capturing} replay={() => play(activity.target.audio)} onHeard={spoken.onHeard} />
      {!spoken.spoke && <button type="button" className="kids-button" aria-label="소리 내어 말했어요" disabled={capturing} onClick={spoken.markSpoke}><Mic size={40} aria-hidden="true" /></button>}
      {spoken.spoke && <button type="button" className="kids-button" aria-label="모루 소리 듣기" disabled={capturing} onClick={() => { spoken.markModelPlayed(); play(activity.target.audio) }}><Volume2 size={40} aria-hidden="true" /></button>}
      {spoken.spoke && !capturing && <Next onClick={done} />}
      <KeepVoice activityId={activity.id} word={activity.target.word} onCaptureChange={setCapturing} />
    </div>
    <p className="kids-sr" role="status">{spoken.spoke ? 'Now listen to Moru.' : activity.instruction}</p>
  </div>
}

/** 문장 틀 말하기: 빈칸에 넣을 그림 낱말을 아이가 고르고 문장으로 말한다. 고른 것이면 모두 맞는 말이다. */
function SayFrame({ activity, play, onComplete }: Props & { activity: OfKind<'say-frame'> }) {
  const [chosen, setChosen] = useState<KidsWord | null>(null)
  const spoken = useSpoken()
  const [before, after] = activity.frame.split('___')
  const sentence = chosen ? `${before}${chosen.word}${after}` : null
  return <div className="kids-choice-scene kids-activity-board kids-motto kids-say-frame" data-heard={spoken.heard}>
    <PaperActivityStage scene="speak" />
    <p className="kids-build-line" lang="en" aria-label={sentence ?? activity.frame.replace('___', '빈칸')}>{before}<span data-blank={!chosen || undefined}>{chosen ? chosen.word : '___'}</span>{after}</p>
    <div className="kids-choices">{activity.choices.map(word => <button key={word.word} type="button" className="kids-answer" aria-pressed={chosen?.word === word.word} aria-label={`${word.ko} 그림 고르기`} disabled={spoken.spoke} onClick={() => setChosen(word)}><span className="kids-card-art" aria-hidden="true"><Figure word={word} size={110} /></span></button>)}</div>
    {chosen && sentence && <div className="kids-tools">
      <SpeakCheck key={chosen.word} word={sentence} replay={() => play(chosen.audio)} onHeard={spoken.onHeard} />
      {!spoken.spoke && <button type="button" className="kids-button" aria-label="소리 내어 말했어요" onClick={spoken.markSpoke}><Mic size={40} aria-hidden="true" /></button>}
      <KeepVoice key={chosen.word} activityId={activity.id} word={chosen.word} />
      {spoken.spoke && <Next onClick={() => onComplete({ activityId: activity.id, kind: 'say-frame', firstCorrect: spoken.heard !== 'none' ? true : null, assisted: spoken.heard === 'later', independent: spoken.heard === 'first' })} />}
    </div>}
    <p className="kids-sr" role="status">{chosen ? 'Say the sentence.' : activity.instruction}</p>
  </div>
}

/**
 * 보호자가 이 기기 목소리 보관을 켠 경우에만 보이는 「내 목소리 남기기」(PLAY_MOTTO_DESIGN §7.3).
 * 기존 반복 녹음과 같은 기기 녹음기를 쓰고, 클립에 활동·낱말만 붙여 이 기기에 둔다 — 서버로 보내지 않는다. 기록 판정과는 무관하다.
 */
function KeepVoice({ activityId, word, onCaptureChange }: { activityId: string; word: string; onCaptureChange?: (capturing: boolean) => void }) {
  const local = usePlayLocalRecordings()
  const course = usePlayClipCourse()
  const { status, recording, start, stopRecording, cancel } = useVoiceRecorder()
  const saved = useRef(new Set<string>()), [kept, setKept] = useState(false), [saving, setSaving] = useState(false)
  const saveRecording = local?.saveRecording, enabled = Boolean(local?.enabled && local.ready)
  useEffect(() => {
    if (status !== 'ready' || !recording || !enabled || !saveRecording || saved.current.has(recording)) return
    saved.current.add(recording)
    setSaving(true)
    void saveRecording(recording, { activityId, word, ...(course ?? {}) }).then(ok => { if (ok) setKept(true) }).catch(() => {}).finally(() => setSaving(false))
  }, [status, recording, enabled, saveRecording, activityId, word, course])
  const awaitingSave = status === 'ready' && !!recording && enabled && !!saveRecording && !saved.current.has(recording)
  const busy = status === 'requesting' || status === 'recording' || status === 'finalizing' || awaitingSave || saving
  useEffect(() => { onCaptureChange?.(busy); return () => onCaptureChange?.(false) }, [busy, onCaptureChange])
  if (!enabled) return null
  const capturing = status === 'recording'
  return <><button type="button" className={`kids-button kids-record ${capturing ? 'kids-recording' : ''}`} disabled={status === 'requesting' || status === 'finalizing' || awaitingSave || saving || kept} aria-busy={awaitingSave || saving} aria-pressed={kept} aria-label={kept ? '내 목소리를 이 기기에 남겼어요' : capturing ? '녹음 끝내기' : '내 목소리 이 기기에 남기기'} onClick={() => { if (capturing) stopRecording(); else void start() }}>{capturing ? <Square size={36} aria-hidden="true" /> : kept ? <Check size={36} aria-hidden="true" /> : <Mic size={36} aria-hidden="true" />}</button>{(status === 'requesting' || status === 'finalizing') && <button type="button" className="kids-button" aria-label="녹음 취소" onClick={cancel}><X size={36} aria-hidden="true" /></button>}{(awaitingSave || saving) && <span className="kids-sr" role="status">이 기기에 목소리를 저장하고 있어요.</span>}</>
}

/**
 * 다시 말하기: 그림 3장, 한 장에 한 문장. 그 장면의 핵심 낱말이 들렸는지만 본다.
 * 보완 10.3 선택 prop(없으면 지금 그대로): frameAudio = 「First…」(첫 장면) · 「Then…」(그 뒤 장면) 첫머리 소리 — 들었으면 그 장면은 스스로가 아니다.
 * 소리 파일이 없으면 단추를 숨긴다(합성하지 않는다). onSkip = 이 걸음을 건너뛰는 단추(늘 보인다).
 */
export function SayRetell({ activity, play, onComplete, frameAudio, onSkip }: Props & { activity: OfKind<'say-frame'>; frameAudio?: { first?: string | null; then?: string | null }; onSkip?: () => void }) {
  const scenes = activity.retell!
  const [index, setIndex] = useState(0)
  const results = useRef<('first' | 'later' | 'none')[]>([])
  const framed = useRef<boolean[]>([])
  const tries = useRef(0), [spoke, setSpoke] = useState(false)
  const scene = scenes[Math.min(index, scenes.length - 1)]
  const opener = frameAudio ? (index === 0 ? frameAudio.first : frameAudio.then) || null : null
  function onHeard(ok: boolean) { tries.current += 1; setSpoke(true); if (ok && results.current[index] === undefined) results.current[index] = tries.current === 1 && !framed.current[index] ? 'first' : 'later' }
  function hearOpener() { if (!opener) return; framed.current[index] = true; play(opener) }
  function advance() {
    if (results.current[index] === undefined) results.current[index] = 'none'
    if (index + 1 < scenes.length) { setIndex(index + 1); setSpoke(false); tries.current = 0; return }
    const all = results.current
    return onComplete({ activityId: activity.id, kind: 'say-frame', firstCorrect: all.every(item => item !== 'none') ? true : null, assisted: all.includes('later') || framed.current.some(Boolean), independent: all.every(item => item === 'first') })
  }
  return <div className="kids-repeat-scene kids-activity-board kids-motto kids-say-retell" data-scene={index}>
    <PaperActivityStage scene="speak" />
    <span className="kids-picture" role="img" aria-label={`${index + 1}번째 장면: ${scene.imageAlt}`}><Scene picture={scene} /></span>
    <div className="kids-tools">
      <SpeakCheck key={index} word={scene.keywords[0]} replay={() => {}} onHeard={onHeard} />
      <KeepVoice key={`keep-${index}`} activityId={activity.id} word={scene.keywords[0]} />
      {opener && <button type="button" className="kids-button kids-retell-opener" data-opener={index === 0 ? 'first' : 'then'} aria-label={index === 0 ? 'Hear First' : 'Hear Then'} onClick={hearOpener}><Ear size={36} aria-hidden="true" /><span lang="en" aria-hidden="true">{index === 0 ? 'First…' : 'Then…'}</span></button>}
      {!spoke && <button type="button" className="kids-button" aria-label="소리 내어 말했어요" onClick={() => setSpoke(true)}><Mic size={40} aria-hidden="true" /></button>}
      {spoke && <Next label={index + 1 < scenes.length ? '다음 장면' : '다음 활동'} onClick={advance} />}
      {onSkip && <button type="button" className="kids-button kids-retell-skip" aria-label="Skip" onClick={onSkip}><span lang="en" aria-hidden="true">Skip</span></button>}
    </div>
    <p className="kids-sr" role="status">{`Picture ${index + 1}. Say one sentence.`}</p>
  </div>
}

/** 그림 보고 쓰기: 그림과 소리만(글자 없음), 글자 타일로 낱말을 만든다. 타일 화면을 그대로 쓴다. */
function WritePicture({ activity, onComplete, ...props }: Props & { activity: OfKind<'write-picture'> }) {
  return <LetterTilesActivity {...props} activity={{ ...activity, kind: 'letter-tiles' }} onComplete={attempt => onComplete({ ...attempt, activityId: activity.id, kind: 'write-picture', independent: true })} />
}

/** 문장 틀 쓰기: 낱말 카드로 문장을 만든다. 허용 문장 중 하나면 정답(미리 검수한 목록만). */
function WriteFrame({ activity, onComplete, onFeedback }: Props & { activity: OfKind<'write-frame'> }) {
  const [placed, setPlaced] = useState<number[]>([])
  const [mistakes, setMistakes] = useState(0), [solved, setSolved] = useState(false)
  const first = useRef<boolean | null>(null), firstResponse = useRef<string[] | null>(null)
  function place(piece: number) {
    if (solved || placed.includes(piece)) return
    const next = [...placed, piece]
    if (next.length < activity.pieces.length) { setPlaced(next); return }
    const response = next.map(index => activity.pieces[index])
    const correct = activity.allowed.includes(response.join(' '))
    if (first.current === null) { first.current = correct; firstResponse.current = response }
    if (correct) { setPlaced(next); setSolved(true); onFeedback?.('correct'); return }
    setMistakes(mistakes + 1); setPlaced([]); onFeedback?.(mistakes + 1 >= 2 ? 'help' : 'retry')
  }
  // 두 번 틀린 뒤: 지금 놓은 것과 앞이 같은 허용 문장의 다음 낱말을 비춘다.
  const guide = activity.allowed.map(sentence => sentence.split(' ')).find(words => placed.every((index, position) => words[position] === activity.pieces[index]))
  const hint = !solved && mistakes >= 2 && guide ? activity.shown.find(index => !placed.includes(index) && activity.pieces[index] === guide[placed.length]) ?? -1 : -1
  return <div className="kids-choice-scene kids-activity-board kids-motto kids-write-frame kids-sentence-build" data-state={solved ? 'solved' : mistakes ? 'retry' : 'listening'}>
    <PickStage kind="write-frame" />
    {activity.picture && <span className="kids-picture" role="img" aria-label={activity.picture.imageAlt}><Scene picture={activity.picture} /></span>}
    <p className="kids-frame-hint" lang="en" aria-label={`문장 틀: ${activity.frame.replace(/___/g, '빈칸')}`}><BookOpen size={24} aria-hidden="true" /> {activity.frame}</p>
    <p className="kids-build-line" lang="en" aria-label="만든 문장">{placed.length ? placed.map(index => <span key={index}>{activity.pieces[index]}</span>) : <span aria-hidden="true" className="kids-build-empty">…</span>}</p>
    <div className="kids-choices kids-build-pieces">{activity.shown.map(index => <button key={index} type="button" lang="en" className={`kids-answer kids-build-piece ${hint === index ? 'kids-hint' : ''}`} data-choice-state={placed.includes(index) ? 'out' : hint === index ? 'hint' : 'idle'} aria-label={`조각 ${activity.pieces[index]}`} disabled={solved || placed.includes(index)} onClick={() => place(index)}>{activity.pieces[index]}</button>)}</div>
    {!solved && placed.length > 0 && <button type="button" className="kids-button" aria-label="처음부터 다시 놓기" onClick={() => setPlaced([])}><RotateCcw size={30} aria-hidden="true" /></button>}
    <p className="kids-sr" role="status">{solved ? 'You made it! Tap the arrow.' : hint >= 0 ? 'Tap the shiny piece.' : mistakes ? 'Try again.' : activity.instruction}</p>
    <div className="kids-response-dock">{solved && <Next onClick={() => onComplete({ activityId: activity.id, kind: 'write-frame', firstCorrect: first.current, assisted: mistakes >= 2, firstResponse: firstResponse.current!, independent: true })} />}</div>
  </div>
}
