// apps/web/src/lib/play-api/handler.ts
// /api/play/v1 의 공통 입구: Bearer 토큰 확인 → 요청 맥락 열기 → 동작/스냅샷 실행 → 닫힌 오류 코드.
// 이 API 는 Bearer 전용이다(쿠키를 받지 않는다 — 다른 사이트가 보호자 쿠키로 부르는 길을 막는다). 웹 Play 는 서버 액션을 그대로 쓴다.
// 동작 자체의 소유 확인(보호자 → 아이)·입력 검사는 기존 서버 액션이 하던 그대로 한다.
import 'server-only'
import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { PLAY_COMMAND_NAMES, type PlayCommandName, type PlayCommands } from '@/lib/play-port/contract'
import { runPlayRequest } from './context'
import { IDEMPOTENCY_KEY, IdempotencyConflict, playIdempotency } from './idempotency'

export type PlayApiError = 'unauthorized' | 'bad_request' | 'unknown_command' | 'too_large' | 'idempotency_conflict' | 'failed' | 'unavailable'
const STATUS: Record<PlayApiError, number> = { unauthorized: 401, bad_request: 400, unknown_command: 404, too_large: 413, idempotency_conflict: 409, failed: 500, unavailable: 503 }
const RETRYABLE: Record<PlayApiError, boolean> = { unauthorized: false, bad_request: false, unknown_command: false, too_large: false, idempotency_conflict: false, failed: false, unavailable: true }

/** 토큰이 거절됐다(로그아웃 사유). 그 밖의 확인 실패는 일시 장애(unavailable, 재시도)로 본다 — 장애 중에 앱이 보호자를 로그아웃시키지 않게. */
export class PlayAuthRejected extends Error { constructor() { super('play_auth_rejected') } }
const authFailure = (error: unknown): PlayApiError => (error instanceof PlayAuthRejected ? 'unauthorized' : 'unavailable')

const MAX_BYTES = 64 * 1024
const MAX_ARGS = 8
const BEARER = /^Bearer ([A-Za-z0-9._-]{20,4096})$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
// 기본은 iOS 셸 출처만. Android 셸 출처(Capacitor 기본 https://localhost)·개발 출처는 PLAY_APP_ORIGINS 로 명시한다 — `*`·일반 웹 출처는 넣지 않는다.
const DEFAULT_ORIGINS = 'capacitor://localhost'

/** 패드 앱 웹뷰 출처만 브라우저 교차 호출을 허락한다(쿠키는 받지 않으므로 credentials 없음). */
export function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin')
  const allowed = (process.env.PLAY_APP_ORIGINS ?? DEFAULT_ORIGINS).split(',').map(value => value.trim()).filter(Boolean)
  const base: Record<string, string> = { 'Cache-Control': 'no-store', Vary: 'Origin' }
  if (!origin || !allowed.includes(origin)) return base
  return { ...base, 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, Idempotency-Key, X-Play-Child, X-Play-App-Version, X-Play-Guardian-Grant', 'Access-Control-Max-Age': '600' }
}

export function preflight(request: Request): Response {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) })
}

export function fail(request: Request, code: PlayApiError): Response {
  return NextResponse.json({ error: { code, retryable: RETRYABLE[code] } }, { status: STATUS[code], headers: corsHeaders(request) })
}

function bearer(request: Request): string | null {
  return BEARER.exec(request.headers.get('authorization') ?? '')?.[1] ?? null
}

function childHeader(request: Request): string | null | false {
  const value = request.headers.get('x-play-child')
  if (value === null || value === '') return null
  return UUID.test(value) ? value : false
}

/** 보호자 재확인 권한 머리글 — 모양만 거른다(서명·만료는 쓰는 곳에서 확인). */
export function guardianGrantHeader(request: Request): string | null {
  const value = request.headers.get('x-play-guardian-grant')
  return value && /^[A-Za-z0-9._-]{20,200}$/.test(value) ? value : null
}

async function boundedText(request: Request): Promise<string> {
  const declared = request.headers.get('content-length')
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES)) throw new RangeError('too_large')
  const reader = request.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BYTES) { await reader.cancel(); throw new RangeError('too_large') }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

export interface PlayApiDeps {
  /** 맥락 안에서 토큰을 Supabase Auth 로 검증하고 보호자 id 를 돌려준다(실패면 던진다). */
  verify: () => Promise<string>
}

type Authorized = { token: string; childId: string | null; guardianGrant: string | null }
function authorize(request: Request): Authorized | PlayApiError {
  const token = bearer(request)
  if (!token) return 'unauthorized'
  const childId = childHeader(request)
  if (childId === false) return 'bad_request'
  return { token, childId, guardianGrant: guardianGrantHeader(request) }
}

/** GET 스냅샷(home · course): 토큰 확인 뒤 웹 페이지와 같은 로더를 부른다. */
export async function handleSnapshot(request: Request, deps: PlayApiDeps, load: () => Promise<unknown>): Promise<Response> {
  const auth = authorize(request)
  if (typeof auth === 'string') return fail(request, auth)
  return runPlayRequest(auth, async () => {
    try { await deps.verify() } catch (error) { return fail(request, authFailure(error)) }
    try { return NextResponse.json({ data: await load() }, { headers: corsHeaders(request) }) } catch { return fail(request, 'failed') }
  })
}

/** POST 동작: { args: [...] } → PlayCommands[name](...args). Idempotency-Key 가 있으면 한 번만 처리한다. */
export async function handleCommand(request: Request, name: string, commands: PlayCommands, deps: PlayApiDeps): Promise<Response> {
  if (!(PLAY_COMMAND_NAMES as readonly string[]).includes(name)) return fail(request, 'unknown_command')
  const auth = authorize(request)
  if (typeof auth === 'string') return fail(request, auth)
  const key = request.headers.get('idempotency-key')
  if (key !== null && !IDEMPOTENCY_KEY.test(key)) return fail(request, 'bad_request')
  let text: string
  try { text = await boundedText(request) } catch (error) { return fail(request, error instanceof RangeError ? 'too_large' : 'bad_request') }
  let args: unknown[]
  try {
    const body = JSON.parse(text) as { args?: unknown }
    if (!body || typeof body !== 'object' || !Array.isArray(body.args) || body.args.length > MAX_ARGS) return fail(request, 'bad_request')
    args = body.args
  } catch { return fail(request, 'bad_request') }
  return runPlayRequest(auth, async () => {
    let guardianId: string
    try { guardianId = await deps.verify() } catch (error) { return fail(request, authFailure(error)) }
    const command = commands[name as PlayCommandName] as unknown as (...input: unknown[]) => Promise<unknown>
    const work = () => command(...args)
    try {
      const fingerprint = createHash('sha256').update(text).digest('hex')
      const result = key ? await playIdempotency.run(guardianId, name, key, fingerprint, work) : await work()
      return NextResponse.json({ data: result ?? null }, { headers: corsHeaders(request) })
    } catch (error) {
      return fail(request, error instanceof IdempotencyConflict ? 'idempotency_conflict' : 'failed')
    }
  })
}

/** 앱 버전 비교(major.minor.patch). 읽지 못하면 가장 낮은 버전으로 본다. */
export function versionBelow(version: string | null, minimum: string): boolean {
  const parse = (value: string | null) => (/^\d+\.\d+\.\d+$/.test(value ?? '') ? value!.split('.').map(Number) : [0, 0, 0])
  const [a, b] = [parse(version), parse(minimum)]
  for (let index = 0; index < 3; index++) if (a[index] !== b[index]) return a[index] < b[index]
  return false
}
