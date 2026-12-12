// apps/web/src/lib/play-port/http.ts
// 패드 앱의 PlayPort: 같은 계약(PlayCommands)을 /api/play/v1 HTTP 로 부른다. 화면은 웹과 똑같이 이 포트를 받는다.
// 동작마다 멱등 키를 하나 만들고, 연결이 끊기면 같은 키로 한 번 더 보낸다 — 서버가 한 번만 처리하므로 별이 두 번 쌓이지 않는다.
import { PLAY_COMMAND_NAMES, type PlayCommands } from './contract'
import type { PlayAppConfig } from './config'
import type { PlayCompleteData } from './complete'
import type { PlayCourseData } from './course'
import type { PlayHomeData } from './home'
import { playFetch } from './endpoint'

export type PlayApiErrorCode = 'unauthorized' | 'bad_request' | 'unknown_command' | 'too_large' | 'idempotency_conflict' | 'failed' | 'unavailable' | 'offline'

/** 서버가 보낸 닫힌 오류 코드(아이 화면 문구는 앱이 정한다). */
export class PlayApiFailure extends Error {
  constructor(readonly code: PlayApiErrorCode, readonly retryable: boolean) { super(`play_api:${code}`) }
}

export interface HttpPortOptions {
  /** 지금 고른 아이(스냅샷이 이 아이 기준으로 그려진다). */
  childId: () => string | null
  appVersion?: string
  newKey?: () => string
  fetcher?: typeof playFetch
}

const randomKey = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`)

export function createHttpClient(options: HttpPortOptions) {
  const fetcher = options.fetcher ?? playFetch
  const headers = (extra: Record<string, string> = {}) => {
    const out: Record<string, string> = { ...extra }
    const child = options.childId()
    if (child) out['X-Play-Child'] = child
    if (options.appVersion) out['X-Play-App-Version'] = options.appVersion
    return out
  }
  async function send(path: string, init: RequestInit): Promise<unknown> {
    let response: Response
    try { response = await fetcher(path, init) } catch {
      try { response = await fetcher(path, init) } catch { throw new PlayApiFailure('offline', true) }
    }
    const body = await response.json().catch(() => null) as { data?: unknown; error?: { code?: PlayApiErrorCode; retryable?: boolean } } | null
    if (!response.ok) throw new PlayApiFailure(body?.error?.code ?? 'failed', body?.error?.retryable ?? false)
    return body?.data ?? null
  }
  const port = Object.fromEntries(PLAY_COMMAND_NAMES.map(name => [name, (...args: unknown[]) => {
    const key = (options.newKey ?? randomKey)()
    return send(`/api/play/v1/${name}`, { method: 'POST', headers: headers({ 'Content-Type': 'application/json', 'Idempotency-Key': key }), body: JSON.stringify({ args }) })
  }])) as unknown as PlayCommands
  return {
    port,
    home: () => send('/api/play/v1/home', { method: 'GET', headers: headers() }) as Promise<PlayHomeData>,
    course: () => send('/api/play/v1/course', { method: 'GET', headers: headers() }) as Promise<PlayCourseData>,
    complete: () => send('/api/play/v1/complete', { method: 'GET', headers: headers() }) as Promise<PlayCompleteData>,
    config: async (): Promise<PlayAppConfig> => {
      const response = await fetcher('/api/play/v1/config', { method: 'GET', headers: headers() })
      if (!response.ok) throw new PlayApiFailure('failed', true)
      return await response.json() as PlayAppConfig
    },
  }
}
