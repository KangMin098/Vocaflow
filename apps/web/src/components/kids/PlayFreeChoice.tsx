// apps/web/src/components/kids/PlayFreeChoice.tsx
'use client'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Check, Grid2X2, Home, Play, RotateCcw, Volume2 } from 'lucide-react'
import { track } from '@/lib/analytics/client'
import { ACTIVITY_REGISTRY } from './activities/registry'
import { KidsActivityView } from './Activities'
import { KidsFigure } from './KidsFigure'
import { withArt } from '@/lib/play-content/words'
import { activityWords, type KidsActivity, type KidsCourse } from './contracts'
import { PlayBurst } from './PlayBurst'
import './play-free-choice.css'
import { replayCueSrc, startCueSrc } from '@/lib/play-content/guide-cue'
import { speechPracticeActivities, type CompletedCourseKey } from '@/lib/play-content/island2-speech-practice'

export interface PlayFreeChoiceProps { courses: readonly KidsCourse[]; speechPracticeCourses?: readonly CompletedCourseKey[]; currentUnitId?: string | null; mode?: 'free' | 'challenge'; play: (src: string) => void; stop: () => void; onClose: () => void; audioRecovery?: ReactNode }
type Entry = { key: string; unit: string; title: string; activity: KidsActivity }
const PAGE_SIZE = 6
const NO_SPEECH_COURSES: readonly CompletedCourseKey[] = []
const practiceName = (kind: KidsActivity['kind']) => kind === 'say-picture' ? '그림 보고 말하기 연습' : ACTIVITY_REGISTRY[kind].name
function stableContent(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableContent).join(',')}]`
  if (value !== null && typeof value === 'object') return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${stableContent(item)}`).join(',')}}`
  return JSON.stringify(value) ?? 'null'
}
function Preview({ activity }: { activity: KidsActivity }) {
  const { Icon } = ACTIVITY_REGISTRY[activity.kind]
  const words = activityWords(activity)
  return <span className="play-choice-preview" aria-hidden="true">{activity.kind === 'trace' ? <b>{activity.letter}</b> : words[0] ? <KidsFigure word={withArt(words[0])} size={90} /> : <Icon size={72} />}<Icon className="play-choice-badge" size={28} /></span>
}

/** Published practice only: no course completion, reward, assessment or book-save callbacks. */
export function PlayFreeChoice({ courses, speechPracticeCourses = NO_SPEECH_COURSES, currentUnitId, mode = 'free', play, stop, onClose, audioRecovery }: PlayFreeChoiceProps) {
  const dialog = useRef<HTMLDialogElement>(null), callbacks = useRef({ stop })
  callbacks.current = { stop }
  const entries = useMemo(() => {
    const seen = new Set<string>()
    return [...courses].sort((a, b) => Number(b.unitId === currentUnitId) - Number(a.unitId === currentUnitId)).flatMap(course => [...course.activities, ...(mode === 'free' ? speechPracticeActivities(course, speechPracticeCourses) : [])].flatMap(activity => {
      const key = `${course.id}:${course.revision}:${activity.id}`
      const content = stableContent(Object.fromEntries(Object.entries(activity).filter(([name]) => name !== 'id')))
      if (seen.has(content)) return []
      seen.add(content)
      return [{ key, unit: course.unitId ?? course.id, title: course.title, activity }]
    }))
  }, [courses, currentUnitId, mode, speechPracticeCourses])
  const [unit, setUnit] = useState<string>(() => currentUnitId && entries.some(entry => entry.unit === currentUnitId) && (mode === 'free' || entries.filter(entry => entry.unit === currentUnitId && ACTIVITY_REGISTRY[entry.activity.kind].evidence === 'response').some(entry => entries.filter(other => other.unit === currentUnitId && other.activity.kind === entry.activity.kind).length >= 3)) ? currentUnitId : 'all'), [kind, setKind] = useState<KidsActivity['kind'] | null>(null), [page, setPage] = useState(0)
  const [session, setSession] = useState<{ queue: Entry[]; index: number } | null>(null), [finished, setFinished] = useState(false)
  const currentSession = useRef(session); currentSession.current = session
  const [capturing, setCapturing] = useState(false), capture = useRef(false), completed = useRef(new Set<string>())
  const returnLabel = useRef<string | null>(null)
  useEffect(() => { const el = dialog.current; el?.showModal(); return () => { callbacks.current.stop(); el?.close() } }, [])
  useEffect(() => {
    if (session && session.queue.some(entry => !entries.some(current => current.key === entry.key && stableContent(current.activity) === stableContent(entry.activity)))) { callbacks.current.stop(); capture.current = false; setCapturing(false); setSession(null); setFinished(false); completed.current.clear() }
  }, [entries, session])
  useEffect(() => { if (!session && !finished && returnLabel.current) Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(button => button.getAttribute('aria-label') === returnLabel.current)?.focus() }, [session, finished])
  const filtered = entries.filter(entry => unit === 'all' || entry.unit === unit)
  const availableKinds = (Object.keys(ACTIVITY_REGISTRY) as KidsActivity['kind'][]).filter(value => (mode === 'free' || ACTIVITY_REGISTRY[value].evidence === 'response') && filtered.filter(entry => entry.activity.kind === value).length >= (mode === 'challenge' ? 3 : 1))
  const shelf = filtered.filter(entry => entry.activity.kind === kind)
  const active = session ? session.queue[session.index] : null
  function reset() { if (capture.current) return; stop(); setSession(null); setFinished(false); completed.current.clear() }
  function close() { if (capture.current) return; stop(); onClose() }
  function begin(queue: Entry[]) { if (!queue.length) return; stop(); completed.current.clear(); setFinished(false); setSession({ queue, index: 0 }); { const cue = startCueSrc(queue[0].activity); if (cue) play(cue) } track({ name: 'kids_action', props: { action: 'free_choice_select', activity: queue[0].activity.kind } }) }
  function complete() {
    if (!session || currentSession.current !== session || !active || completed.current.has(active.key)) return
    completed.current.add(active.key); stop()
    if (mode === 'free') { setSession(null); return }
    const index = session.index + 1
    if (index === session.queue.length) { setFinished(true); setSession(null); track({ name: 'kids_action', props: { action: 'challenge_complete', activity: active.activity.kind } }) }
    else { setSession({ ...session, index }); { const cue = startCueSrc(session.queue[index].activity); if (cue) play(cue) } }
  }
  return <dialog ref={dialog} className="play-free-choice" aria-label={mode === 'free' ? '자유롭게 골라 하기' : '세 가지 연습 도전'} onCancel={event => { event.preventDefault(); close() }}>
    <header><button aria-label="홈으로" onClick={close} disabled={capturing}><Home size={30} /></button><h2>{mode === 'free' ? '골라서 해 봐요' : '세 번 해 볼까요?'}</h2>{active ? <button aria-label="활동 안내 다시 듣기" disabled={capturing} onClick={() => { const cue = replayCueSrc(active.activity); if (cue) play(cue) }}><Volume2 size={32} /></button> : <span />}</header>
    {audioRecovery}
    {active ? <div className="play-choice-active"><nav aria-label="연습 진행">{mode === 'challenge' && [0, 1, 2].map(index => <span key={index} data-done={index < session!.index} aria-label={`${index + 1}번째${index === session!.index ? ' 활동 중' : index < session!.index ? ' 완료' : ' 활동'}`} />)}<button aria-label="고르기로 돌아가기" disabled={capturing} onClick={reset}><ArrowLeft size={28} /></button></nav><KidsActivityView key={active.key} activity={active.activity} play={play} stopAudio={stop} onCaptureChange={value => { capture.current = value; setCapturing(value) }} onComplete={complete} /></div>
      : finished ? <div className="play-choice-finish"><PlayBurst big />{/* eslint-disable-next-line @next/next/no-img-element */}<img className="play-choice-finish-pip" src="/kids/pip-pose-cheer.webp" alt="" width={130} height={130} /><span className="play-choice-finish-stars" aria-hidden="true"><Check size={34} /><Check size={34} /><Check size={34} /></span><h3 className="break-keep">세 가지 연습을 해냈어요</h3><p>다시 해도 좋아요.</p><button aria-label="다시 도전" onClick={() => { reset(); if (kind) begin(filtered.filter(entry => entry.activity.kind === kind).slice(0, 3)) }}><RotateCcw size={42} /></button><button aria-label="다른 활동 고르기" onClick={reset}><ArrowLeft size={34} /></button></div>
      : <div className="play-choice-shelf"><div className="play-choice-tools"><button aria-label="모든 유닛 그림 보기" aria-pressed={unit === 'all'} onClick={() => { stop(); setUnit('all'); setKind(null); setPage(0) }}><Grid2X2 size={34} /></button>{currentUnitId && entries.some(entry => entry.unit === currentUnitId) && <button aria-label="지금 유닛 그림 보기" aria-pressed={unit === currentUnitId} onClick={() => { stop(); setUnit(currentUnitId); setKind(null); setPage(0) }}>{(() => { const word = activityWords(entries.find(entry => entry.unit === currentUnitId)!.activity)[0]; return word ? <KidsFigure word={withArt(word)} size={54} /> : <Home size={34} /> })()}</button>}<label>유닛<select aria-label="유닛 고르기" value={unit} onChange={event => { stop(); setUnit(event.target.value); setKind(null); setPage(0) }}><option value="all">모든 유닛</option>{[...new Set(entries.map(entry => entry.unit))].map(value => <option key={value} value={value}>{entries.find(entry => entry.unit === value)?.title}</option>)}</select></label>{kind && <button aria-label="활동 종류로 돌아가기" onClick={() => { stop(); setKind(null); setPage(0) }}><ArrowLeft size={28} /></button>}</div>
        {!availableKinds.length ? <p role="status">준비된 활동이 없어요. 홈에서 다른 놀이를 골라 주세요.</p> : !kind || mode === 'challenge' ? <div className="play-choice-grid">{availableKinds.map(value => { const first = filtered.find(entry => entry.activity.kind === value)!; return <button key={value} aria-label={practiceName(value)} onClick={() => { returnLabel.current = practiceName(value); setKind(value); setPage(0); if (mode === 'challenge') begin(filtered.filter(entry => entry.activity.kind === value).slice(0, 3)); else { stop(); const cue = startCueSrc(first.activity); if (cue) play(cue) } }}><Preview activity={first.activity} /><span>{practiceName(value)}</span>{mode === 'challenge' && <Play size={24} />}</button> })}</div>
          : <><div className="play-choice-grid">{shelf.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((entry, index) => <button key={entry.key} aria-label={`${practiceName(entry.activity.kind)} ${page * PAGE_SIZE + index + 1}`} onClick={() => { returnLabel.current = `${practiceName(entry.activity.kind)} ${page * PAGE_SIZE + index + 1}`; begin([entry]) }}><Preview activity={entry.activity} /><span>{entry.title}</span><Play size={26} /></button>)}</div><nav className="play-choice-pages" aria-label="활동 목록 페이지"><button aria-label="앞 활동 목록" disabled={page === 0} onClick={() => { stop(); setPage(value => value - 1) }}><ArrowLeft size={30} /></button><span>{page + 1} / {Math.max(1, Math.ceil(shelf.length / PAGE_SIZE))}</span><button aria-label="다음 활동 목록" disabled={(page + 1) * PAGE_SIZE >= shelf.length} onClick={() => { stop(); setPage(value => value + 1) }}><ArrowRight size={30} /></button></nav></>}
      </div>}
  </dialog>
}
