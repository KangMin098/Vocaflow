// apps/web/src/components/kids/PlayGraduationRoute.tsx
'use client'
// 졸업 평가 화면(PLAY_MOTTO_DESIGN §3 · §10). 네 과제를 「스스로」 틀(MottoActivityView)로 차례대로 하고, 첫 응답만 서버로 보낸다.
// 결과는 네 모습 중 무엇을 해냈는지만 쉬운 말로(아직인 모습은 새싹 그림 + 화면 읽기 문장) — 등급·시험 이름·다른 아이와의 비교는 쓰지 않는다.
// 기준은 출발값이라는 것을 결과 화면에 함께 적는다.
import { useRef, useState } from 'react'
import { Check, Home, Play, Sprout } from 'lucide-react'
import { usePlayNav } from '@/lib/play-port/nav'
import { PLAY_APP_PATH } from '@/lib/brand'
import { GRADUATION_SKILL_LINE, type GraduationMaterialSet, type GraduationResponses, type GraduationResults } from '@/lib/play-content/graduation'
import { MOTTO_SKILLS, MOTTO } from '@/lib/play-content/motto'
import type { PlayGraduationSubmitResult, PlayGraduationView } from '@/app/kids/_data/graduation-actions'
import type { KidsAttempt, MottoActivity } from './contracts'
import { MottoActivityView, PicturePick } from './activities/MottoActivity'
import { useKidsAudio } from './useKidsAudio'
import { AudioRecovery } from './AudioRecovery'
import './kids-motto.css'

type Step =
  | { skill: 'listen' | 'read'; question: 0 | 1 | 2 }
  | { skill: 'speak' }
  | { skill: 'write'; sentence: 0 | 1 | 2 }
const STEPS: Step[] = [
  { skill: 'listen', question: 0 }, { skill: 'listen', question: 1 }, { skill: 'listen', question: 2 },
  { skill: 'read', question: 0 }, { skill: 'read', question: 1 }, { skill: 'read', question: 2 },
  { skill: 'speak' },
  { skill: 'write', sentence: 0 }, { skill: 'write', sentence: 1 }, { skill: 'write', sentence: 2 },
]

export const ALREADY_TODAY = '오늘은 이미 했어요. 내일 다시 만나요'
const GUIDE = '/kids/media/expansion'
function firstActivity(set: GraduationMaterialSet, step: Step): MottoActivity | null {
  if (step.skill === 'listen' && step.question === 0) {
    const q = set.listen.questions[0]
    return { id: `${set.id}:listen`, kind: 'listen-story', instruction: '이야기를 한 번만 듣고 질문에 답해요.', instructionAudio: `${GUIDE}/guide-listen.wav`, audio: set.listen.storyAudio, withPictures: false, scenes: [], promptAudio: q.promptAudio, choices: q.choices, answer: q.answer }
  }
  if (step.skill === 'read' && step.question === 0) {
    const q = set.read.questions[0]
    return { id: `${set.id}:read`, kind: 'read-alone', instruction: '읽어 주기 없이 혼자 읽고 질문에 답해요.', instructionAudio: `${GUIDE}/guide-book.wav`, pages: set.read.pages, promptAudio: q.promptAudio, choices: q.choices, answer: q.answer }
  }
  if (step.skill === 'speak') return { id: `${set.id}:speak`, kind: 'say-frame', instruction: '그림을 보며 한 장에 한 문장씩 다시 말해요.', instructionAudio: `${GUIDE}/guide-repeat.wav`, frame: '___', choices: [], retell: set.speak.scenes }
  if (step.skill === 'write') {
    const item = set.write.sentences[step.sentence]
    return { id: `${set.id}:write:${step.sentence}`, kind: 'write-frame', instruction: `${set.write.question} — 「${item.starter}」로 시작하는 문장을 만들어요.`, instructionAudio: set.write.questionAudio, frame: `${item.starter} ___`, pieces: item.pieces, shown: item.shown, allowed: item.allowed, picture: set.write.picture }
  }
  return null
}

export function PlayGraduationRoute({ view, onSubmit }: { view: PlayGraduationView; onSubmit: (setId: string, preview: boolean, responses: GraduationResponses) => Promise<PlayGraduationSubmitResult> }) {
  const router = usePlayNav(), { play, stop, failed, retry } = useKidsAudio()
  const close = () => { stop(); router.push(PLAY_APP_PATH) }
  const home = <button type="button" className="kids-button" aria-label="홈으로" onClick={close}><Home size={46} aria-hidden="true" /></button>
  if (view.state !== 'ready') {
    const line = view.state === 'locked' ? '네 계단을 모두 오르면 이곳이 열려요.'
      : view.state === 'wait' ? ALREADY_TODAY
      : view.state === 'done' ? '졸업 평가를 모두 마쳤어요.'
      : view.reason === 'no-reviewed-materials' ? '아직 준비 중이에요.' : '지금은 열 수 없어요. 나중에 다시 와요.'
    return <main className="play-assessment" aria-label="졸업 평가"><p className="break-keep" role="status">{line}</p>{home}</main>
  }
  return <GraduationRun view={view} onSubmit={onSubmit} play={src => void play(src)} stop={stop} home={home} audioRecovery={failed ? <AudioRecovery onRetry={retry} /> : null} />
}

function GraduationRun({ view, onSubmit, play, stop, home, audioRecovery }: { view: Extract<PlayGraduationView, { state: 'ready' }>; onSubmit: (setId: string, preview: boolean, responses: GraduationResponses) => Promise<PlayGraduationSubmitResult>; play: (src: string) => void; stop: () => void; home: React.ReactNode; audioRecovery: React.ReactNode }) {
  const { set, preview } = view
  const [begun, setBegun] = useState(false), [index, setIndex] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState(false)
  const [result, setResult] = useState<GraduationResults | null>(null), [alreadyToday, setAlreadyToday] = useState(false)
  const answers = useRef<GraduationResponses>({ listen: { independent: true, first: [] }, read: { independent: true, first: [] }, speak: { confirmed: [] }, write: { first: [] } })
  const sending = useRef(false)

  async function submit() {
    if (sending.current) return
    sending.current = true; setBusy(true); setError(false)
    try { const saved = await onSubmit(set.id, preview, answers.current); stop(); if (saved.state === 'already-today') setAlreadyToday(true); else setResult(saved.results) }
    catch { setError(true) }
    finally { sending.current = false; setBusy(false) }
  }
  function advance() { stop(); if (index + 1 < STEPS.length) setIndex(index + 1); else void submit() }
  function onAttempt(attempt: KidsAttempt) {
    const step = STEPS[index], a = answers.current
    if (step.skill === 'listen' || step.skill === 'read') { a[step.skill].first[step.question] = attempt.firstResponse ?? []; a[step.skill].independent = attempt.independent === true }
    // §7.3: 세 장면 모두 인식기가 알아들은 때 확인. 보호자 「들었어요」는 서버가 이 시도의 다시 말하기 과제 id 확인만 더한다.
    if (step.skill === 'speak') a.speak.confirmed = set.speak.scenes.map(() => attempt.firstCorrect === true)
    if (step.skill === 'write') a.write.first[step.sentence] = attempt.firstResponse ?? []
    advance()
  }

  if (alreadyToday) return <main className="play-assessment" aria-label="졸업 평가">
    <p className="break-keep" role="status">{ALREADY_TODAY}</p>{home}
  </main>

  if (result) return <main className="play-assessment play-graduation-result" aria-label="졸업 평가 결과">
    {preview && <p className="break-keep" role="note">어드민 미리보기 — 초안 재료로 돌린 것이라 아이의 기록에 들어가지 않아요.</p>}
    <ul className="play-graduation-skills">{MOTTO_SKILLS.map(skill => <li key={skill} className="break-keep" data-passed={result[skill]}>
      {result[skill] ? <Check size={28} aria-hidden="true" /> : <Sprout size={28} aria-hidden="true" data-not-yet="" />}<strong>{MOTTO[skill].title}</strong> {result[skill] ? GRADUATION_SKILL_LINE[skill].passed : <span className="kids-sr">{GRADUATION_SKILL_LINE[skill].notYet}</span>}
    </li>)}</ul>
    <p className="break-keep">졸업은 서로 다른 날 세 번 중 두 번 해내면 돼요.</p>
    <p className="break-keep">이 기준은 처음 정한 출발값이에요. 아이들과 확인하면서 바뀔 수 있어요.</p>
    {home}
  </main>

  if (!begun) return <main className="play-assessment" aria-label="졸업 평가">
    {preview && <p className="break-keep" role="note">어드민 미리보기 · 초안 재료(미검수)</p>}
    <button type="button" className="kids-button kids-start" aria-label="졸업 평가 시작" onClick={() => { stop(); setBegun(true) }}><Play size={65} aria-hidden="true" /></button>
    {home}{audioRecovery}
  </main>

  const step = STEPS[index], activity = firstActivity(set, step)
  return <main className="play-assessment play-graduation" aria-label="졸업 평가" data-skill={step.skill}>
    <div className="kids-progress">{STEPS.map((_, i) => <span key={i} data-active={i === index} data-done={i < index} />)}</div>
    {activity
      ? <MottoActivityView key={`${index}`} activity={activity} play={play} stopAudio={stop} onComplete={onAttempt} />
      : (step.skill === 'listen' || step.skill === 'read') && (() => { const q = set[step.skill].questions[step.question]
        return <PicturePick key={`${index}`} choices={q.choices} answer={q.answer} promptAudio={q.promptAudio} play={play} onDone={first => onAttempt({ activityId: `${set.id}:${step.skill}:${step.question}`, kind: step.skill === 'listen' ? 'listen-story' : 'read-alone', firstCorrect: first.correct, assisted: first.assisted, firstResponse: first.response, independent: answers.current[step.skill].independent })} />
      })()}
    {busy && <p className="kids-sr" role="status">보내는 중이에요.</p>}
    {error && <button type="button" className="kids-button" aria-label="다시 보내기" onClick={() => void submit()}>다시 보내기</button>}
    {audioRecovery}
  </main>
}
