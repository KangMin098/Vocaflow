// apps/web/src/lib/play-factory/dev-release.ts
/**
 * 개발 발행(PLAY_ADMIN_MASTER_DESIGN §4) — 운영 관문(guidePublishGate)은 그대로 두고,
 * 개발 환경에서만 읽히는 `release: 'dev'` 표시를 판정한다. 순수 함수.
 *
 * 개발 발행 = AI 쪽 주석 확정(모델 계열이 다른 AI 확정자 둘 · 현재 주석 해시에 묶임) + AI 역할 검수(영어·사실·말투안전, 서로 다른 AI) + 소리 완비
 *           + 운영 관문의 나머지 조건 전부.
 * 우회하는 것은 아래 HUMAN_ONLY_CHECKS 로 열거한 사람 전용 조건뿐이다 — AI 기록을 그 자리에
 * 「사람 자리」로 올려 운영 관문을 그대로 다시 돌린다(정답↔주석 대조·계정 분리·안전·금지 문구 등은 그대로 검사).
 *
 * 저장: DB 스키마를 바꾸지 않는다. 표시는 꾸러미 elements JSON 의 `release` 키(더하기만).
 * 없으면 'prod' 로 읽는다(기존 승인 꾸러미 = 운영). 질의 필터가 필요해지면 SQL 열이 더 낫다(만들지 않음).
 */
import { createHash } from 'node:crypto'
import { guidePublishGate, type GateInput, type GateResult, type GuideReview, type PageNotes, type PlayGuidePack, type ReviewRole } from './guide-pack'
import type { PlayRelease } from './release-marker'

import { narrationComplete, type NarrationState } from './band-stock'
export { bundleRelease, type PlayRelease } from './release-marker'
export type ReleaseEnv = 'development' | 'test' | 'production'

/** 운영 관문에서 개발 발행이 AI 기록으로 대신하는 사람 전용 조건(이것만 우회한다). */
export const HUMAN_ONLY_CHECKS = [
  'page_notes.human_confirmed', // checkAnswerAgainstNotes: confirmed_kind === 'ai_review' 거부
  'review.human_kind', // currentApprovals: reviewer_kind === 'ai_review' 제외
] as const

/**
 * 운영 관문 사유 중 개발 발행에서는 경고로 내리는 것 — 한국어 핍 소리(2026-12-16 사용자 결정: 당분간 만들지 않음,
 * 핍은 글로만 보인다). 운영 관문(guidePublishGate)은 그대로 사유로 막는다.
 */
export const DEV_WARNING_REASONS = ['ready.voice.pipOpen', 'ready.voice.pipPoint', 'ready.voice.pipLink', 'ready.variant.pip'] as const

export const DEV_AI_ROLES: readonly ReviewRole[] = ['english', 'fact', 'tone_safety']

/** 'dev' 꾸러미는 개발 환경에서만 읽힌다. 'prod' 는 어디서나. */
export function isReadableRelease(release: PlayRelease, env: ReleaseEnv): boolean {
  return release === 'prod' || env === 'development'
}

/** NODE_ENV 값 → ReleaseEnv. development 일 때만 개발, 모르는 값은 production. */
export function currentReleaseEnv(nodeEnv: string | undefined): ReleaseEnv {
  return nodeEnv === 'development' ? 'development' : nodeEnv === 'test' ? 'test' : 'production'
}

/** process.env 얇은 감싸개 — 서버 읽기 경로에서만 부른다. */
export function releaseEnvFromProcess(): ReleaseEnv {
  return currentReleaseEnv(process.env.NODE_ENV)
}

/** 키 순서 무관 정규화(jsonb 가 키 순서를 바꾼다). */
function canon(v: unknown): unknown {
  return Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
}

/**
 * 쪽 주석 내용 해시 — 판정이 묶이는 대상(page·items·count·pairs·order). 확정 기록(confirmed_*·confirmations)은 제외.
 * AI 확정·확인은 이 값을 confirmed_sha / notes_sha 로 남겨야 개발 발행이 센다(주석을 고치면 낡은 판정이 된다).
 */
export function pageNotesSha(n: PageNotes): string {
  const body = { page: n.page, items: n.items, count: n.count ?? null, pairs: n.pairs ?? null, order: n.order ?? null }
  return createHash('sha256').update(JSON.stringify(canon(body))).digest('hex')
}

/** 모델 계열 — 'claude-opus-4' → claude · 'gpt-5-codex'/'codex'/'o3' → openai · 'gemini-…' → google · 그 밖은 첫 토막. 모르면 ''. */
export function modelFamily(model: string | undefined): string {
  const m = (model ?? '').trim().toLowerCase()
  if (!m) return ''
  if (m.includes('claude') || m.includes('anthropic')) return 'claude'
  if (/(^|[^a-z])(gpt|codex|openai|o\d)/.test(m)) return 'openai'
  if (m.includes('gemini') || m.includes('google')) return 'google'
  return m.split(/[^a-z0-9]+/).find(Boolean) ?? ''
}

export interface DevReleaseInput extends GateInput {
  requiredClipIds: readonly string[]
  availableClipIds: readonly string[]
  /** 보완 1(2026-12-21) — 꾸러미 낭독 상태. 주면 또렷한 벌이 모든 문장에 있어야 개발 발행. */
  narration?: NarrationState | null
  /** 보완 2 — 개발 쓰임 판정(사용자 확정 또는 서로 다른 AI 둘 일치). 주면 참이어야 개발 발행. */
  usageDevOk?: boolean
}

/** 현재 revision 의 승인된 AI 검수. */
function aiApprovals(g: PlayGuidePack, revision: number): GuideReview[] {
  return (g.reviews ?? []).filter((r) => r.reviewer_kind === 'ai_review' && r.decision === 'approved' && r.revision === revision)
}

/** 개발 발행 판정 — 운영 관문 + 사람 전용 조건만 AI 로 대신. */
export function devReleaseGate(input: DevReleaseInput): GateResult {
  const g = input.guide
  if (!g) return { ok: false, reasons: ['guide'] }
  const reasons: string[] = []

  // AI 역할 검수 — 세 역할 모두, 서로 다른 AI, 모델 기록.
  const ai = aiApprovals(g, input.revision)
  const byRole = new Map<ReviewRole, GuideReview>()
  for (const role of DEV_AI_ROLES) {
    const r = ai.find((x) => x.role === role)
    if (!r) reasons.push(`dev.ai_review.${role}`)
    else {
      byRole.set(role, r)
      if (!r.ai_model) reasons.push(`dev.ai_model.${role}`)
    }
  }
  const actors = [...byRole.values()].map((r) => r.actor)
  if (new Set(actors).size !== actors.length) reasons.push('dev.ai_review.same_actor')

  // AI 쪽 주석 확정(주석이 있는 꾸러미) — 없으면 운영 관문이 page_notes.* 로 잡는다.
  // 첫 AI 확정 + confirmations 의 독립 AI 확인 — 둘째는 다른 actor 이고 **모델 계열도 달라야** 한다(claude ↔ codex/gpt).
  // 모든 판정은 현재 주석 해시(pageNotesSha)에 묶인다 — 해시가 없거나 다르면 낡은 판정으로 세지 않는다(거부도 같은 규칙).
  const notes = g.page_notes
  if (notes && !(notes.confirmed_kind === 'ai_review' && notes.confirmed_by && notes.confirmed_at)) reasons.push('dev.page_notes.ai_unconfirmed')
  else if (notes) {
    const sha = pageNotesSha(notes)
    if (notes.confirmed_sha !== sha) reasons.push('dev.page_notes.first_stale')
    const firstFamily = modelFamily(notes.confirmed_model ?? notes.confirmed_by)
    if (!firstFamily) reasons.push('dev.page_notes.first_model_missing')
    const extra = (notes.confirmations ?? []).filter((c) => c.kind === 'ai_review' && c.notes_sha === sha)
    if (extra.some((c) => c.verdict === 'rejected')) reasons.push('dev.page_notes.ai_rejected')
    const second = extra.filter((c) => c.verdict === 'confirmed' && c.ai_model && c.at && c.actor !== notes.confirmed_by && modelFamily(c.ai_model) !== firstFamily)
    if (!second.length) reasons.push('dev.page_notes.second_ai_missing')
  }

  // 열림 조건 보완 1·2 — 운영 관문(guidePublishGate)은 그대로 두고 개발 발행에만 더한다.
  if (input.narration !== undefined && !narrationComplete(input.narration)) reasons.push('dev.narration.clear_all')
  if (input.usageDevOk === false) reasons.push('dev.usage.unjudged')

  // 소리 완비.
  const have = new Set(input.availableClipIds)
  const missingClips = input.requiredClipIds.filter((id) => !have.has(id))
  if (missingClips.length) reasons.push(...missingClips.map((id) => `dev.audio.${id}`))

  // 운영 관문 — 사람 전용 조건만 AI 기록으로 대신(HUMAN_ONLY_CHECKS). 사람 검수는 지운다(개발 발행은 AI 근거로만).
  const promoted: PlayGuidePack = {
    ...g,
    page_notes: notes && notes.confirmed_kind === 'ai_review' ? { ...notes, confirmed_kind: 'human' } : notes,
    reviews: [...byRole.values()].map((r) => ({ ...r, reviewer_kind: 'human' as const })),
  }
  const prod = guidePublishGate({ ...input, guide: promoted })
  const devWarn = new Set<string>(DEV_WARNING_REASONS)
  reasons.push(...prod.reasons.filter((r) => !devWarn.has(r)))
  const warnings = [...(prod.warnings ?? []), ...prod.reasons.filter((r) => devWarn.has(r))]
  return { ok: reasons.length === 0, reasons: [...new Set(reasons)], warnings }
}
