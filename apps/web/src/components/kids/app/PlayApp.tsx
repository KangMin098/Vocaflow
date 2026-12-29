// apps/web/src/components/kids/app/PlayApp.tsx
'use client'
// 패드 앱 셸(apps/play 정적 내보내기에서 쓴다): 원격 설정 → 보호자 로그인 → 스냅샷 화면.
// 화면 자체는 웹과 같은 PlayHomeView · PlayCourseView · PlayCompleteView 를 HTTP 포트로 그린다.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { BellRing, CloudOff, Download, KeyRound, LogOut, RotateCcw, Settings2, Users, X } from 'lucide-react'
import { Moru } from '../Moru'
import { PlayAccessibilityProvider } from '../PlayAccessibility'
import { PlayLocalRecordingsProvider } from '../PlayLocalRecordings'
import { lockDeviceVoices } from '@/lib/play-guardian/voice-lock'
import { dropGuardianGrant } from '@/lib/play-port/guardian-grant'
import { PlayRecallProvider } from '../PlayRecall'
import { KidsUsageSession } from '../KidsUsage'
import { ParentalGate, PLAY_BACK_EVENT, useParentalGate } from './ParentalGate'
import { appMedia } from '@/lib/play-port/media'
import { weeklyNudgeDriver } from '@/lib/play-device/weekly-nudge'
import { configurePlayEndpoint } from '@/lib/play-port/endpoint'
import { createHttpClient, PlayApiFailure } from '@/lib/play-port/http'
import { readAppChild, writeAppChild, type PlayAppSession, type SignInResult } from '@/lib/play-port/app-session'
import type { PlayCommands } from '@/lib/play-port/contract'
import type { PlayAppConfig } from '@/lib/play-port/config'
import type { KidsTimeBudget } from '@/app/kids/_data/rewards'
import './play-app.css'

type HttpClient = ReturnType<typeof createHttpClient>
interface PlayAppState {
  http: HttpClient
  port: PlayCommands
  child: string | null
  config: PlayAppConfig | null
  budget: KidsTimeBudget | null
  setBudget: (budget: KidsTimeBudget | null) => void
  signedOut: () => void
  appVersion: string
  /** 아이 고르기 화면으로(보호자 메뉴). */
  changeChild: () => void
}
const AppContext = createContext<PlayAppState | null>(null)

export function usePlayApp(): PlayAppState {
  const value = useContext(AppContext)
  if (!value) throw new Error('PlayAppProvider 안에서만 쓸 수 있어요.')
  return value
}

type Phase = 'boot' | 'update' | 'signed-out' | 'offline' | 'ready'

/** 앱이 켜지면: 서버 설정(최소 버전) → 보호자 세션 → 놀이. 실패마다 아이가 이해할 수 있는 화면 하나. */
export function PlayAppProvider({ session, baseUrl, appVersion, storeUrl, openExternal = defaultOpen, children }: { session: PlayAppSession; baseUrl: string; appVersion: string; storeUrl?: string; openExternal?: (url: string) => void; children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('boot')
  const [config, setConfig] = useState<PlayAppConfig | null>(null)
  const [child, setChildState] = useState<string | null>(null)
  const [budget, setBudget] = useState<KidsTimeBudget | null>(null)
  const childRef = useRef<string | null>(null)
  const http = useMemo(() => {
    configurePlayEndpoint({ baseUrl, token: session.token })
    return createHttpClient({ childId: () => childRef.current, appVersion })
  }, [baseUrl, session, appVersion])
  const setChild = useCallback((id: string | null) => { if (id !== childRef.current) appMedia.clear(); childRef.current = id; setChildState(id); writeAppChild(id) }, [])

  const boot = useCallback(async () => {
    setPhase('boot')
    let next: PlayAppConfig
    try { next = await http.config() } catch { setPhase('offline'); return }
    setConfig(next)
    if (next.update === 'required') { setPhase('update'); return }
    const stored = readAppChild()
    childRef.current = stored; setChildState(stored)
    setPhase(await session.token() ? 'ready' : 'signed-out')
  }, [http, session])
  useEffect(() => { void boot() }, [boot])
  useEffect(() => session.onChange(signedIn => { if (!signedIn) setPhase(current => (current === 'ready' ? 'signed-out' : current)) }), [session])

  const signedOut = useCallback(() => { appMedia.clear(); lockDeviceVoices(); void dropGuardianGrant(); void session.signOut(); setChild(null); setPhase('signed-out') }, [session, setChild])
  // 아이 고르기·만들기는 서버 확인 뒤 앱이 고른 아이를 기억한다(쿠키가 없으므로).
  const port = useMemo<PlayCommands>(() => ({
    ...http.port,
    selectProfile: async profile => { await http.port.selectProfile(profile); setChild(profile.id) },
    createProfile: async input => { const id = await http.port.createProfile(input); if (typeof id === 'string') setChild(id); return id },
  }), [http, setChild])

  const changeChild = useCallback(() => setChild(null), [setChild])
  const value = useMemo(() => ({ http, port, child, config, budget, setBudget, signedOut, appVersion, changeChild }), [http, port, child, config, budget, signedOut, appVersion, changeChild])
  let body: ReactNode
  if (phase === 'boot') body = <PlayAppSplash />
  else if (phase === 'update') body = <PlayAppUpdate storeUrl={storeUrl} />
  else if (phase === 'offline') body = <PlayAppOffline onRetry={() => void boot()} />
  else if (phase === 'signed-out') body = <PlayAppLogin onSignIn={async (email, password) => { const result = await session.signIn(email, password); if (result === 'ok') setPhase('ready'); return result }} />
  else body = <><GuardianCorner />{child ? <PlayLocalRecordingsProvider key={child} childId={child}><KidsUsageSession key={child} childId={child} initialBudget={budget}><PlayRecallProvider childId={child} submit={port.submitRecall}>{children}</PlayRecallProvider></KidsUsageSession></PlayLocalRecordingsProvider> : children}</>
  return <div className="kids-root"><PlayAccessibilityProvider><AppContext.Provider value={value}><ParentalGate open={openExternal}>{body}</ParentalGate></AppContext.Provider></PlayAccessibilityProvider></div>
}

const defaultOpen = (url: string) => { window.open(url, '_blank', 'noopener,noreferrer') }

/** 보호자 메뉴: 화면 구석의 작은 톱니 → 어른 확인 → 아이 바꾸기 · 로그아웃 · 앱 버전. 아이가 실수로 로그아웃하지 않게 관문 뒤에 둔다. */
export function GuardianCorner() {
  const app = usePlayApp()
  const gate = useParentalGate()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const back = (event: Event) => { event.preventDefault(); setOpen(false) }
    window.addEventListener(PLAY_BACK_EVENT, back)
    return () => window.removeEventListener(PLAY_BACK_EVENT, back)
  }, [open])
  const close = (then?: () => void) => { setOpen(false); then?.() }
  return <>
    <button type="button" className="play-guardian-corner" aria-label="보호자 메뉴" onClick={() => gate(() => setOpen(true))}><Settings2 aria-hidden /></button>
    {open && <div className="play-gate" role="dialog" aria-modal="true" aria-label="보호자 메뉴" onKeyDown={event => { if (event.key === 'Escape') setOpen(false) }}>
      <div className="play-gate-card">
        <h2><Settings2 aria-hidden /> 보호자 메뉴</h2>
        {app.child && <button type="button" className="kids-button play-guardian-item" onClick={() => close(app.changeChild)}><Users aria-hidden /> 다른 아이로 바꾸기</button>}
        <button type="button" className="kids-button play-guardian-item" onClick={() => close(app.signedOut)}><LogOut aria-hidden /> 로그아웃</button>
        <WeeklyNudgeToggle />
        <p className="play-guardian-version">앱 버전 {app.appVersion}{app.config ? ` · API ${app.config.api}` : ''}</p>
        <button type="button" className="kids-button" onClick={() => setOpen(false)} aria-label="닫기"><X aria-hidden /></button>
      </div>
    </div>}
  </>
}

/** 앱을 이만큼 넘게 덮어 두었다 다시 열면 화면 데이터를 새로 받는다. */
export const STALE_AFTER_MS = 10 * 60 * 1000

/** 스냅샷 한 개 받기: 로딩(모루) · 실패(다시 하기) · 로그인 만료(로그인 화면으로). */
export function usePlaySnapshot<T>(load: () => Promise<T>, deps: unknown[]) {
  const app = usePlayApp()
  const [state, setState] = useState<{ status: 'loading' | 'error' | 'ok'; data?: T }>({ status: 'loading' })
  const generation = useRef(0)
  const reload = useCallback(async () => {
    const mine = ++generation.current
    setState(current => (current.status === 'ok' ? current : { status: 'loading' }))
    try {
      const data = await load()
      if (mine === generation.current) setState({ status: 'ok', data })
    } catch (error) {
      if (mine !== generation.current) return
      if (error instanceof PlayApiFailure && error.code === 'unauthorized') { app.signedOut(); return }
      setState({ status: 'error' })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { void reload() }, [reload])
  // 패드를 덮어 두었다가(다음 날 아침 등) 다시 열면 오늘 코스·별이 낡지 않게 조용히 새로 받는다.
  useEffect(() => {
    let hiddenAt: number | null = null
    const visibility = () => {
      if (document.visibilityState === 'hidden') { hiddenAt = performance.now(); return }
      if (hiddenAt !== null && performance.now() - hiddenAt > STALE_AFTER_MS) void reload()
      hiddenAt = null
    }
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [reload])
  return { ...state, reload }
}

// 여는 중 · 연결 끊김 · 새 버전 화면은 아이가 혼자 보는 화면이다 — 보이는 글·화면 읽기 이름은 영어만(R9).
// 보호자 로그인·보호자 메뉴(어른 확인 뒤)·주간 알림 단추는 보호자 화면이라 한국어를 쓴다.
export function PlayAppSplash() {
  return <main className="kids-world play-app-screen" aria-busy="true" aria-label="Opening everyEn Play" lang="en"><Moru mood="welcome" className="play-app-moru" /><p className="play-app-dots" aria-hidden><i /><i /><i /></p></main>
}

export function PlayAppOffline({ onRetry }: { onRetry: () => void }) {
  return <main className="kids-world play-app-screen" aria-label="No connection" lang="en">
    <Moru mood="wonder" className="play-app-moru" />
    <h1 className="play-app-title"><CloudOff aria-hidden /> Oops! The bridge to the island is down.</h1>
    <button type="button" className="kids-button play-app-big" onClick={onRetry} aria-label="Try again"><RotateCcw size={56} aria-hidden /></button>
  </main>
}

export function PlayAppUpdate({ storeUrl }: { storeUrl?: string }) {
  return <main className="kids-world play-app-screen" aria-label="New version" lang="en">
    <Moru mood="happy" className="play-app-moru" />
    <h1 className="play-app-title">A new island map is here!</h1>
    <p className="play-app-note">Ask a grown-up to update the app.</p>
    {storeUrl && <a className="kids-button play-app-big" href={storeUrl} aria-label="Get the new version"><Download size={56} aria-hidden /></a>}
  </main>
}

const SIGN_IN_ERROR: Record<Exclude<SignInResult, 'ok'>, string> = { wrong: '이메일이나 비밀번호를 다시 확인해 주세요.', offline: '연결이 불안정해요. 잠시 뒤 다시 시도해 주세요.' }

/** 보호자 로그인(아이가 아니라 어른이 하는 화면 — 글자 입력은 보호자 몫). */
export function PlayAppLogin({ onSignIn }: { onSignIn: (email: string, password: string) => Promise<SignInResult> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    setBusy(true); setError('')
    const result = await onSignIn(String(form.get('email') ?? ''), String(form.get('password') ?? ''))
    setBusy(false)
    if (result !== 'ok') setError(SIGN_IN_ERROR[result])
  }
  return <main className="kids-world play-app-screen" aria-label="보호자 로그인">
    <Moru mood="welcome" className="play-app-moru play-app-moru-small" />
    <form className="play-app-login" onSubmit={event => void submit(event)}>
      <h1 className="play-app-title"><KeyRound aria-hidden /> 보호자 로그인</h1>
      <label>이메일<input name="email" type="email" autoComplete="username" inputMode="email" required /></label>
      <label>비밀번호<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="kids-button" disabled={busy}>{busy ? '확인하는 중…' : '들어가기'}</button>
    </form>
  </main>
}

/** 주간 성장 알림(패드 앱만): 기기 안 예약 알림을 켜고 끈다. 드라이버가 없으면(웹) 숨는다. */
export function WeeklyNudgeToggle() {
  const [state, setState] = useState<'hidden' | 'off' | 'on' | 'denied' | 'busy'>('hidden')
  useEffect(() => {
    let alive = true
    const driver = weeklyNudgeDriver()
    if (driver) void driver.isOn().then(on => { if (alive) setState(on ? 'on' : 'off') }).catch(() => {})
    return () => { alive = false }
  }, [])
  if (state === 'hidden') return null
  async function toggle() {
    const driver = weeklyNudgeDriver()
    if (!driver || state === 'busy') return
    const was = state
    setState('busy')
    try {
      if (was === 'on') { await driver.turnOff(); setState('off') }
      else setState(await driver.turnOn())
    } catch { setState(was) }
  }
  return <>
    <button type="button" className="kids-button play-guardian-item" aria-pressed={state === 'on'} disabled={state === 'busy'} onClick={() => void toggle()}>
      <BellRing aria-hidden /> {state === 'on' ? '주간 성장 알림 끄기' : '주간 성장 알림 켜기(월요일 아침)'}
    </button>
    {state === 'denied' && <p role="status" className="play-guardian-version">기기 설정에서 알림을 허용하면 켤 수 있어요.</p>}
  </>
}
