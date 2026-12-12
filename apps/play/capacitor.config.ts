// apps/play/capacitor.config.ts
// 앱 안에 정적 셸(out/)을 담는다 — 웹 주소를 띄우는 껍데기가 아니다(심사 4.2 · 오프라인 대응).
// 서버 주소는 빌드 때 PLAY_API_BASE 로 넣는다(개발: Android 에뮬레이터 → 10.0.2.2:3000).
import type { CapacitorConfig } from '@capacitor/cli'

// 개발 빌드만: 에뮬레이터가 로컬 http 개발 서버(10.0.2.2:3000)를 부를 수 있게 한다. 출시(PLAY_RELEASE=1)는 https 만.
const dev = process.env.PLAY_RELEASE !== '1'

const config: CapacitorConfig = {
  appId: 'com.everyen.play',
  appName: 'everyEn Play',
  webDir: 'out',
  backgroundColor: '#a5e4e3',
  ios: { contentInset: 'never', limitsNavigationsToAppBoundDomains: true },
  android: { allowMixedContent: dev, webContentsDebuggingEnabled: dev },
  ...(dev ? { server: { cleartext: true } } : {}),
  plugins: { Haptics: {} },
}

export default config
