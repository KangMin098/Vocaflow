// apps/web/src/lib/play-port/endpoint.ts
/**
 * Play 화면이 서버 주소를 직접 부르는 유일한 입구. 웹은 같은 출처·쿠키 그대로,
 * 패드 앱 셸은 시작할 때 configurePlayEndpoint 로 서버 주소와 보호자 세션 토큰 공급자를 꽂는다.
 */
type Endpoint = { baseUrl: string; token?: () => Promise<string | null> }
let endpoint: Endpoint = { baseUrl: '' }

export function configurePlayEndpoint(next: Endpoint): void { endpoint = next; guardianGrant = null }

/** 패드 앱만 — 보호자 재확인 권한(서버가 서명한 10분 토큰)을 메모리에만 들고 X-Play-Guardian-Grant 로 보낸다. 웹은 httpOnly 쿠키라 쓰지 않는다. */
let guardianGrant: string | null = null
export function setPlayGuardianGrant(token: string | null): void { guardianGrant = endpoint.baseUrl ? token : null }

export function playUrl(path: string): string {
  if (!path.startsWith('/')) throw new Error('Play endpoint paths start with /')
  return `${endpoint.baseUrl}${path}`
}

/** 웹: 같은 출처 쿠키. 앱: Authorization: Bearer(세션 토큰), 쿠키 없음. */
export async function playFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = endpoint.token ? await endpoint.token() : null
  const headers = new Headers(init.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (token && guardianGrant) headers.set('X-Play-Guardian-Grant', guardianGrant)
  return fetch(playUrl(path), { ...init, headers, credentials: endpoint.baseUrl ? 'omit' : 'same-origin' })
}
