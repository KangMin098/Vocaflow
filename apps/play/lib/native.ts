// apps/play/lib/native.ts
// 네이티브 앱에서만: 안드로이드 뒤로 가기 · 전체 화면 · 외부 링크(인앱 브라우저) · 보호자 세션 보관소(Keychain/Keystore).
// 웹뷰(브라우저로 연 정적 셸)에서는 모두 아무것도 하지 않거나 웹 대체로 동작한다.
import { Capacitor, registerPlugin } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { StatusBar } from '@capacitor/status-bar'
import { SecureStorage } from '@aparajita/capacitor-secure-storage'
import type { PlaySessionStorage } from '@/lib/play-port/app-session'
import { PLAY_APP_PATH } from '@/lib/brand'
import { PLAY_BACK_EVENT } from '@/components/kids/app/ParentalGate'
import { configureSpeech } from '@/lib/play-device/speech'
import { LocalNotifications } from '@capacitor/local-notifications'
import { configureWeeklyNudge, WEEKLY_NUDGE } from '@/lib/play-device/weekly-nudge'

export const isNative = () => Capacitor.isNativePlatform()

/** 뒤로 가기: 화면 기록이 있으면 한 칸 뒤로, 놀이 첫 화면이면 앱을 내린다(아이가 실수로 앱을 꺼 버리지 않게 종료 대신 최소화). */
export function connectBackButton(): () => void {
  if (Capacitor.getPlatform() !== 'android') return () => {}
  const handle = App.addListener('backButton', ({ canGoBack }) => {
    // 열린 창(보호자 확인·보호자 메뉴)이 있으면 그것만 닫는다.
    if (!window.dispatchEvent(new Event(PLAY_BACK_EVENT, { cancelable: true }))) return
    const home = location.pathname.replace(/\/$/, '') === PLAY_APP_PATH || location.pathname === '/'
    if (canGoBack && !home) history.back()
    else void App.minimizeApp()
  })
  return () => { void handle.then(h => h.remove()) }
}

/** 놀이 화면은 상태 표시줄 없이 꽉 차게(시계·알림이 아이 시선을 뺏지 않게). */
export function enterImmersive(): void {
  if (!isNative()) return
  void StatusBar.hide().catch(() => {})
  if (Capacitor.getPlatform() === 'android') void StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {})
}

/** 보호자 관문을 지난 외부 링크: 앱 안 브라우저 시트로 연다(닫으면 그대로 놀이로 돌아온다). */
export function openExternal(url: string): void {
  if (isNative()) { void Browser.open({ url }).catch(() => {}); return }
  window.open(url, '_blank', 'noopener,noreferrer')
}

/** iOS Keychain · Android Keystore 에 보호자 세션을 둔다. 웹뷰 localStorage 에 있던 이전(P3) 세션은 한 번 옮기고 지운다. */
export function secureSessionStorage(fallback: PlaySessionStorage): PlaySessionStorage {
  if (!isNative()) return fallback
  // 접두어가 정해지기 전에 읽고 쓰면 다른 칸에 토큰이 남는다 — 모든 호출이 먼저 기다린다.
  const ready = SecureStorage.setKeyPrefix('everyen-play.').catch(() => {})
  return {
    getItem: async key => {
      await ready
      let legacy: string | null = null
      try {
        const stored = await SecureStorage.getItem(key)
        if (stored !== null) return stored
        legacy = await fallback.getItem(key)
        if (legacy !== null) { await SecureStorage.setItem(key, legacy); await fallback.removeItem(key) }
        return legacy
      } catch { return legacy } // 옮기기 실패: 이번 실행은 이전 세션을 그대로 쓴다
    },
    setItem: async (key, value) => { await ready; try { await SecureStorage.setItem(key, value) } catch { /* 저장 불가 — 다음 실행에 다시 로그인 */ } },
    removeItem: async key => { await ready; try { await SecureStorage.removeItem(key) } catch { /* noop */ } await fallback.removeItem(key) },
  }
}

/** 앱이 뒤로 가면(홈 버튼·화면 끔) 이야기 소리·말하기를 멈춘다 — 덮어 둔 패드에서 소리가 계속 나지 않게. */
export function pauseMediaWhenHidden(): () => void {
  if (!isNative()) return () => {}
  const handle = App.addListener('pause', () => {
    document.querySelectorAll<HTMLMediaElement>('audio, video').forEach(media => { try { media.pause() } catch { /* noop */ } })
    try { window.speechSynthesis?.cancel() } catch { /* noop */ }
  })
  return () => { void handle.then(h => h.remove()) }
}

interface OnDeviceSpeech {
  available: () => Promise<{ available: boolean }>
  listen: (options: { language: string; maxResults: number }) => Promise<{ heard: string[] }>
  stop: () => Promise<void>
}

/** 따라 말하기 「알아듣기」: 앱 안 플러그인(OnDeviceSpeechPlugin.java)이 기기 안 인식기만 쓴다. iPad 는 Mac 확보 뒤 같은 모양으로. */
export function connectOnDeviceSpeech(): void {
  if (Capacitor.getPlatform() !== 'android') return
  const plugin = registerPlugin<OnDeviceSpeech>('OnDeviceSpeech')
  configureSpeech({
    available: async () => { try { return (await plugin.available()).available } catch { return false } },
    listen: async language => (await plugin.listen({ language, maxResults: 5 })).heard,
    stop: async () => { await plugin.stop().catch(() => {}) },
  })
}

/** 주간 성장 알림: 매주 월요일 아침 기기 안 예약 알림(서버 푸시 아님 · 아이 이름·기록 없음). 권한은 보호자가 켤 때만 묻는다. */
export function connectWeeklyNudge(): void {
  if (!Capacitor.isNativePlatform()) return
  configureWeeklyNudge({
    isOn: async () => (await LocalNotifications.getPending()).notifications.some(item => item.id === WEEKLY_NUDGE.id),
    turnOn: async () => {
      const permission = await LocalNotifications.requestPermissions()
      if (permission.display !== 'granted') return 'denied'
      await LocalNotifications.cancel({ notifications: [{ id: WEEKLY_NUDGE.id }] }).catch(() => {})
      await LocalNotifications.schedule({ notifications: [{
        id: WEEKLY_NUDGE.id, title: WEEKLY_NUDGE.title, body: WEEKLY_NUDGE.body,
        schedule: { on: { weekday: WEEKLY_NUDGE.weekday, hour: WEEKLY_NUDGE.hour, minute: WEEKLY_NUDGE.minute }, allowWhileIdle: true },
      }] })
      return 'on'
    },
    turnOff: async () => { await LocalNotifications.cancel({ notifications: [{ id: WEEKLY_NUDGE.id }] }) },
  })
}
