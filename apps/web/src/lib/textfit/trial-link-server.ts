// apps/web/src/lib/textfit/trial-link-server.ts
//
// `/api/fit/trial` 처리 — 고정 예시 체험 기록 · 계정 연결(T-0359). 계약 docs/r0/anon-account/CONTRACT.md §2.
//
// 검사 순서(어느 것이든 실패하면 저장소 · 특권 클라이언트를 만들지 않는다):
//   ① 서버 관문 FIT_TRIAL_LINK_ENABLED !== '0'(기본 켜짐)  ② 메서드 · 출처(Origin 정확 일치 · cross-site 거부)
//   ③ 레이트리밋(기존 TokenBucketLimiter)  ④ 쿠키: `__Host-` 이름만 읽고 같은 이름이 둘 이상이면 거부
//   ⑤ 본문: 닫힌 키 · 고정 itemId/sourceHash · choice 1..5 — 토큰 · 정오 · userId 는 받을 자리가 없다
//   ⑥ 인증이 필요한 연산은 세션 getUser 로만 주체를 정한다  ⑦ 그다음에만 makeStore()
//
// 비밀: 쿠키 값은 서버가 만든 32바이트 난수(base64url). 저장소에는 sha256 hex 만 넘긴다. 로그에 값 · 해시를 남기지 않는다.
// 실패는 닫힌 쪽으로: 저장소 오류는 503 store_unavailable — 저장 · 연결 성공 응답이나 새 쿠키를 주지 않는다.
import { createHash, randomBytes } from 'node:crypto'

import { TRIAL_EXCERPT_SHA256, TRIAL_EXPLANATION, TRIAL_ITEM_ID, TRIAL_KEY } from './reading-trial'
import { TokenBucketLimiter, clientKeyFromHeaders } from './rate-limit'
import {
  TRIAL_CHAIN_TTL_DAYS,
  TRIAL_HEAD_COOKIE,
  TRIAL_LINK_CONSENT_VERSION,
  TRIAL_LINK_ERROR_STATUS,
  TRIAL_LINK_MODULE,
  TRIAL_LINK_SCOPE,
  TRIAL_PENDING_COOKIE,
  TRIAL_PENDING_TTL_MINUTES,
  isTrialLinkServerEnabled,
  type TrialChoice,
  type TrialClaimResult,
  type TrialLinkErrorCode,
  type TrialLinkSummary,
  type TrialLinkedResultResponse,
  type TrialPrepareResult,
  type TrialRecordResult,
  type TrialWithdrawResult,
} from './trial-link-contract'
import { TrialStoreUnavailable, type StoreSummaryRow, type TrialLinkStore } from './trial-link-store'

export interface TrialLinkDeps {
  env: Record<string, string | undefined>
  /** 세션 주체 — 실패 · 비로그인은 null(닫힘) */
  getUserId: () => Promise<string | null>
  /** 관문 · 출처 · 쿠키 · 본문 · (필요 시) 인증 검사가 끝난 뒤에만 불린다 */
  makeStore: () => TrialLinkStore
  limiter: TokenBucketLimiter
  now: () => number
  randomSecret?: () => string
}

export const TRIAL_LINK_RATE_LIMIT = { capacity: 20, refillPerSecond: 0.2, idleTtlMs: 10 * 60_000, maxKeys: 5_000 }
const MAX_BODY_BYTES = 1024
const SECRET_RE = /^[A-Za-z0-9_-]{43}$/

export function newTrialSecret(): string {
  return randomBytes(32).toString('base64url')
}

export function hashTrialSecret(secret: string): string {
  return createHash('sha256').update(secret, 'utf8').digest('hex')
}

// ── 응답 · 쿠키 ────────────────────────────────────────────────────────
function cookieSet(name: string, value: string, maxAgeSec: number): string {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSec}`
}
function cookieClear(name: string): string {
  return `${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`
}

function json(body: unknown, status: number, cookies: string[] = []): Response {
  const headers = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' })
  for (const c of cookies) headers.append('set-cookie', c)
  return new Response(JSON.stringify(body), { status, headers })
}

function fail(code: TrialLinkErrorCode, cookies: string[] = []): Response {
  return json({ ok: false, code }, TRIAL_LINK_ERROR_STATUS[code], cookies)
}

// ── 쿠키 읽기 — 중복 이름은 주입 흔적 ─────────────────────────────────
type CookieRead = { ok: true; value: string | null } | { ok: false }

export function readHostCookie(header: string | null, name: string): CookieRead {
  if (!header) return { ok: true, value: null }
  const values: string[] = []
  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    if (part.slice(0, eq).trim() === name) values.push(part.slice(eq + 1).trim())
  }
  if (values.length > 1) return { ok: false }
  const v = values[0]
  // 형식이 다르면 우리가 발급한 값이 아니다 — 없는 것으로 본다
  return { ok: true, value: v && SECRET_RE.test(v) ? v : null }
}

// ── 출처 ───────────────────────────────────────────────────────────────
function originAllowed(req: Request, env: Record<string, string | undefined>): boolean {
  if (req.headers.get('sec-fetch-site') === 'cross-site') return false
  const origin = req.headers.get('origin')
  if (!origin) return req.method === 'GET'
  const allowed = new Set<string>()
  try {
    allowed.add(new URL(req.url).origin)
  } catch {
    /* 무시 */
  }
  const site = env['NEXT_PUBLIC_SITE_URL']
  if (site) {
    try {
      allowed.add(new URL(site).origin)
    } catch {
      /* 무시 */
    }
  }
  return allowed.has(origin)
}

// ── 본문 ───────────────────────────────────────────────────────────────
type Parsed =
  | { op: 'record'; choice: TrialChoice; goalSelected: boolean | null }
  | { op: 'prepare' }
  | { op: 'claim'; consentOk: boolean }
  | { op: 'decline' }
  | { op: 'abandon' }
  | { op: 'withdraw'; linkId: string }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function onlyKeys(o: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(o).every((k) => keys.includes(k))
}

export function parseTrialBody(raw: unknown): Parsed | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  switch (o.op) {
    case 'record': {
      if (!onlyKeys(o, ['op', 'itemId', 'sourceHash', 'choice', 'goalSelected'])) return null
      if (o.itemId !== TRIAL_ITEM_ID || o.sourceHash !== TRIAL_EXCERPT_SHA256) return null
      const c = o.choice
      if (typeof c !== 'number' || !Number.isInteger(c) || c < 1 || c > 5) return null
      if (o.goalSelected !== undefined && typeof o.goalSelected !== 'boolean') return null
      return { op: 'record', choice: c as TrialChoice, goalSelected: (o.goalSelected as boolean | undefined) ?? null }
    }
    case 'claim': {
      if (!onlyKeys(o, ['op', 'consent'])) return null
      const k = o.consent as Record<string, unknown> | undefined
      const consentOk =
        typeof k === 'object' &&
        k !== null &&
        onlyKeys(k, ['version', 'scope', 'accept']) &&
        k.version === TRIAL_LINK_CONSENT_VERSION &&
        k.scope === TRIAL_LINK_SCOPE &&
        k.accept === true
      return { op: 'claim', consentOk }
    }
    case 'withdraw':
      if (!onlyKeys(o, ['op', 'linkId'])) return null
      return typeof o.linkId === 'string' && UUID_RE.test(o.linkId) ? { op: 'withdraw', linkId: o.linkId } : null
    case 'prepare':
    case 'decline':
    case 'abandon':
      return onlyKeys(o, ['op']) ? { op: o.op } : null
    default:
      return null
  }
}

function answerKeyFor(correct: boolean): TrialRecordResult['answerKey'] {
  return correct ? { explanation_ko: TRIAL_EXPLANATION } : { answer: TRIAL_KEY as TrialChoice, explanation_ko: TRIAL_EXPLANATION }
}

const HEAD_MAX_AGE = TRIAL_CHAIN_TTL_DAYS * 86_400
const PENDING_MAX_AGE = TRIAL_PENDING_TTL_MINUTES * 60

/** 체인이 끝난(동결 · 닫힘 · 만료) 거부는 머리 쿠키를 지운다 */
const CHAIN_DEAD = new Set<TrialLinkErrorCode>(['chain_frozen', 'chain_closed', 'expired', 'no_chain'])

// ── 진입점 ─────────────────────────────────────────────────────────────
export async function handleTrialLink(req: Request, deps: TrialLinkDeps): Promise<Response> {
  // ① 관문 — 무엇보다 먼저. 저장소 · 세션 · 본문을 건드리지 않는다
  if (!isTrialLinkServerEnabled(deps.env)) return fail('gate_disabled')
  if (req.method !== 'POST' && req.method !== 'GET') return fail('bad_request')
  if (!originAllowed(req, deps.env)) return fail('bad_origin')
  if (!deps.limiter.take(clientKeyFromHeaders(req.headers), deps.now()).allowed) return fail('rate_limited')

  const cookieHeader = req.headers.get('cookie')
  const head = readHostCookie(cookieHeader, TRIAL_HEAD_COOKIE)
  const pending = readHostCookie(cookieHeader, TRIAL_PENDING_COOKIE)
  if (!head.ok || !pending.ok) return fail('duplicate_cookie')

  const secret = deps.randomSecret ?? newTrialSecret

  try {
    if (req.method === 'GET') {
      const userId = await safeUser(deps)
      if (!userId) return fail('unauthenticated')
      const r = await deps.makeStore().result({ userId })
      if (!r.ok) return fail(r.code)
      const body: TrialLinkedResultResponse = {
        ok: true,
        records: r.records.map((x) => ({
          recordId: x.record_id,
          linkId: x.link_id,
          itemId: TRIAL_ITEM_ID,
          choice: x.choice as TrialChoice,
          correct: x.correct,
          responseCount: x.response_count,
          firstAt: x.first_at,
          lastAt: x.last_at,
          linkedAt: x.linked_at,
          assistance: 'guided',
          consentVersion: x.consent_version,
        })),
      }
      return json(body, 200)
    }

    const declared = Number(req.headers.get('content-length') ?? '0')
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return fail('bad_request')
    const text = await req.text()
    if (text.length > MAX_BODY_BYTES) return fail('bad_request')
    let raw: unknown
    try {
      raw = JSON.parse(text)
    } catch {
      return fail('bad_request')
    }
    const body = parseTrialBody(raw)
    if (!body) return fail('bad_request')

    switch (body.op) {
      case 'record': {
        const correct = body.choice === TRIAL_KEY
        const store = deps.makeStore()
        const next = secret()
        let r = await store.record({
          headHash: head.value ? hashTrialSecret(head.value) : null,
          newHeadHash: hashTrialSecret(next),
          choice: body.choice,
          correct,
          goalSelected: body.goalSelected,
        })
        // 모르는 머리(우리 DB 에 없는 값) → 새 체인으로 시작
        if (!r.ok && r.code === 'no_chain' && head.value) {
          r = await store.record({
            headHash: null,
            newHeadHash: hashTrialSecret(next),
            choice: body.choice,
            correct,
            goalSelected: body.goalSelected,
          })
        }
        if (!r.ok) return fail(r.code, CHAIN_DEAD.has(r.code) ? [cookieClear(TRIAL_HEAD_COOKIE)] : [])
        const out: TrialRecordResult = {
          ok: true,
          recordId: r.record_id,
          recordedAt: r.recorded_at,
          version: 1,
          correct: r.correct,
          answerKey: answerKeyFor(r.correct),
          responseCount: r.response_count,
          assistance: 'guided',
        }
        return json(out, 200, [cookieSet(TRIAL_HEAD_COOKIE, next, HEAD_MAX_AGE)])
      }

      case 'prepare': {
        const userId = await safeUser(deps)
        if (!userId) return fail('unauthenticated')
        if (!pending.value && !head.value) return fail('no_chain')
        const store = deps.makeStore()
        // U01: 재진입 — 같은 소유자의 열린 대기 핸들이 있으면 그 요약(원래 만료)만 돌려준다. 회전 · 쿠키 변경 · 청구 없음.
        //   무효화된 머리로는 복구하지 않는다(머리 재사용은 체인 동결).
        if (pending.value) {
          const p = await store.pendingSummary({ pendingHash: hashTrialSecret(pending.value), userId })
          if (p.ok) return json({ ok: true, summary: toSummary(p) } satisfies TrialPrepareResult, 200)
          if (p.code !== 'pending_missing' && p.code !== 'expired') return fail(p.code)
          if (!head.value) return fail(p.code, [cookieClear(TRIAL_PENDING_COOKIE)])
        }
        if (!head.value) return fail('no_chain')
        const handle = secret()
        const r = await store.prepare({
          headHash: hashTrialSecret(head.value),
          userId,
          pendingHash: hashTrialSecret(handle),
        })
        if (!r.ok) return fail(r.code, CHAIN_DEAD.has(r.code) ? [cookieClear(TRIAL_HEAD_COOKIE)] : [])
        const out: TrialPrepareResult = { ok: true, summary: toSummary(r) }
        // 회전: 로그인 전 머리는 지우고 user 결속 대기 핸들만 남긴다(기록 이관 없음)
        return json(out, 200, [cookieClear(TRIAL_HEAD_COOKIE), cookieSet(TRIAL_PENDING_COOKIE, handle, PENDING_MAX_AGE)])
      }

      case 'claim': {
        const userId = await safeUser(deps)
        if (!userId) return fail('unauthenticated')
        if (!body.consentOk) return fail('consent_required')
        if (!pending.value) return fail('pending_missing')
        const r = await deps.makeStore().claim({
          pendingHash: hashTrialSecret(pending.value),
          userId,
          consentVersion: TRIAL_LINK_CONSENT_VERSION,
          consentScope: TRIAL_LINK_SCOPE,
        })
        if (!r.ok) {
          const drop = r.code === 'expired' || r.code === 'pending_missing' || r.code === 'chain_frozen'
          return fail(r.code, drop ? [cookieClear(TRIAL_PENDING_COOKIE)] : [])
        }
        const out: TrialClaimResult = {
          ok: true,
          status: 'linked',
          linkId: r.link_id,
          linkedAt: r.linked_at,
          recordId: r.record_id,
          replayed: r.replayed,
        }
        return json(out, 200, [cookieClear(TRIAL_PENDING_COOKIE)])
      }

      case 'decline': {
        const userId = await safeUser(deps)
        if (!userId) return fail('unauthenticated')
        if (!pending.value) return fail('pending_missing')
        const r = await deps.makeStore().decline({ pendingHash: hashTrialSecret(pending.value), userId })
        if (!r.ok) return fail(r.code, r.code === 'pending_missing' ? [cookieClear(TRIAL_PENDING_COOKIE)] : [])
        return json({ ok: true, status: 'declined' }, 200, [cookieClear(TRIAL_PENDING_COOKIE)])
      }

      case 'withdraw': {
        // 자기 연결만 비파괴 분리 — 쿠키는 건드리지 않는다
        const userId = await safeUser(deps)
        if (!userId) return fail('unauthenticated')
        const r = await deps.makeStore().withdraw({ linkId: body.linkId, userId })
        if (!r.ok) return fail(r.code)
        const out: TrialWithdrawResult = {
          ok: true,
          status: 'withdrawn',
          linkId: r.link_id,
          withdrawnAt: r.withdrawn_at,
          replayed: r.replayed,
        }
        return json(out, 200)
      }

      case 'abandon': {
        // F02: 이 브라우저의 연결 흐름 종료 — 성공하면 머리 · 대기 쿠키를 **둘 다** 지운다.
        //   남의 대기 핸들 · 원장 · 기록은 건드리지 않는다(decline · claim · withdraw 없음). 이미 계정에 연결된 기록도 그대로다.
        const exit = [cookieClear(TRIAL_HEAD_COOKIE), cookieClear(TRIAL_PENDING_COOKIE)]
        if (!head.value) return json({ ok: true, status: 'abandoned' }, 200, exit)
        const r = await deps.makeStore().abandon({ headHash: hashTrialSecret(head.value) })
        if (!r.ok && r.code !== 'no_chain') return fail(r.code, [cookieClear(TRIAL_HEAD_COOKIE)])
        return json({ ok: true, status: 'abandoned' }, 200, exit)
      }
    }
  } catch (e) {
    // 값 · 해시 · 쿠키를 로그에 남기지 않는다 — 함수 이름만
    console.warn('[fit-trial] 저장소 실패:', e instanceof TrialStoreUnavailable ? e.fn : 'unknown')
    return fail('store_unavailable')
  }
}

function toSummary(r: StoreSummaryRow): TrialLinkSummary {
  return {
    module: TRIAL_LINK_MODULE,
    itemId: TRIAL_ITEM_ID,
    recordCount: r.record_count > 0 ? 1 : 0,
    responseCount: r.response_count,
    firstAt: r.first_at,
    lastAt: r.last_at,
    latestCorrect: r.latest_correct,
    assistance: 'guided',
    consentVersion: TRIAL_LINK_CONSENT_VERSION,
    scope: TRIAL_LINK_SCOPE,
    pendingExpiresAt: r.pending_expires_at,
  }
}

async function safeUser(deps: TrialLinkDeps): Promise<string | null> {
  try {
    return await deps.getUserId()
  } catch {
    return null
  }
}
