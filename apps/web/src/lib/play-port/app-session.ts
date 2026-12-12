// apps/web/src/lib/play-port/app-session.ts
// 패드 앱의 보호자 세션과 고른 아이. 웹은 쿠키를 쓰므로 이 모듈을 쓰지 않는다.
// 세션 보관소는 갈아끼운다: P3 는 웹뷰 localStorage, P4 는 iOS Keychain / Android Keystore 어댑터(같은 모양).
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export interface PlaySessionStorage {
  getItem: (key: string) => string | null | Promise<string | null>
  setItem: (key: string, value: string) => void | Promise<void>
  removeItem: (key: string) => void | Promise<void>
}

export const PLAY_APP_SESSION_KEY = 'everyen-play-guardian'
export const PLAY_APP_CHILD_KEY = 'everyen-play-app-child'

export type SignInResult = 'ok' | 'wrong' | 'offline'

export interface PlayAppSession {
  /** 지금 보호자 세션 토큰(만료가 가까우면 Supabase 가 새로 받아 둔다). 없으면 null. */
  token: () => Promise<string | null>
  signIn: (email: string, password: string) => Promise<SignInResult>
  signOut: () => Promise<void>
  onChange: (listener: (signedIn: boolean) => void) => () => void
}

/** 주소·키 없이 빌드된 앱: 로그인할 수 없음을 「연결 불가」로 알린다(앱이 멈추지 않는다). */
const unconfigured: PlayAppSession = { token: async () => null, signIn: async () => 'offline', signOut: async () => {}, onChange: () => () => {} }

export function createPlayAppSession(options: { url: string; anonKey: string; storage: PlaySessionStorage; client?: SupabaseClient }): PlayAppSession {
  if (!options.client && (!options.url || !options.anonKey)) return unconfigured
  const client = options.client ?? createClient(options.url, options.anonKey, {
    auth: { storage: options.storage, storageKey: PLAY_APP_SESSION_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  })
  return {
    token: async () => (await client.auth.getSession()).data.session?.access_token ?? null,
    signIn: async (email, password) => {
      try {
        const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password })
        if (!error && data.session) return 'ok'
        return error && (error.status === undefined || error.status >= 500 || error.name === 'AuthRetryableFetchError') ? 'offline' : 'wrong'
      } catch { return 'offline' }
    },
    signOut: async () => { await client.auth.signOut({ scope: 'local' }).catch(() => {}) },
    onChange: listener => {
      const { data } = client.auth.onAuthStateChange((_event, session) => listener(!!session))
      return () => data.subscription.unsubscribe()
    },
  }
}

/** 고른 아이(기기에 보관 · 보호자 소유 여부는 서버가 매번 다시 확인한다). */
export function readAppChild(): string | null {
  try { return localStorage.getItem(PLAY_APP_CHILD_KEY) } catch { return null }
}

export function writeAppChild(childId: string | null): void {
  try { if (childId) localStorage.setItem(PLAY_APP_CHILD_KEY, childId); else localStorage.removeItem(PLAY_APP_CHILD_KEY) } catch { /* 저장 못 해도 이번 실행에서는 고른 아이를 쓴다 */ }
}
