// apps/play/lib/session.ts
// 셸이 시작할 때 한 번: 보호자 세션(네이티브는 Keychain/Keystore · 브라우저는 웹뷰 저장소)과 네이티브 진동 연결.
import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { createPlayAppSession, type PlayAppSession, type PlaySessionStorage } from '@/lib/play-port/app-session'
import { configureHaptics } from '@/lib/play-device/haptics'
import { secureSessionStorage } from './native'

const webStorage: PlaySessionStorage = {
  getItem: key => { try { return localStorage.getItem(key) } catch { return null } },
  setItem: (key, value) => { try { localStorage.setItem(key, value) } catch { /* 저장 불가 — 다음 실행에 다시 로그인 */ } },
  removeItem: key => { try { localStorage.removeItem(key) } catch { /* noop */ } },
}

let session: PlayAppSession | null = null
/** 브라우저(앱 웹뷰)에서 처음 부를 때 만든다 — 정적 내보내기(서버 렌더) 중에는 만들지 않는다. */
export function playSession(): PlayAppSession {
  session ??= createPlayAppSession({ url: process.env.PLAY_SUPABASE_URL ?? '', anonKey: process.env.PLAY_SUPABASE_ANON_KEY ?? '', storage: secureSessionStorage(webStorage) })
  return session
}

export const PLAY_API_BASE = process.env.NEXT_PUBLIC_PLAY_API_BASE ?? ''
export const PLAY_APP_VERSION = process.env.NEXT_PUBLIC_PLAY_APP_VERSION ?? '0.1.0'

/** 네이티브 앱이면 진동 무늬를 Capacitor Haptics 로 낸다(웹뷰의 navigator.vibrate 는 iPad 에서 동작하지 않는다). */
export function connectNativeHaptics(): void {
  if (!Capacitor.isNativePlatform()) return
  configureHaptics(pattern => {
    // 무늬의 울림 칸마다 한 번 톡. 긴 울림은 더 단단한 톡으로.
    let at = 0
    pattern.forEach((ms, index) => {
      if (index % 2 === 0) window.setTimeout(() => { void Haptics.impact({ style: ms >= 25 ? ImpactStyle.Medium : ImpactStyle.Light }).catch(() => {}) }, at)
      at += ms
    })
  })
}
