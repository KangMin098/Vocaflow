// apps/play/lib/Shell.tsx
'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { PlayAppSplash } from '@/components/kids/app/PlayApp'
import { PlayAppProvider } from '@/components/kids/app/PlayApp'
import { connectBackButton, connectOnDeviceSpeech, connectWeeklyNudge, enterImmersive, openExternal, pauseMediaWhenHidden } from './native'
import { connectNativeHaptics, PLAY_API_BASE, PLAY_APP_VERSION, playSession } from './session'

export function Shell({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<ReturnType<typeof playSession> | null>(null)
  useEffect(() => { connectNativeHaptics(); connectOnDeviceSpeech(); connectWeeklyNudge(); enterImmersive(); setSession(playSession()); const off = [connectBackButton(), pauseMediaWhenHidden()]; return () => off.forEach(stop => stop()) }, [])
  // 정적 HTML 에는 여는 화면만 담기고, 앱이 켜지면 세션을 만들어 시작한다.
  if (!session) return <div className="kids-root"><PlayAppSplash /></div>
  return <PlayAppProvider session={session} baseUrl={PLAY_API_BASE} appVersion={PLAY_APP_VERSION} openExternal={openExternal}>{children}</PlayAppProvider>
}
