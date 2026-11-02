// scripts/qa/r0-past-feedback-model/model.mjs
//
// PROPOSED — legacy.dcp.past-feedback/1 순수 모델(타입·파서·읽기 결과 판정). 저장소·라우트·SQL·채점 엔진이 아니다.
// 운영 RLS · 원자적 SQL · 실제 과거 기록 복구의 증거가 아니다. 실제 저장·화면은 하나의 검토된 DB/RPC 계약 뒤에 온다.
// r0.single-mc.receipt/1(T-0367..0376) 저장소와는 다른 이름공간이며 그것을 복사·대체·사용하지 않는다.
//
// 원칙
// - 기존 attempt UUID 하나에 묶인 "그 채점 때 실제로 제시·제출·반환된 것"만 담는다. 지금 값으로 소급 채우지 않는다(no backfill).
// - 답 공개는 returned_at_grade | not_returned. 없던 해설·검수 근거는 끝까지 없다.
// - 개정 식별자는 불투명 참조다 — 작은 답 영역의 공개 해시(16진 다이제스트)는 거부한다.
// - 읽기 결과는 닫힌 7종: ready · legacy_summary · withheld · not_found · signed_out · unavailable · invalid.
// - 주인·권리 확인이 내용 투영보다 먼저다. 읽기는 채점·시도 삽입·FSRS 갱신을 하지 않는다(쓰기 함수 없음).
// - 클라이언트는 attemptId 만 넘긴다 — 주인·내용·채점은 권위가 없다. "가장 최근 시도" 추측은 없다.
// - 브라우저 표시 여부 · 숙달 · 독립 수행 추론을 저장하지 않는다(허용 키 밖은 invalid).

/** @typedef {'title'|'topic'|'blank'|'content_match'} PastFeedbackScope */
/** @typedef {'ready'|'legacy_summary'|'withheld'|'not_found'|'signed_out'|'unavailable'|'invalid'} PastFeedbackOutcome */
/**
 * @typedef {{ kind: 'returned_at_grade', answerIndex: number, explanation?: string } | { kind: 'not_returned' }} AnswerDisclosure
 * @typedef {{
 *   schema: 'legacy.dcp.past-feedback/1', capture: 'captured', scope: PastFeedbackScope,
 *   attemptId: string, respondedAt: string, itemId: string, articleId: string,
 *   revisions: { material: string, presentation: string, feedback: string },
 *   presented: { passage: string, stem: string, choices: string[] },
 *   submittedChoice: number,
 *   feedback: { correct: boolean, answer: AnswerDisclosure },
 * }} PastFeedbackReceipt
 */

export const SCHEMA = 'legacy.dcp.past-feedback/1'
export const MODEL_STATUS = 'PROPOSED'
export const SCOPES = Object.freeze(['title', 'topic', 'blank', 'content_match'])
export const OUTCOMES = Object.freeze(['ready', 'legacy_summary', 'withheld', 'not_found', 'signed_out', 'unavailable', 'invalid'])

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/
const REV = /^rev_[A-Za-z0-9]{12,40}$/
const HEX_DIGEST = /[0-9a-f]{32,}/i
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const keysExactly = (o, required, optional = []) =>
  Object.keys(o).every((k) => required.includes(k) || optional.includes(k)) && required.every((k) => k in o)
const str = (v) => typeof v === 'string' && v.trim().length > 0

/** 불투명 개정 참조인가 — 형식이 맞고, 16진 다이제스트(공개 해시)를 품지 않는다. */
export function isOpaqueRevision(v) {
  return typeof v === 'string' && REV.test(v) && !HEX_DIGEST.test(v.slice(4))
}

/** @returns {{ ok: true, receipt: PastFeedbackReceipt } | { ok: false, reason: string }} */
export function parseReceipt(raw) {
  const no = (reason) => ({ ok: false, reason })
  if (!isObj(raw)) return no('not_object')
  if (!keysExactly(raw, ['schema', 'capture', 'scope', 'attemptId', 'respondedAt', 'itemId', 'articleId', 'revisions', 'presented', 'submittedChoice', 'feedback'])) return no('keys')
  if (raw.schema !== SCHEMA) return no('schema')
  if (raw.capture !== 'captured') return no('capture')
  if (!SCOPES.includes(raw.scope)) return no('scope')
  for (const k of ['attemptId', 'itemId', 'articleId']) if (typeof raw[k] !== 'string' || !UUID.test(raw[k])) return no(k)
  if (typeof raw.respondedAt !== 'string' || !ISO.test(raw.respondedAt) || Number.isNaN(Date.parse(raw.respondedAt))) return no('respondedAt')
  const r = raw.revisions
  if (!isObj(r) || !keysExactly(r, ['material', 'presentation', 'feedback'])) return no('revisions')
  for (const k of ['material', 'presentation', 'feedback']) if (!isOpaqueRevision(r[k])) return no(`revisions.${k}`)
  const p = raw.presented
  if (!isObj(p) || !keysExactly(p, ['passage', 'stem', 'choices'])) return no('presented')
  if (!str(p.passage) || !str(p.stem)) return no('presented.text')
  if (!Array.isArray(p.choices) || p.choices.length < 2 || p.choices.length > 5 || !p.choices.every(str)) return no('presented.choices')
  if (!Number.isInteger(raw.submittedChoice) || raw.submittedChoice < 0 || raw.submittedChoice >= p.choices.length) return no('submittedChoice')
  const f = raw.feedback
  if (!isObj(f) || !keysExactly(f, ['correct', 'answer'])) return no('feedback')
  if (typeof f.correct !== 'boolean') return no('feedback.correct')
  const a = f.answer
  if (!isObj(a)) return no('answer')
  let answer
  if (a.kind === 'not_returned') {
    if (!keysExactly(a, ['kind'])) return no('answer.not_returned')
    answer = { kind: 'not_returned' }
  } else if (a.kind === 'returned_at_grade') {
    if (!keysExactly(a, ['kind', 'answerIndex'], ['explanation'])) return no('answer.returned')
    if (!Number.isInteger(a.answerIndex) || a.answerIndex < 0 || a.answerIndex >= p.choices.length) return no('answer.index')
    if ('explanation' in a && !str(a.explanation)) return no('answer.explanation')
    // 채점 결과와 반환된 정답이 어긋나면 받은 그대로 믿지 않는다
    if ((a.answerIndex === raw.submittedChoice) !== f.correct) return no('answer.inconsistent')
    answer = { kind: 'returned_at_grade', answerIndex: a.answerIndex, ...('explanation' in a ? { explanation: a.explanation } : {}) }
  } else return no('answer.kind')
  return {
    ok: true,
    receipt: {
      schema: SCHEMA, capture: 'captured', scope: raw.scope,
      attemptId: raw.attemptId, respondedAt: raw.respondedAt, itemId: raw.itemId, articleId: raw.articleId,
      revisions: { material: r.material, presentation: r.presentation, feedback: r.feedback },
      presented: { passage: p.passage, stem: p.stem, choices: [...p.choices] },
      submittedChoice: raw.submittedChoice,
      feedback: { correct: f.correct, answer },
    },
  }
}

/**
 * 읽기 판정 — 순서: 신원 → 서비스 → 요청 → 조회(부재·남의 것 = not_found) → 계정 세대 → 캡처 여부 → 권리 → 파싱 → 투영.
 * deps 는 읽기만 제공한다(lookup · rights · currentGeneration · serviceUp). 쓰기 함수는 받지도 부르지도 않는다.
 * @param {{ attemptId?: unknown }} request  클라이언트 입력 — attemptId 외 값(owner·correct·content)은 무시된다
 * @param {{ session: { userId: string, generation: number } | null,
 *           serviceUp: () => boolean,
 *           currentGeneration: () => number,
 *           lookup: (attemptId: string) => Promise<null | { ownerId: string, legacy: { correct: boolean, respondedAt: string }, receipt?: unknown }>,
 *           rights: (itemId: string) => Promise<'granted' | 'withdrawn' | 'unknown'> }} deps
 */
export async function readPastFeedback(request, deps) {
  if (!deps.session) return { outcome: 'signed_out' }
  const startedGen = deps.session.generation
  const stale = () => deps.currentGeneration() !== startedGen
  if (!deps.serviceUp()) return { outcome: 'unavailable' }
  const attemptId = isObj(request) ? request.attemptId : undefined
  // 시도 ID 없이 "최근 것" 을 추측하지 않는다
  if (typeof attemptId !== 'string' || !UUID.test(attemptId)) return { outcome: 'invalid', reason: 'attempt_id' }
  let row
  try {
    row = await deps.lookup(attemptId)
  } catch {
    return { outcome: 'unavailable' }
  }
  // 늦은 응답 — 그 사이 계정 세대가 바뀌었으면(A→B→A 포함) 이전 세대의 기록을 내지 않는다
  if (stale()) return { outcome: 'unavailable', reason: 'stale_generation' }
  // 없음과 남의 것은 구별하지 않는다
  if (!row || row.ownerId !== deps.session.userId) return { outcome: 'not_found' }
  if (row.receipt === undefined || row.receipt === null) {
    return { outcome: 'legacy_summary', attemptId, reason: 'snapshot_not_captured', summary: { correct: row.legacy.correct === true, respondedAt: row.legacy.respondedAt } }
  }
  // 권리 확인은 내용 투영보다 먼저 — 철회·불명이면 옛 지문·답도 내지 않는다
  const itemId = isObj(row.receipt) && typeof row.receipt.itemId === 'string' && UUID.test(row.receipt.itemId) ? row.receipt.itemId : null
  if (!itemId) return { outcome: 'invalid', reason: 'itemId' }
  let right
  try {
    right = await deps.rights(itemId)
  } catch {
    return { outcome: 'unavailable' }
  }
  if (stale()) return { outcome: 'unavailable', reason: 'stale_generation' }
  if (right !== 'granted') return { outcome: 'withheld', reason: 'access_unavailable' }
  const parsed = parseReceipt(row.receipt)
  if (!parsed.ok) return { outcome: 'invalid', reason: parsed.reason }
  if (parsed.receipt.attemptId !== attemptId) return { outcome: 'invalid', reason: 'attempt_mismatch' }
  return { outcome: 'ready', attemptId, receipt: parsed.receipt }
}
