// apps/web/src/components/kids/KidsUnitQuiz.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { usePlayNav } from '@/lib/play-port/nav'
import { ArrowRight, Ear, Home, Mic, Play, RotateCcw } from 'lucide-react'
import Link from 'next/link'
import { PLAY_APP_PATH } from '@/lib/brand'
import { QUIZ_SPEAK_PRACTICE, joinQuizPieces, quizSkill, type KidsUnitQuizQuestion } from './contracts'
import { SpeakCheck } from './activities/SpeakCheck'
import { KidsFigure } from './KidsFigure'
import { Moru } from './Moru'
import { useKidsAudio } from './useKidsAudio'
import { AudioRecovery } from './AudioRecovery'
import { track } from '@/lib/analytics/client'
import { shuffleChoices } from '@/lib/play-content/choice-order'
import './kids-motto.css'
import './papercut/paper-phonics-stage.css'
import { usePlayArt } from '@/lib/play-device/art-mode'
import { useGameArt } from './papercut/game-art/switch'
import { useReviewedLetterMaterial } from './papercut/game-art/use-reviewed-letter-material'

export interface KidsQuizView { id: string; unitId: string; revision: string; questions: KidsUnitQuizQuestion[] }

/**
 * 네 기능 문항의 말하기·쓰기 응답(PLAY_MOTTO_DESIGN §5.1). 정답은 화면에 없다 — 서버가 첫 응답으로 채점한다.
 * 말하기: 기기 인식기가 첫 시도에 알아들으면 그 낱말, 아니면 연습(틀림이 아님). 모범 소리는 말한 뒤에만.
 * 쓰기: 조각을 모두 놓으면 응답이 정해진다. 다 놓기 전에는 처음부터 다시 놓을 수 있다.
 */
function QuizProduce({ question, locked, onResponse, play }: { question: KidsUnitQuizQuestion; locked: boolean; onResponse: (value: string) => void; play: (src: string) => unknown }) {
  const [placed, setPlaced] = useState<number[]>([])
  const tries = useRef(0)
  if (quizSkill(question) === 'speak' && question.target) {
    const target = question.target
    const heard = (ok: boolean) => { tries.current += 1; if (!locked) onResponse(ok && tries.current === 1 ? target.word : QUIZ_SPEAK_PRACTICE) }
    return <div className="kids-quiz-produce" data-skill="speak">
      <span className="kids-picture" role="img" aria-label={`${target.ko} 그림`}><span className="kids-card-art" aria-hidden="true"><KidsFigure word={target} quiz size={170} /></span></span>
      <div className="kids-tools">
        {!locked && <SpeakCheck word={target.word} replay={() => undefined} onHeard={heard} />}
        {!locked && <button type="button" className="kids-button" aria-label="소리 내어 말했어요" onClick={() => onResponse(QUIZ_SPEAK_PRACTICE)}><Mic size={40} aria-hidden="true" /></button>}
        {locked && <button type="button" className="kids-button" aria-label="모루 소리 듣기" onClick={() => void play(target.audio)}><Ear size={40} aria-hidden="true" /></button>}
      </div>
    </div>
  }
  const pieces = question.pieces ?? []
  function place(at: number) {
    if (locked || placed.includes(at)) return
    const next = [...placed, at]
    setPlaced(next)
    if (next.length === pieces.length) onResponse(joinQuizPieces(next.map(index => pieces[index]), question.join))
  }
  return <div className="kids-quiz-produce" data-skill="write">
    {question.picture && <img className="kids-quiz-picture" src={question.picture.image} alt={question.picture.imageAlt} width={320} height={240} />}
    <p className="kids-quiz-slots" aria-live="polite" lang="en">{pieces.map((_, slot) => <span key={slot} className="kids-quiz-slot" data-filled={slot < placed.length || undefined}>{slot < placed.length ? pieces[placed[slot]] : ' '}</span>)}</p>
    <div className="kids-quiz-pieces">{pieces.map((piece, at) => <button key={at} type="button" className="kids-answer kids-quiz-piece" lang="en" disabled={locked || placed.includes(at)} aria-label={`${piece} 놓기`} onClick={() => place(at)}>{piece}</button>)}
      {!locked && placed.length > 0 && <button type="button" className="kids-button" aria-label="처음부터 다시 놓기" onClick={() => setPlaced([])}><RotateCcw size={36} aria-hidden="true" /></button>}</div>
  </div>
}
const producesOutput = (question: KidsUnitQuizQuestion) => ['speak', 'write'].includes(quizSkill(question))
type Answers = { questionId: string; choiceWord: string }[]

/** A receipt may finish saving after navigation; only its original screen may react. */
function useQuizLifetime() {
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])
  return active
}

/** No target or correctness is sent to this independent five-response surface. */
/** refreshAfterSubmit=false: 부모가 완료 화면을 직접 그리는 곳(관리자 미리보기)은 서버 새로고침이 필요 없다. */
export function KidsUnitQuiz({ quiz, onSubmit, refreshAfterSubmit = true }: { quiz: KidsQuizView; onSubmit: (answers: Answers) => Promise<unknown>; refreshAfterSubmit?: boolean }) {
  const router = usePlayNav()
  const art = usePlayArt()
  const gameArt = useGameArt()
  const material = useReviewedLetterMaterial(art === 'papercut' && gameArt && quiz.unitId.startsWith('i3-'))
  const active = useQuizLifetime()
  const { play, failed, retry } = useKidsAudio()
  const [begun, setBegun] = useState(false)
  const [choiceOrders, setChoiceOrders] = useState<KidsUnitQuizQuestion['choices'][]>([])
  const started = useRef(false)
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const answers = useRef<Answers>([])
  const selectedRef = useRef<string | null>(null)
  const sending = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const question = quiz.questions[index]
  async function next() {
    if (!selectedRef.current || sending.current) return
    const nextAnswers = [...answers.current, { questionId: question.id, choiceWord: selectedRef.current }]
    if (index < quiz.questions.length - 1) {
      answers.current = nextAnswers; selectedRef.current = null; setSelected(null); setIndex(index + 1)
      void play(quiz.questions[index + 1].promptAudio)
      return
    }
    sending.current = true; setBusy(true); setError(false)
    try { await onSubmit(nextAnswers); if (active.current && refreshAfterSubmit) router.refresh() }
    catch { if (!active.current) return; setError(true); sending.current = false; setBusy(false) }
  }
  return <main className="kids-world kids-course kids-unit-quiz" data-phonics-material={material.ready || undefined} onPointerDownCapture={material.lockIfNotReady} onKeyDownCapture={material.lockIfNotReady} aria-label="유닛 소리 찾기">
    <header className="kids-course-header"><Link className="kids-button" href={PLAY_APP_PATH} aria-label="섬으로 돌아가기"><Home size={34} /></Link><div className="kids-progress" aria-label={`5개 소리 중 ${index + 1}번째`}>{quiz.questions.map((item, at) => <span key={item.id} data-active={at === index} data-done={at < index} />)}</div><span /></header>
    <section className="kids-activity-stage"><div className="kids-choice-scene kids-activity-board">
      {!begun ? <button className="kids-button kids-start" aria-label="소리 찾기 시작" onClick={() => { if (started.current) return; started.current = true; setChoiceOrders(quiz.questions.map(item => shuffleChoices(item.choices, Math.random))); setBegun(true); void play(question.promptAudio); track({ name:'kids_action', props:{action:'start',activity:'listen'} }) }}><Play size={65} fill="currentColor" /></button> : <>
        <button className="kids-prompt" aria-label="퀴즈 소리 다시 듣기" onClick={() => void play(question.promptAudio)}><Ear size={76} /></button>
        {quizSkill(question) === 'read' && question.text && <p className="kids-quiz-text" lang="en">{question.text}</p>}
        {producesOutput(question) ? <QuizProduce key={question.id} question={question} locked={selected !== null || busy} play={play} onResponse={value => { if (selectedRef.current !== null) return; selectedRef.current = value; setSelected(value); track({ name:'kids_action', props:{action:'listen',activity:'listen'} }) }} /> : <div className="kids-choices">{(choiceOrders[index] ?? question.choices).map(word => <button key={word.word} type="button" className="kids-answer" data-selected={selected === word.word} aria-label={word.ko} aria-pressed={selected === word.word} disabled={selected !== null || busy} onClick={() => { if (selectedRef.current !== null) return; selectedRef.current = word.word; setSelected(word.word); track({ name:'kids_action', props:{action:'listen',activity:'listen'} }) }}><KidsFigure word={word} quiz size={145} /></button>)}</div>}
        <div className="kids-response-dock">{selected && <button className="kids-button kids-next" aria-label={error ? '같은 응답 다시 저장' : '다음 소리'} disabled={busy} onClick={() => void next()}><ArrowRight size={44} /></button>}</div>
      </>}
    </div></section>
    <aside className="kids-guide"><Moru mood="welcome" /><button className="kids-button" aria-label="핍의 퀴즈 안내 듣기" onClick={() => void play('/kids/media/curriculum/quiz-start.wav')}><Ear size={40} /></button></aside>
    {failed && !error && <AudioRecovery onRetry={retry} />}
    {error && <p className="kids-audio-error" role="alert"><RotateCcw size={32} aria-hidden /><span className="kids-sr">저장하지 못했어요. 화살표로 같은 응답을 다시 보내 주세요.</span></p>}
  </main>
}

/** Listening/comparison support is explicitly exposure, never an independent score. */
export function KidsQuizSupport({ quiz, supportIndex = 0, onContinue }: { quiz: KidsQuizView; supportIndex?: number; lastQuiz?: unknown; onContinue: (questionId: string, choiceWord: string) => Promise<{ correct: boolean; state: unknown }> }) {
  const router = usePlayNav()
  const active = useQuizLifetime()
  const { play, failed, retry } = useKidsAudio()
  const [index, setIndex] = useState(supportIndex)
  const [heard, setHeard] = useState<string[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const sending = useRef(false)
  const question = quiz.questions[index]
  const [round, setRound] = useState(0)
  async function next() {
    if (sending.current || !selected) return
    sending.current = true; setBusy(true)
    try {
      const result = await onContinue(question.id, selected)
      if (!active.current) return
      if (!result.correct) { void play(question.promptAudio); setSelected(null); setRound(value => value + 1) }
      else if (index < quiz.questions.length - 1) { setIndex(index + 1); setHeard([]); setSelected(null) }
      else { router.refresh(); return }
      sending.current = false; setBusy(false); setError(false)
    }
    catch { if (!active.current) return; sending.current = false; setBusy(false); setError(true) }
  }
  return <main className="kids-world kids-course kids-quiz-support" aria-label="소리 함께 다시 만나기"><header className="kids-course-header"><Link className="kids-button" href={PLAY_APP_PATH} aria-label="섬으로 돌아가기"><Home size={34} /></Link><div className="kids-progress" aria-label={`5개 다시 만나기 중 ${index + 1}번째`}>{quiz.questions.map((item, at) => <span key={item.id} data-active={at === index} data-done={at < index} />)}</div><span /></header>
    <section className="kids-activity-stage"><div className="kids-choice-scene kids-activity-board"><button className="kids-prompt" disabled={busy} aria-label="함께 소리 듣기" onClick={() => { void play(question.promptAudio); setHeard(previous => [...new Set([...previous, 'prompt'])]) }}><Ear size={76} /></button>{quizSkill(question) === 'read' && question.text && <p className="kids-quiz-text" lang="en">{question.text}</p>}{producesOutput(question) ? <QuizProduce key={`${question.id}-${round}`} question={question} locked={busy || selected !== null} play={play} onResponse={value => { if (sending.current) return; setSelected(quizSkill(question) === 'speak' && question.target ? question.target.word : value); if (question.target) void play(question.target.audio) }} /> : <div className="kids-choices">{question.choices.map(word => <button key={word.word} className="kids-answer" disabled={busy} aria-label={`${word.ko} 비교 듣기`} aria-pressed={selected === word.word} data-selected={selected === word.word} onClick={() => { if (sending.current) return; setSelected(word.word); setHeard(previous => [...new Set([...previous, word.word])]); void play(word.audio) }}><KidsFigure word={word} size={145} /></button>)}</div>}
      <div className="kids-response-dock">{selected && heard.includes('prompt') && (producesOutput(question) || question.choices.every(word => heard.includes(word.word))) && <button className="kids-button kids-next" aria-label="다시 만나기 다음" disabled={busy} onClick={() => void next()}><ArrowRight size={44} /></button>}</div><p className="kids-sr">그림들을 누르고 소리를 비교해요. 들은 소리의 그림을 다시 고르고 화살표를 눌러요. 다시 만나기는 도움을 받은 연습이에요.</p></div></section><aside className="kids-guide"><Moru mood="welcome" /><button className="kids-button" disabled={busy} aria-label="핍의 다시 만나기 안내 듣기" onClick={() => void play('/kids/media/curriculum/quiz-support.wav')}><Ear size={40} /></button></aside>{failed && !error && <AudioRecovery onRetry={retry} />}{error && <p role="alert"><RotateCcw size={32} aria-hidden /><span className="kids-sr">저장하지 못했어요. 화살표로 다시 시도해 주세요.</span></p>}</main>
}
