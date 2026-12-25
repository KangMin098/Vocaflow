// apps/web/src/components/kids/PlayOffline.tsx
'use client'
import { playFetch } from '@/lib/play-port/endpoint'
import { useEffect, useRef, useState } from 'react'
import { CloudCheck, CloudDownload, CloudUpload, Ear, Home, Play, RotateCcw, WifiOff } from 'lucide-react'
import type { PlayOfflinePreparation } from '@/app/kids/_data/offline-types'
import type { KidsAttempt } from './contracts'
import { KidsActivityView } from './Activities'
import { KidsActivityTrail } from './KidsActivityTrail'
import { AudioRecovery } from './AudioRecovery'
import { PipDemoLayer } from './PipDemoLayer'
import { PlayAccessibilityProvider } from './PlayAccessibility'
import { track } from '@/lib/analytics/client'
import { appendOfflineAttempt, clearOfflineSession, assertOfflineFresh, createOfflineSession, guardedOfflineStore, hasOfflineSession, pendingOfflineAttempts, replaceOfflineSession, syncOfflineSession, unlockOfflineSession, archiveOfflineConflict, offlineArchives, OfflineSyncConflict, type OfflineSession } from './offline/storage'
import { prepareOfflineCache, registerOfflineWorker } from './offline/cache'
import { offlineAudioSupported, prepareOfflineAudio, type OfflineAudioBank } from './offline/audio'
import './play-offline.css'
import { startCueSrc } from '@/lib/play-content/guide-cue'

const now = () => new Date()
const guide = (name: string) => `/kids/media/expansion/offline-${name}-v1.wav`
// 저장 오류는 소리를 자동으로 틀지 않는다(방법 정렬 2차 §1.3) — 조용히, 그림(구름·다시 화살표)과 짧은 영어 글로 알린다.
// 아이 화면(코스)의 글·화면 읽기 이름은 영어(R9). 보호자가 쓰는 준비·암호 열기·자료 관리 칸은 한국어로 남고 보호자 함수에 모은다.
const SAVE_FAILED = 'We could not save that. Tap the same button again.'
const visit = (action: 'offline_prepare' | 'offline_unlock' | 'offline_sync' | 'start' | 'advance' | 'exit') => track({ name: 'kids_action', props: { action, activity: 'none' } })

/** Parent-only preparation. Private data never goes to Cache Storage. */
export function PlayOfflinePreparationPanel({ childId }: { childId: string }) {
  const [password, setPassword] = useState(''), [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('')
  const pending = useRef(false), alive = useRef(true), generation = useRef(0), controller = useRef<AbortController | null>(null)
  useEffect(() => { alive.current = true; return () => { alive.current = false; generation.current += 1; controller.current?.abort() } }, [])
  async function prepare() {
    if (pending.current || !consent || password.length < 8) return
    pending.current = true; setBusy(true); setMessage('그림과 소리를 준비하고 있어요.')
    const token = generation.current, active = () => alive.current && token === generation.current
    const abort = new AbortController(); controller.current = abort
    try {
      if (!offlineAudioSupported()) throw new Error('unsupported-audio')
      const previous = await hasOfflineSession() ? await unlockOfflineSession(password, now()) : null
      if (previous && pendingOfflineAttempts(previous).length) throw new Error('pending')
      const response = await playFetch(`/everyen/play/offline-data?childId=${encodeURIComponent(childId)}`, { cache: 'no-store', signal: abort.signal })
      if (!response.ok || response.redirected) throw new Error('connection')
      const preparation: PlayOfflinePreparation = await response.json()
      if (preparation.childId !== childId || !preparation.current) throw new Error('unavailable')
      if (previous && (previous.preparation.childId !== childId || previous.preparation.guardianId !== preparation.guardianId)) throw new Error('identity')
      await registerOfflineWorker()
      await prepareOfflineCache(preparation, progress => { if (active()) setMessage(`그림·소리 ${progress.files}/${progress.totalFiles}개를 준비했어요.`) }, { fetcher: (input, init) => fetch(input, { ...init, signal: abort.signal }) })
      if (!active()) return
      const store = guardedOfflineStore(active)
      if (previous) await replaceOfflineSession(previous, preparation, now(), store)
      else await createOfflineSession(preparation, password, now(), store)
      if (alive.current) { setPassword(''); setMessage('이 기기에 준비했어요. 연결 없이 이어하기를 열어 확인해 주세요.'); visit('offline_prepare') }
    } catch (error) {
      if (alive.current) setMessage(error instanceof Error && error.message === 'unsupported-audio' ? '이 브라우저는 연결 없는 소리 재생을 지원하지 않아요. iPad Safari 또는 최신 Chrome에서 준비해 주세요.' : error instanceof Error && error.message === 'pending' ? '아직 보내지 않은 응답이 있어요. 연결 없이 이어하기에서 먼저 기록을 보내 주세요.' : error instanceof Error && error.message === 'identity' ? '다른 계정이나 아이의 자료가 이 기기에 남아 있어요. 기존 자료를 열어 기록을 확인해 주세요.' : '준비하지 못했어요. 연결과 이 기기의 기존 암호를 확인해 주세요. 오늘 코스·시간 제한·평가 상태에 따라 준비가 필요할 수 있어요.')
    } finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  return <section className="play-offline-parent" aria-label="연결 없이 이어하기 준비"><h3>연결 없이 이어하기</h3>
    <p>오늘 코스와 같은 유닛의 다음 코스 그림·소리를 이 기기에 받아요. 먼저 오늘 코스 하나를 마칠 수 있어요. 다음 코스는 기록을 보낸 뒤 온라인 홈에서 확인해요.</p>
    <p>응답은 이 기기에 암호화해 두고 연결되면 보내요. 완료 날짜는 서버가 기록을 확인한 날이며, 연결 없이 보낸 시간은 사용 시간에 합산하지 않아요. 자료는 준비 후 72시간 동안 시작할 수 있어요.</p>
    <p>암호는 서버에 보내지 않아요. 로그아웃해도 이 기기의 자료는 남아요. 암호를 잊거나 브라우저 저장 공간을 지우면 아직 보내지 않은 응답을 복구할 수 없어요. 공유 기기에서는 보호자가 암호를 보관해 주세요.</p>
    <label>이 기기 암호 (8자 이상)<input type="password" autoComplete="new-password" minLength={8} value={password} disabled={busy} onChange={event => setPassword(event.target.value)} /></label>
    <label><input type="checkbox" checked={consent} disabled={busy} onChange={event => setConsent(event.target.checked)} />이 기기에 자료와 응답을 보관하는 데 동의해요.</label>
    <button type="button" disabled={busy || !consent || password.length < 8} aria-busy={busy} onClick={() => void prepare()}><CloudDownload size={24} />이 기기에 준비하기</button>
    <a href="/everyen/play/offline">연결 없이 이어하기 열기</a>
    {message && <p role="status">{message}</p>}
  </section>
}

/** Public static shell. The only child data enters through a password-unlocked device slot. */
export function PlayOfflineClient() { return <div className="kids-root"><PlayAccessibilityProvider><OfflineDevice /></PlayAccessibilityProvider></div> }
function OfflineDevice() {
  const [session, setSession] = useState<OfflineSession | null>(null), current = useRef<OfflineSession | null>(null)
  const [password, setPassword] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false)
  const [started, setStarted] = useState(false), [capturing, setCapturing] = useState(false)
  const [clearPassword, setClearPassword] = useState(''), [clearConsent, setClearConsent] = useState(false)
  const [conflict, setConflict] = useState(false), [guardianNote, setGuardianNote] = useState('')
  const audioBank = useRef<OfflineAudioBank | null>(null), [audioReady, setAudioReady] = useState(false)
  const [failed, setFailed] = useState(false), [activeSrc, setActiveSrc] = useState<string | null>(null), failedSource = useRef<string | null>(null), playback = useRef(0)
  const pending = useRef(false), alive = useRef(true), generation = useRef(0)
  function stop() { playback.current++; audioBank.current?.stop(); setActiveSrc(null); setFailed(false); failedSource.current = null }
  async function play(src: string) {
    stop(); if (document.visibilityState === 'hidden') return
    const token = playback.current; setActiveSrc(src)
    try { if (!audioBank.current) throw new Error('audio'); await audioBank.current.play(src, () => { if (alive.current && token === playback.current) setActiveSrc(null) }) }
    catch { if (alive.current && token === playback.current) { failedSource.current = src; setFailed(true); setActiveSrc(null) } }
  }
  const retry = () => failedSource.current ? play(failedSource.current) : Promise.resolve()
  function releaseAudio() { audioBank.current?.close(); audioBank.current = null }
  useEffect(() => { alive.current = true; track({ name: 'kids_viewed', props: { surface: 'offline' } }); return () => { alive.current = false; generation.current += 1; releaseAudio() } }, [])
  useEffect(() => { const hidden = () => { if (document.visibilityState === 'hidden') stop() }; const hide = () => stop(); document.addEventListener('visibilitychange', hidden); window.addEventListener('pagehide', hide); return () => { document.removeEventListener('visibilitychange', hidden); window.removeEventListener('pagehide', hide) } }, [])
  function update(next: OfflineSession) { current.current = next; if (alive.current) setSession(next) }
  async function unlock() {
    if (pending.current) return
    pending.current = true; setBusy(true); setMessage('')
    const request = generation.current
    try {
      const next = await unlockOfflineSession(password, now())
      let bank: OfflineAudioBank | null = null
      try { bank = await prepareOfflineAudio(next.preparation) } catch { /* Saved responses remain syncable without media. */ }
      if (alive.current && request === generation.current) { releaseAudio(); audioBank.current = bank; setAudioReady(Boolean(bank)); update(next); setPassword(''); setStarted(false); if (!bank) setMessage('The sounds are missing. You can still send your saved answers.'); visit('offline_unlock') }
      else bank?.close()
    }
    catch { if (alive.current && request === generation.current) setMessage('자료를 열지 못했어요.') }
    finally { pending.current = false; if (alive.current && request === generation.current) setBusy(false) }
  }
  function close() { if (pending.current) return; stop(); releaseAudio(); setAudioReady(false); generation.current += 1; visit('exit'); current.current = null; setSession(null); setStarted(false); setMessage(''); setGuardianNote(''); setPassword(''); setConflict(false); setClearPassword(''); setClearConsent(false) }
  async function complete(attempt: KidsAttempt) {
    const stored = current.current, course = stored?.preparation.current?.course
    if (!stored || !course || pending.current) throw new Error('busy')
    const index = stored.preparation.current!.initialIndex + stored.attempts.length
    if (course.activities[index]?.id !== attempt.activityId) throw new Error('stale')
    pending.current = true; setBusy(true); setMessage('')
    const request = generation.current
    try {
      const next = await appendOfflineAttempt(stored, index + 1, attempt, now())
      if (alive.current && request === generation.current) { stop(); update(next); setStarted(false); setCapturing(false); visit('advance') }
    } catch (error) { if (alive.current && request === generation.current) { setMessage(SAVE_FAILED) } throw error }
    finally { pending.current = false; if (alive.current && request === generation.current) setBusy(false) }
  }
  async function clearConfirmed() {
    const stored = current.current
    if (!stored || pending.current || !clearConsent || clearPassword.length < 8 || pendingOfflineAttempts(stored).length) return
    pending.current = true; setBusy(true)
    try {
      const unlocked = await unlockOfflineSession(clearPassword, now())
      if (unlocked.revision !== stored.revision) throw new Error('stale')
      await clearOfflineSession(stored)
      pending.current = false; close(); setClearPassword(''); setClearConsent(false)
    } catch { if (alive.current) setGuardianNote('기기 자료를 지우지 못했어요. 암호와 보내지 않은 응답을 확인해 주세요.') }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  async function sync() {
    const stored = current.current
    if (!stored || pending.current || !pendingOfflineAttempts(stored).length) return
    stop(); pending.current = true; setBusy(true); setMessage('')
    const request = generation.current
    try { const next = await syncOfflineSession(stored, now()); if (alive.current && request === generation.current) { update(next); setConflict(false); setMessage('Sent! Your next course is waiting at home.'); visit('offline_sync') } }
    catch (error) { if (alive.current && request === generation.current) { setConflict(error instanceof OfflineSyncConflict); setMessage('We could not send your answers. They are still saved here.') } }
    finally { pending.current = false; if (alive.current && request === generation.current) setBusy(false) }
  }
  async function archive() {
    const stored = current.current
    if (!stored || pending.current || !conflict || !clearConsent || clearPassword.length < 8) return
    pending.current = true; setBusy(true)
    try {
      const unlocked = await unlockOfflineSession(clearPassword, now())
      if (unlocked.revision !== stored.revision) throw new Error('stale')
      await archiveOfflineConflict(stored)
      pending.current = false; close(); setConflict(false); setClearPassword(''); setClearConsent(false)
    } catch { if (alive.current) setGuardianNote('충돌 응답을 보관하지 못했어요. 기기 암호를 확인해 주세요.') }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  async function downloadArchives() {
    try {
      const records = await offlineArchives()
      if (!records.length) { setMessage('보관한 충돌 응답이 없어요.'); return }
      const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, records })], { type: 'application/json' }))
      const link = document.createElement('a'); link.href = url; link.download = 'everyen-play-encrypted-archives.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch { setMessage('보관한 충돌 응답을 내려받지 못했어요.') }
  }
  const course = session?.preparation.current?.course
  const index = session ? (session.preparation.current?.initialIndex ?? 0) + session.attempts.length : 0
  const activity = course?.activities[index], waiting = session ? pendingOfflineAttempts(session).length : 0
  const finished = Boolean(course && index >= course.activities.length)
  let fresh = false
  if (session) { try { assertOfflineFresh(session.preparation, now()); fresh = audioReady } catch { /* Sending saved responses remains available. */ } }
  if (!session) return <OfflineUnlock password={password} setPassword={setPassword} busy={busy} message={message} onUnlock={() => void unlock()} onDownload={() => void downloadArchives()} />
  return <main className="kids-world kids-course play-offline-course" data-offline-index={index}>
    <header className="kids-course-header"><button className="kids-button" lang="en" aria-label="Close" disabled={busy || capturing} onClick={close}><Home size={36} /></button>{course && activity ? <KidsActivityTrail activities={course.activities} index={index} /> : <span aria-hidden><WifiOff size={40} /></span>}<button className="kids-button" lang="en" aria-label="Hear how to play offline" disabled={capturing} onClick={() => void play(guide(activity && fresh ? 'start' : waiting ? 'pending' : 'connect'))}><Ear size={36} /></button></header>
    <section className="kids-activity-stage">
      {activity && fresh ? started ? <KidsActivityView key={activity.id} activity={activity} play={src => void play(src)} stopAudio={stop} playingAudio={activeSrc} onCaptureChange={setCapturing} onComplete={complete} /> : <button className="kids-button kids-start" lang="en" aria-label="Start" onClick={() => { setStarted(true); const cue = startCueSrc(activity); if (cue) void play(cue); visit('start') }}><Play size={68} /></button> : <div className="play-offline-finish" role="status" lang="en" aria-label={waiting ? 'Your answers are saved here. They go when you are online.' : finished ? 'All done! Your next course is at home online.' : 'Get online to get ready again.'}>{waiting ? <CloudUpload size={112} aria-hidden /> : finished ? <CloudCheck size={112} aria-hidden /> : <WifiOff size={112} aria-hidden />}<button className="kids-button" aria-label="Hear about going online" onClick={() => void play(guide(waiting ? 'pending' : 'connect'))}><Ear size={44} /></button></div>}
      {activity && fresh && started && <PipDemoLayer key={activity.id} kind={activity.kind} />}
    </section>
    {failed && <AudioRecovery onRetry={retry} />}
    {!started && <footer className="play-offline-controls">{waiting > 0 && <button className="kids-button" lang="en" aria-label="Send saved answers" disabled={busy} aria-busy={busy} onClick={() => void sync()}><CloudUpload size={38} /><RotateCcw size={24} /></button>}<a className="kids-button" href="/everyen/play" lang="en" aria-label="Go home"><Home size={38} /></a></footer>}
    {!started && !waiting && <OfflineGuardianTools kind="clear" password={clearPassword} setPassword={setClearPassword} consent={clearConsent} setConsent={setClearConsent} busy={busy} note={guardianNote} onConfirm={() => void clearConfirmed()} />}
    {!started && conflict && <OfflineGuardianTools kind="conflict" password={clearPassword} setPassword={setClearPassword} consent={clearConsent} setConsent={setClearConsent} busy={busy} note={guardianNote} onConfirm={() => void archive()} />}
    {message && <p role="status" className="play-offline-message" lang="en">{message === SAVE_FAILED && <span className="play-offline-save-failed" aria-hidden="true"><CloudDownload size={44} /><RotateCcw size={28} /></span>}{message}</p>}
  </main>
}

/** 보호자: 이 기기 암호로 받아 둔 자료 열기 · 충돌 응답 보관본 내려받기(한국어 — 보호자가 쓰는 칸). */
function OfflineUnlock({ password, setPassword, busy, message, onUnlock, onDownload }: { password: string; setPassword: (value: string) => void; busy: boolean; message: string; onUnlock: () => void; onDownload: () => void }) {
  return <main className="play-offline-unlock"><WifiOff size={64} aria-hidden /><h1>everyEn Play</h1><h2>연결 없이 이어하기</h2><p>보호자가 이 기기에서 정한 암호로 자료를 열어 주세요.</p><form onSubmit={event => { event.preventDefault(); onUnlock() }}><label>이 기기 암호<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} disabled={busy} /></label><button type="submit" disabled={busy || password.length < 8} aria-busy={busy}>자료 열기</button></form>{message && <p role="alert">{message}</p>}<a href="/everyen/play">온라인 홈으로</a><details><summary>보호자: 충돌 응답 보관함</summary><p>서버 기록과 달라 분리한 응답은 암호화 상태로 남아요. 원래 기기 암호와 함께 보관해 주세요. 서버 기록으로 합치거나 학습 근거로 세지 않아요.</p><button onClick={onDownload}>암호화 보관본 내려받기</button></details></main>
}

/** 보호자: 확인된 기기 자료 지우기 · 다른 기기와 충돌한 응답 따로 보관(한국어 — 접힌 보호자 칸, 결과 글도 이 칸 안에). */
function OfflineGuardianTools({ kind, password, setPassword, consent, setConsent, busy, note, onConfirm }: { kind: 'clear' | 'conflict'; password: string; setPassword: (value: string) => void; consent: boolean; setConsent: (value: boolean) => void; busy: boolean; note: string; onConfirm: () => void }) {
  const clear = kind === 'clear'
  return <details className="play-offline-device-settings"><summary>{clear ? '보호자 기기 자료 관리' : '보호자: 다른 기기와 응답 충돌'}</summary>
    <p>{clear ? '서버에서 확인한 응답만 이 기기에서 지울 수 있어요. 온라인 학습 기록은 그대로예요.' : '서버의 처음 응답은 바꾸지 않아요. 이 기기의 다른 응답은 암호화 보관함으로 옮기고 온라인 홈에서 새 자료를 준비할 수 있어요.'}</p>
    <label>자료 관리 암호<input type="password" value={password} onChange={event => setPassword(event.target.value)} disabled={busy} /></label>
    <label><input type="checkbox" checked={consent} disabled={busy} onChange={event => setConsent(event.target.checked)} />{clear ? '이 기기의 확인된 자료를 지우고 다른 자료를 준비할게요.' : '서버 기록은 유지하고 충돌 응답을 기기에 따로 보관할게요.'}</label>
    <button disabled={busy || !consent || password.length < 8} onClick={onConfirm}>{clear ? '확인된 기기 자료 지우기' : '충돌 응답 보관하고 다시 준비'}</button>
    {note && <p role="status">{note}</p>}
  </details>
}
