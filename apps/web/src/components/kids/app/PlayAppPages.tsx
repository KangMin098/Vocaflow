// apps/web/src/components/kids/app/PlayAppPages.tsx
'use client'
// 패드 앱의 네 화면: 웹 라우트(/everyen/play · /course · /assessment · /complete)와 같은 경로에 놓인다.
// 화면 컴포넌트는 웹과 같고, 데이터만 HTTP 스냅샷 + 포트로 받는다. 「새로고침」은 스냅샷을 다시 받는 것이다.
import { Suspense, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { PlayHomeView } from '../PlayHomeView'
import { PlayCourseView } from '../PlayCourseView'
import { PlayCompleteView } from '../PlayCompleteView'
import { PlayAssessmentRoute } from '../PlayAssessmentRoute'
import { PlayNavProvider } from '@/lib/play-port/nav'
import { PLAY_APP_PATH } from '@/lib/brand'
import { PlayAppOffline, PlayAppSplash, usePlayApp, usePlaySnapshot } from './PlayApp'
import { appMedia as media } from '@/lib/play-port/media'

/** 화면은 바로 그리고, 보호자 인증이 필요한 그림·소리는 받아지는 대로 바꿔 끼운다. */
function useAppMedia<T>(data: T | undefined): T | undefined {
  const [resolved, setResolved] = useState<{ from: T; to: T } | null>(null)
  useEffect(() => {
    if (data === undefined) return
    let alive = true
    void media.resolve(data).then(to => { if (alive) setResolved({ from: data, to }) })
    return () => { alive = false }
  }, [data])
  return resolved && resolved.from === data ? resolved.to : data
}

function useNav(reload: () => Promise<void> | void) {
  const router = useRouter()
  return useMemo(() => ({ refresh: () => void reload(), push: (href: string) => router.push(href) }), [reload, router])
}

export function PlayAppHome() {
  const app = usePlayApp()
  const snapshot = usePlaySnapshot(() => app.http.home(), [app.http, app.child])
  const nav = useNav(snapshot.reload)
  const data = useAppMedia(snapshot.data)
  const budget = snapshot.data?.mode === 'curriculum' ? snapshot.data.rewards?.timeBudget ?? null : null
  useEffect(() => { app.setBudget(budget) }, [app, budget])
  if (snapshot.status === 'error') return <PlayAppOffline onRetry={() => void snapshot.reload()} />
  if (!data) return <PlayAppSplash />
  return <PlayNavProvider value={nav}><PlayHomeView data={data} port={app.port} /></PlayNavProvider>
}

export function PlayAppCourse() {
  const app = usePlayApp()
  const snapshot = usePlaySnapshot(() => app.http.course(), [app.http, app.child])
  const nav = useNav(snapshot.reload)
  const data = snapshot.data
  useEffect(() => { if (data?.view === 'redirect') nav.push(data.to) }, [data, nav])
  if (snapshot.status === 'error') return <PlayAppOffline onRetry={() => void snapshot.reload()} />
  if (!data || data.view === 'redirect') return <PlayAppSplash />
  return <PlayNavProvider value={nav}><PlayCourseView key={'key' in data ? data.key : null} data={data} port={app.port} /></PlayNavProvider>
}

export function PlayAppComplete() {
  const app = usePlayApp()
  const snapshot = usePlaySnapshot(() => app.http.complete(), [app.http, app.child])
  const nav = useNav(snapshot.reload)
  if (snapshot.status === 'error') return <PlayAppOffline onRetry={() => void snapshot.reload()} />
  if (!snapshot.data) return <PlayAppSplash />
  return <PlayNavProvider value={nav}><PlayCompleteView data={snapshot.data} port={app.port} /></PlayNavProvider>
}

function AssessmentInner() {
  const app = usePlayApp()
  const params = useSearchParams()
  const kind = params.get('kind') === 'promotion' ? 'promotion' : 'placement'
  const level = params.get('level') ?? undefined
  const child = app.child
  const snapshot = usePlaySnapshot(async () => (child ? await app.port.loadAssessment(child, kind, level) : null), [app.port, child, kind, level])
  const nav = useNav(snapshot.reload)
  const missing = snapshot.status === 'ok' && !snapshot.data
  useEffect(() => { if (!child || missing) nav.push(PLAY_APP_PATH) }, [child, missing, nav])
  if (snapshot.status === 'error') return <PlayAppOffline onRetry={() => void snapshot.reload()} />
  if (!child || !snapshot.data) return <PlayAppSplash />
  const assessment = snapshot.data
  return <PlayNavProvider value={nav}><PlayAssessmentRoute key={`${child}:${assessment.id}`} childId={child} assessment={assessment} onSubmit={app.port.submitAssessment.bind(null, child)} /></PlayNavProvider>
}

/** 진단은 주소의 kind·level 을 읽으므로 Suspense 안에서 그린다(정적 내보내기 규칙). */
export function PlayAppAssessment() {
  return <Suspense fallback={<PlayAppSplash />}><AssessmentInner /></Suspense>
}
