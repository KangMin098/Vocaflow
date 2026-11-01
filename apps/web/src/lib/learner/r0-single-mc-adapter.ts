// apps/web/src/lib/learner/r0-single-mc-adapter.ts
//
// R0 단일 객관식 — 화면(T-0366) ↔ 서버(T-0367) 모양 사상(T-0368). 클라이언트 안전: 정답 키 · 서버 목록을 import 하지 않는다.
//
// 사상(한 곳에서만, 테스트로 고정):
//   화면 결속 draftId · sourceId · excerptId · promptVersion · rubricRevision ↔ 서버 revisions.{draft, source, excerpt, prompt, rubric}
//   materialId 는 공개 서술에서 따로 실어 보낸다 — sourceId 를 materialId 로 쓰지 않는다.
//   attemptId ↔ attemptSessionId(UUID 검증) · chosen ↔ choice(1..5).
//   viewerContext 는 화면 낡음 방지 태그일 뿐이다 — 서버로 보내지 않는다(userId · 인증 · 자격 아님).
//
// 전송 전: 들어온 화면 결속 다섯 필드가 고정된 공개 서술과 하나라도 다르면 보내지 않고 보류.
// 응답: stored 는 자료 · 다섯 개정 · contentHash(저장 행) · 자격 개정 · 시도 · 첫 선택이 **모두** 서술 · 요청과 같을 때만
//   settled(met|unmet) 로 바꾼다. 값은 서버 영수증에서 옮기고 화면 결속을 덮어 되돌려 주지 않는다.
//   viewerContext 는 그 검사 뒤에만 붙인다(화면 낡음 확인용 — 서버 신원 증명이 아니다).
//   unconfirmed · unavailable · empty · 예외 → unknown(같은 시도 상태 읽기만, 새 제출 없음)
//   signed_out · invalid · blocked · conflict · mismatched · 모양 불일치 → hold(결과 아님)

/** T-0366 R0TaskBinding 과 같은 모양 */
export interface R0UiBinding {
  draftId: string
  sourceId: string
  excerptId: string
  promptVersion: string
  rubricRevision: string
  viewerContext: string
  attemptId: string
}

/** T-0366 R0SingleMcDisplayItem 과 같은 모양 */
export interface R0UiDisplayItem {
  draftId: string
  sourceId: string
  excerptId: string
  promptVersion: string
  rubricRevision: string
  passage: string
  stemKo: string
  choices: [string, string, string, string, string]
}

/** 서버가 만든 키 없는 공개 서술 중 사상에 쓰는 필드 */
export interface R0PublicDescriptorLike extends R0UiDisplayItem {
  materialId: string
  qualificationRevision: string
  contentHash: string
}

/** T-0367 요청 모양 */
export interface R0ServerSubmitRequest {
  attemptSessionId: string
  materialId: string
  revisions: { draft: string; source: string; excerpt: string; prompt: string; rubric: string }
  choice: 1 | 2 | 3 | 4 | 5
}

/** 주입 전송 — fetch · API 를 가정하지 않는다 */
export interface R0Transport {
  submit: (req: R0ServerSubmitRequest) => Promise<unknown>
  readStatus: (req: { attemptSessionId: string }) => Promise<unknown>
}

export type R0AdapterReply =
  | { status: 'settled'; draftId: string; sourceId: string; excerptId: string; promptVersion: string; rubricRevision: string; viewerContext: string; attemptId: string; chosen: number; result: 'met' | 'unmet' }
  | { status: 'unknown' }
  | { status: 'hold'; reason: R0HoldReason }

export type R0HoldReason = 'binding_mismatch' | 'invalid_request' | 'server_hold' | 'receipt_mismatch'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const UNKNOWN_STATUSES = new Set(['unconfirmed', 'unavailable', 'empty'])
const HOLD_STATUSES = new Set(['signed_out', 'invalid', 'blocked', 'conflict', 'mismatched'])

/** 공개 서술 → 화면 표시 문항(정답 · 해설 필드는 형식에 없다) */
export function toUiDisplayItem(d: R0PublicDescriptorLike): R0UiDisplayItem {
  return {
    draftId: d.draftId,
    sourceId: d.sourceId,
    excerptId: d.excerptId,
    promptVersion: d.promptVersion,
    rubricRevision: d.rubricRevision,
    passage: d.passage,
    stemKo: d.stemKo,
    choices: [...d.choices] as R0UiDisplayItem['choices'],
  }
}

/** 화면 결속 다섯 필드 ↔ 서버 개정 — 유일한 사상 */
export function uiToRevisions(b: Pick<R0UiBinding, 'draftId' | 'sourceId' | 'excerptId' | 'promptVersion' | 'rubricRevision'>): R0ServerSubmitRequest['revisions'] {
  return { draft: b.draftId, source: b.sourceId, excerpt: b.excerptId, prompt: b.promptVersion, rubric: b.rubricRevision }
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function pinned(d: R0PublicDescriptorLike, b: unknown): b is R0UiBinding {
  if (!isObj(b)) return false
  return (
    b.draftId === d.draftId &&
    b.sourceId === d.sourceId &&
    b.excerptId === d.excerptId &&
    b.promptVersion === d.promptVersion &&
    b.rubricRevision === d.rubricRevision &&
    typeof b.viewerContext === 'string' &&
    b.viewerContext.trim().length > 0 &&
    typeof b.attemptId === 'string'
  )
}

function validChoice(n: unknown): n is 1 | 2 | 3 | 4 | 5 {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5
}

/** 서버 결과(신뢰하지 않는 값) → 화면 영수증 */
export function mapServerReply(raw: unknown, d: R0PublicDescriptorLike, binding: R0UiBinding, chosen: number): R0AdapterReply {
  if (!isObj(raw) || typeof raw.status !== 'string') return { status: 'hold', reason: 'receipt_mismatch' }
  if (UNKNOWN_STATUSES.has(raw.status)) return { status: 'unknown' }
  if (HOLD_STATUSES.has(raw.status)) return { status: 'hold', reason: 'server_hold' }
  if (raw.status !== 'stored') return { status: 'hold', reason: 'receipt_mismatch' }
  const rc = raw.receipt
  if (!isObj(rc) || !isObj(rc.revisions)) return { status: 'hold', reason: 'receipt_mismatch' }
  const rev = rc.revisions
  const want = uiToRevisions(d)
  const ok =
    raw.contentHash === d.contentHash &&
    rc.materialId === d.materialId &&
    Object.keys(rev).length === 5 &&
    rev.draft === want.draft &&
    rev.source === want.source &&
    rev.excerpt === want.excerpt &&
    rev.prompt === want.prompt &&
    rev.rubric === want.rubric &&
    rc.qualificationRevision === d.qualificationRevision &&
    rc.attemptSessionId === binding.attemptId &&
    validChoice(rc.choice) &&
    rc.choice === chosen &&
    typeof rc.correct === 'boolean' &&
    rc.stored === true &&
    rc.phase === 'practice'
  if (!ok) return { status: 'hold', reason: 'receipt_mismatch' }
  return {
    status: 'settled',
    draftId: rev.draft as string,
    sourceId: rev.source as string,
    excerptId: rev.excerpt as string,
    promptVersion: rev.prompt as string,
    rubricRevision: rev.rubric as string,
    viewerContext: binding.viewerContext,
    attemptId: rc.attemptSessionId as string,
    chosen: rc.choice as number,
    result: rc.correct ? 'met' : 'unmet',
  }
}

/** 동기 throw 도 거부로 — 사슬 밖으로 새지 않게 */
async function call(f: () => Promise<unknown>): Promise<{ ok: true; v: unknown } | { ok: false }> {
  try {
    return { ok: true, v: await f() }
  } catch {
    return { ok: false }
  }
}

/**
 * T-0366 R0SingleMcAdapter 모양의 어댑터. 서술은 서버가 준 키 없는 고정값이고, 전송은 주입한다.
 * submit 은 첫 응답 한 번을 보내고, readStatus 는 **같은 시도 ID 하나만** 보내 상태를 읽는다(새 제출 없음).
 */
export function createR0McAdapter(d: R0PublicDescriptorLike, transport: R0Transport) {
  const prepare = (req: unknown): { binding: R0UiBinding; chosen: 1 | 2 | 3 | 4 | 5 } | R0AdapterReply => {
    if (!isObj(req)) return { status: 'hold', reason: 'invalid_request' }
    if (!pinned(d, req.binding)) return { status: 'hold', reason: 'binding_mismatch' }
    if (!UUID_RE.test(req.binding.attemptId) || !validChoice(req.chosen)) return { status: 'hold', reason: 'invalid_request' }
    return { binding: req.binding, chosen: req.chosen }
  }
  return {
    routed: true as const,
    async submit(req: { binding: R0UiBinding; chosen: number }): Promise<R0AdapterReply> {
      const p = prepare(req)
      if ('status' in p) return p
      const body: R0ServerSubmitRequest = {
        attemptSessionId: p.binding.attemptId,
        materialId: d.materialId,
        revisions: uiToRevisions(p.binding),
        choice: p.chosen,
      }
      const r = await call(() => transport.submit(body))
      return r.ok ? mapServerReply(r.v, d, p.binding, p.chosen) : { status: 'unknown' }
    },
    async readStatus(req: { binding: R0UiBinding; chosen: number }): Promise<R0AdapterReply> {
      const p = prepare(req)
      if ('status' in p) return p
      const r = await call(() => transport.readStatus({ attemptSessionId: p.binding.attemptId }))
      return r.ok ? mapServerReply(r.v, d, p.binding, p.chosen) : { status: 'unknown' }
    },
  }
}
