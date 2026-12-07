// apps/web/src/components/kids/KidsApp.tsx
'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Ear, Home, Leaf, LockKeyhole, Play, Sprout, Star, UserRound, X } from 'lucide-react'
import { track } from '@/lib/analytics/client'
import type { KidsAvailability, KidsAttempt, KidsCourse, KidsProfile } from './contracts'
import { KidsActivityView } from './Activities'
import { Moru } from './Moru'
import { useKidsAudio } from './useKidsAudio'

const RESUME_KEY = 'vocaflow-kids-session-v1'
interface Session { courseId: string; revision: string; index: number; attempts: KidsAttempt[] }

function readSession(course: KidsCourse): Session | null {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(RESUME_KEY) ?? 'null') as Session | null
    return parsed?.courseId === course.id && parsed.revision === course.revision && Number.isInteger(parsed.index) && parsed.index >= 0 && parsed.index <= course.activities.length && Array.isArray(parsed.attempts) && parsed.attempts.length === parsed.index ? parsed : null
  } catch { return null }
}

function saveSession(session: Session) { try { sessionStorage.setItem(RESUME_KEY, JSON.stringify(session)) } catch { /* Private browsing can deny session storage; the live course continues in memory. */ } }

function ExitDialog({ onClose, onExit }: { onClose: () => void; onExit: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close() }, [])
  return <dialog ref={dialog} onCancel={onClose} aria-label="코스를 잠시 멈출까요?" className="kids-exit-dialog"><Moru mood="wonder" /><div className="kids-tools"><button className="kids-button" aria-label="계속 놀기" onClick={onClose}><Play size={40} /></button><Link className="kids-button" href="/kids" aria-label="홈으로 나가기" onClick={onExit}><Home size={40} /></Link></div></dialog>
}

function AdultDialog({ profiles, onClose, onSelect, onCreate, reason }: { profiles: KidsProfile[]; onClose: () => void; onSelect?: (profile: KidsProfile) => void; onCreate?: (profile: Omit<KidsProfile, 'id'> & { guardianConsent: boolean }) => Promise<void>; reason: KidsAvailability['reason'] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState<KidsProfile['avatar']>('seed')
  const [preview, setPreview] = useState<KidsProfile | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => { element?.close() } }, [])
  async function create() {
    if (!name.trim()) return
    if (!onCreate) { setPreview({ id: 'preview', name: name.trim(), avatar }); return }
    setSaving(true); setError('')
    try { await onCreate({ name: name.trim(), avatar, guardianConsent: consent }); onClose() } catch { setError('저장하지 못했어요. 다시 시도해 주세요.') } finally { setSaving(false) }
  }
  async function select(profile: KidsProfile) {
    if (!onSelect) { setPreview(profile); return }
    setSaving(true); setError('')
    try { await onSelect(profile); onClose() } catch { setError('프로필을 선택하지 못했어요. 다시 시도해 주세요.') } finally { setSaving(false) }
  }
  return <dialog ref={dialog} className="kids-adult-dialog" onCancel={onClose}>
    <button className="kids-button kids-dialog-close" aria-label="닫기" onClick={onClose}><X /></button>
    <h2>보호자 안내</h2>
    <p>{reason === 'source_unavailable' ? '학습 자료를 확인하지 못했습니다. 잠시 뒤 다시 열어 주세요.' : reason === 'content_pending' ? '어린이 적합 판정·그림·녹음 안내가 준비된 코스부터 열립니다.' : '오늘 코스가 준비되어 있습니다.'}</p>
    <p>{onCreate ? '아이 프로필과 코스 위치는 로그인한 보호자 계정에 저장됩니다.' : '지금 코스의 이어하기는 이 탭에만 남습니다. 기기를 바꾸면 이어지지 않습니다.'} 녹음은 서버에 저장하지 않습니다.</p>
    <h3>아이 프로필</h3>
    {profiles.length > 0 && <div className="kids-profile-list">{profiles.map(profile => <button key={profile.id} className="kids-button" disabled={saving} onClick={() => void select(profile)}><UserRound /><span>{profile.name}</span></button>)}</div>}
    {!onCreate && <p>프로필 연결 전 미리보기입니다. 이름과 얼굴은 저장되지 않습니다.</p>}
    {!onCreate && <div className="kids-tools"><Link href="/login?next=%2Fkids" className="kids-button">보호자 로그인</Link><Link href="/signup?next=%2Fkids" className="kids-button">보호자 가입</Link></div>}
    <form onSubmit={event => { event.preventDefault(); void create() }}>
      <label>부를 이름<input value={name} maxLength={20} autoComplete="off" onChange={event => setName(event.target.value)} required /></label>
      <fieldset><legend>얼굴 고르기</legend><div className="kids-tools">{(['seed', 'shell', 'leaf'] as const).map(value => <button key={value} type="button" className="kids-button" aria-label={value === 'seed' ? '씨앗' : value === 'shell' ? '조개' : '나뭇잎'} aria-pressed={avatar === value} onClick={() => setAvatar(value)}>{value === 'seed' ? <Sprout /> : value === 'shell' ? <Star /> : <Leaf />}</button>)}</div></fieldset>
      {onCreate && <label className="kids-consent"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} required />저는 아이의 보호자이며, 이름·선택한 얼굴·코스 위치를 이 계정에 저장하는 데 동의합니다.</label>}
      <button className="kids-adult-submit" disabled={saving || (!!onCreate && !consent)}>{onCreate ? '프로필 만들기' : '미리보기'}</button>
    </form>
    {preview && <p role="status">{preview.name}의 얼굴을 골랐어요. 이 미리보기는 저장되지 않습니다.</p>}
    {error && <p role="alert">{error}</p>}
  </dialog>
}

export function KidsHome({ availability, profiles = [], onSelectProfile, onCreateProfile, initialProgress }: { availability: KidsAvailability; profiles?: KidsProfile[]; onSelectProfile?: (profile: KidsProfile) => void; onCreateProfile?: (profile: Omit<KidsProfile, 'id'> & { guardianConsent: boolean }) => Promise<void>; initialProgress?: number }) {
  const [adult, setAdult] = useState(false)
  const [resume, setResume] = useState<Session | null>(null)
  const { play, failed } = useKidsAudio()
  const course = availability.course
  useEffect(() => { track({ name: 'kids_viewed', props: { surface: 'home' } }); if (course) setResume(initialProgress === undefined ? readSession(course) : { courseId: course.id, revision: course.revision, index: initialProgress, attempts: [] }) }, [course, initialProgress])
  function openAdult() { setAdult(true); track({ name: 'kids_action', props: { action: 'adult_open', activity: 'none' } }) }
  const complete = course && resume?.index === course.activities.length
  return <main className="kids-world kids-home" aria-label="핍의 소리 섬">
    <header className="kids-home-header"><button className="kids-button kids-profile" aria-label="보호자와 프로필 보기" onClick={openAdult}><UserRound size={35} /></button><span className="kids-brand">Vocaflow <b>kids</b></span><button className="kids-button" aria-label="보호자 안내" onClick={openAdult}><LockKeyhole size={30} /></button></header>
    <div className="kids-cloud kids-cloud-one" aria-hidden="true" /><div className="kids-cloud kids-cloud-two" aria-hidden="true" />
    <section className="kids-island" aria-label="소리 섬 지도">
      <div className="kids-island-ground" aria-hidden="true" />
      <svg className="kids-island-path" viewBox="0 0 600 400" aria-hidden="true"><path d="M150 325Q450 360 425 250T180 160Q120 70 350 60" fill="none" stroke="#fff9d6" strokeWidth="34" strokeLinecap="round" /><path d="M150 325Q450 360 425 250T180 160Q120 70 350 60" fill="none" stroke="#dec98f" strokeWidth="3" strokeDasharray="3 15" strokeLinecap="round" /></svg>
      <span className="kids-map-flower kids-flower-one" aria-hidden="true">✿</span><span className="kids-map-flower kids-flower-two" aria-hidden="true">✿</span>
      <div className="kids-moru-home"><Moru mood={complete ? 'happy' : 'welcome'} /></div>
      <div className="kids-start-wrap">
        {course && !complete && initialProgress !== undefined ? <Link className="kids-button kids-start" href="/kids/course" aria-label={resume?.index ? '오늘 코스 이어하기' : '오늘 코스 시작'} onClick={() => { track({ name: 'kids_action', props: { action: resume?.index ? 'resume' : 'start', activity: 'none' } }) }}><Play fill="currentColor" size={65} /></Link> : <button className="kids-button kids-start" aria-label={complete ? '오늘 코스를 마쳤어요. 보호자 안내' : course ? '보호자와 코스 준비' : '코스를 준비하고 있어요. 보호자 안내'} onClick={openAdult}>{complete ? <Check size={70} /> : course ? <Play fill="currentColor" size={65} /> : <Sprout size={70} />}</button>}
        <h1>{complete ? '오늘도 반가웠어!' : course ? '소리 섬으로 출발!' : '핍이 준비하고 있어요'}</h1>
      </div>
      <div className="kids-island-tree" aria-hidden="true"><span /><i /></div>
    </section>
    <footer className="kids-home-footer"><span className="kids-small-note">{course ? initialProgress !== undefined ? '아이 프로필에 이어할 위치가 저장돼요' : '보호자와 프로필을 골라 주세요' : '보호자와 함께 기다려 주세요'}</span>{course && <button className="kids-button" aria-label="핍의 인사 듣기" onClick={() => void play(course.welcomeAudio)}><Ear size={34} /></button>}</footer>
    {failed && <p className="kids-audio-error" role="alert">소리를 재생하지 못했어요. 귀 단추로 다시 들어요.</p>}
    {adult && <AdultDialog profiles={profiles} onClose={() => setAdult(false)} onSelect={onSelectProfile} onCreate={onCreateProfile} reason={availability.reason} />}
  </main>
}

export function KidsCoursePlayer({ course, initialProgress, onProgress }: { course: KidsCourse; initialProgress?: number; onProgress?: (index: number) => Promise<void> }) {
  const [session, setSession] = useState<Session>({ courseId: course.id, revision: course.revision, index: 0, attempts: [] })
  const [loaded, setLoaded] = useState(false)
  const [exit, setExit] = useState(false)
  const [begun, setBegun] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [saving, setSaving] = useState(false)
  const { play, stop, failed } = useKidsAudio()
  useEffect(() => { const saved = initialProgress === undefined ? readSession(course) : { courseId: course.id, revision: course.revision, index: initialProgress, attempts: [] }; if (saved) setSession(saved); setLoaded(true); track({ name: 'kids_viewed', props: { surface: 'course' } }) }, [course, initialProgress])
  const activity = course.activities[session.index]
  async function advance(attempt: KidsAttempt) {
    if (saving) return
    stop()
    const next = { ...session, index: session.index + 1, attempts: [...session.attempts, attempt] }
    setSaving(true); setSaveError(false)
    try { if (onProgress) await onProgress(next.index); else saveSession(next) }
    catch { setSaveError(true); setSaving(false); return }
    setSession(next); setBegun(false); setSaving(false)
    if (next.index === course.activities.length) void play(course.completeAudio)
    track({ name: 'kids_action', props: { action: 'advance', activity: attempt.kind } })
  }
  if (!loaded) return <main className="kids-world kids-loading" aria-busy="true"><Moru /></main>
  if (!activity) return <KidsComplete course={course} />
  return <main className="kids-world kids-course" aria-label="오늘의 소리 놀이">
    <header className="kids-course-header"><button className="kids-button" aria-label="코스 나가기 확인" onClick={() => { stop(); setExit(true) }}><ArrowLeft size={34} /></button><div className="kids-progress" aria-label={`${course.activities.length}개 활동 중 ${session.index + 1}번째`}>{course.activities.map((item, index) => <span key={item.id} data-active={index === session.index} data-done={index < session.index}>{index < session.index && <Check size={20} />}</span>)}</div><span /></header>
    <section className="kids-activity-stage" aria-label={activity.instruction}>
      {!begun ? <button className="kids-button kids-start" aria-label="안내 듣고 활동 시작" onClick={() => { setBegun(true); void play(activity.instructionAudio) }}><Play size={65} fill="currentColor" /></button> : <KidsActivityView key={activity.id} activity={activity} play={src => { void play(src); track({ name: 'kids_action', props: { action: 'listen', activity: activity.kind } }) }} onComplete={advance} />}
    </section>
    <aside className="kids-guide"><Moru mood={failed ? 'wonder' : 'welcome'} /><button className="kids-button" aria-label="핍 안내 다시 듣기" onClick={() => void play(activity.instructionAudio)}><Ear size={40} /></button></aside>
    {failed && <div className="kids-audio-error" role="alert"><VolumeError /><span>소리가 안 들려요. 다시 눌러 주세요.</span></div>}
    {saveError && <p className="kids-audio-error" role="alert">이어할 위치를 저장하지 못했어요. 다음 화살표로 다시 시도해 주세요.</p>}
    {exit && <ExitDialog onClose={() => setExit(false)} onExit={() => track({ name: 'kids_action', props: { action: 'exit', activity: activity.kind } })} />}
  </main>
}

function VolumeError() { return <Ear size={32} aria-hidden="true" /> }

export function KidsComplete({ course }: { course: KidsCourse }) {
  const { play } = useKidsAudio()
  useEffect(() => { track({ name: 'kids_viewed', props: { surface: 'complete' } }) }, [])
  return <main className="kids-world kids-complete"><div className="kids-complete-sun" aria-hidden="true"><Star size={60} /></div><Moru mood="happy" /><h1>핍과 한 바퀴!</h1><p>오늘 놀이를 마쳤어요.</p><div className="kids-tools"><button className="kids-button" aria-label="핍 인사 듣기" onClick={() => void play(course.completeAudio)}><Ear size={40} /></button><Link className="kids-button" href="/kids" aria-label="섬으로 돌아가기"><Home size={40} /></Link></div></main>
}

export function KidsCompletionRoute({ course }: { course: KidsCourse | null }) {
  const [valid, setValid] = useState(false)
  useEffect(() => { if (course) setValid(readSession(course)?.index === course.activities.length) }, [course])
  return valid && course ? <KidsComplete course={course} /> : <main className="kids-world kids-complete"><Moru /><Link className="kids-button" href="/kids" aria-label="섬으로 돌아가기"><Home size={40} /></Link></main>
}
