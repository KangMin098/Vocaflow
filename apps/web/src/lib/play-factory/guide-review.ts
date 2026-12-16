// apps/web/src/lib/play-factory/guide-review.ts
// 이끎 꾸러미 서버 판단(순수) — 저장 때 제작자·검수 기록 보존, 검수 덧붙이기, 수업안 유사도, C 등급 표본.
// 정본 docs/vocaflow-2.0/PLAY_GUIDE_PACK_CURATION_DESIGN.md §6·§7. 쓰기·DB 접근 없음(서버 래퍼는 book-shelf-server.ts).
// 수업안·교사 안내 문장은 검수 때 유사도 계산에만 쓰고 guide 에 넣지 않는다.

import { GUIDE_DEFAULTS, LOOP_RULES, canReview, guideTexts, linkHazards, type GuideReview, type PageNotes, type PlayGuidePack, type ReviewRole } from './guide-pack'

/** 수업안 유사도 기준 — 꾸러미 문장 하나라도 교사 안내와 3낱말 묶음이 이 비율 이상 겹치면 통과 못 한다. */
export const SIMILARITY_THRESHOLD = 0.3
/** n-gram 길이(낱말). */
export const SIMILARITY_NGRAM = 3

export const SAFETY_CHECKS = ['fire', 'knife', 'small_parts', 'chemical', 'tone'] as const
export type SafetyCheck = (typeof SAFETY_CHECKS)[number]
export const SAFETY_CHECK_LABEL: Record<SafetyCheck, string> = {
  fire: '불·성냥·촛불이 없다',
  knife: '칼·가위가 없다',
  small_parts: '삼킬 수 있는 작은 물건(구슬·단추·동전·건전지·콩)이 없다',
  chemical: '세제·표백제·약품이 없다',
  tone: '부모 대본이 아이에게 하는 말이고, 가르치려 들거나 겁주거나 문화 배경을 낮춰 말하지 않는다',
}

const tokens = (s: string) => (s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}']+/gu) ?? [])
function ngrams(s: string, n: number): string[] {
  const t = tokens(s)
  if (t.length < n) return t.length ? [t.join(' ')] : []
  const out: string[] = []
  for (let i = 0; i + n <= t.length; i += 1) out.push(t.slice(i, i + n).join(' '))
  return out
}

export interface SimilarityResult {
  /** 가장 많이 겹친 문장의 겹침 비율(0~1) */
  score: number
  ok: boolean
  /** 기준을 넘은 꾸러미 문장 */
  flagged: string[]
}

/** 꾸러미 문장마다 교사 안내 n-gram 과의 겹침 비율(문장 n-gram 중 교사 안내에 있는 것). 교사 안내가 없으면 0. */
export function similarityToTeacherNotes(texts: readonly string[], teacherNotes: readonly string[], threshold = SIMILARITY_THRESHOLD): SimilarityResult {
  const bank = new Set(teacherNotes.flatMap((t) => ngrams(t, SIMILARITY_NGRAM)))
  let score = 0
  const flagged: string[] = []
  for (const text of texts) {
    const g = ngrams(text, SIMILARITY_NGRAM)
    if (!g.length || !bank.size) continue
    const r = g.filter((x) => bank.has(x)).length / g.length
    if (r > score) score = r
    if (r >= threshold) flagged.push(text)
  }
  return { score: Math.round(score * 1000) / 1000, ok: flagged.length === 0, flagged }
}

/** C 등급 표본(출발값 10%) — 책 id 로 정해지는 표본이라 다시 열어도 같다. */
export function inCSample(bookId: string, rate: number = GUIDE_DEFAULTS.cSampleRate): boolean {
  let h = 0x811c9dc5
  for (let i = 0; i < bookId.length; i += 1) { h ^= bookId.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h / 0x100000000 < rate
}

/** 검수 대상 내용(제작자·검수 기록·내용 개정 제외) — 바뀌었는지 비교용. 키 순서 무관. */
export function guideContentKey(g: PlayGuidePack | undefined): string {
  if (!g) return ''
  const { producer: _p, reviews: _r, contentRevision: _c, editors: _e, ...rest0 } = g as PlayGuidePack & { contentRevision?: number }
  void _p; void _r; void _c; void _e
  // 쪽 주석 확정(confirmed_*)은 서버 기록이라 내용에서 뺀다 — 확정만으로 검수가 옛 개정이 되지 않는다.
  const rest = rest0.page_notes ? { ...rest0, page_notes: stripNotesConfirmation(rest0.page_notes) } : rest0
  const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
  return JSON.stringify(canon(rest))
}

/** guide 의 내용 개정 — 검수는 이 번호에 묶인다(검수 덧붙이기도 꾸러미 revision 을 올리므로 따로 둔다). */
export function guideContentRevision(g: PlayGuidePack, bundleRevision: number): number {
  return g.contentRevision ?? bundleRevision
}

/**
 * 저장 때 guide 를 서버 쪽에서 맞춘다. 클라이언트가 보낸 producer·reviews·contentRevision 은 믿지 않는다.
 * - 저장된 guide 가 있고 클라이언트가 guide 를 빼면 저장된 것을 그대로 둔다(검수 기록을 지우지 않는다).
 * - 내용이 그대로면 저장된 producer·reviews·contentRevision 을 그대로 둔다.
 * - 내용이 바뀌면 producer = 저장한 계정, contentRevision = 새 꾸러미 revision. 옛 검수 기록은 남기되 옛 개정에 묶여 세지 않는다.
 * 저장된 guide 도 보낸 guide 도 없으면 undefined(옛 꾸러미 바이트 그대로).
 */
export function mergeGuideOnSave(stored: PlayGuidePack | undefined, incoming: PlayGuidePack | undefined, actor: string, newRevision: number): PlayGuidePack | undefined {
  if (!incoming) return stored
  const { producer: _p, reviews: _r, contentRevision: _c, editors: _e, page_notes: inNotes, ...rest } = incoming
  void _p; void _r; void _c; void _e
  const notes = carryNotesConfirmation(stored?.page_notes, inNotes)
  const content: Omit<PlayGuidePack, 'producer' | 'reviews' | 'contentRevision' | 'editors'> = notes ? { ...rest, page_notes: notes } : rest
  if (stored && guideContentKey(stored) === guideContentKey(incoming)) {
    return { ...content, ...(stored.producer ? { producer: stored.producer } : {}), ...(stored.editors?.length ? { editors: stored.editors } : {}), ...(stored.reviews ? { reviews: stored.reviews } : {}), ...(stored.contentRevision !== undefined ? { contentRevision: stored.contentRevision } : {}) }
  }
  const editors = [...new Set([...(stored?.editors ?? []), ...(stored?.producer ? [stored.producer] : []), actor])]
  return { ...content, producer: actor, editors, contentRevision: newRevision, ...(stored?.reviews?.length ? { reviews: stored.reviews } : {}) }
}

export interface GuideReviewInput {
  role: ReviewRole
  decision: GuideReview['decision']
  note?: string
  changed?: string[]
  /** tone_safety 의 점검표 — 모든 항목이 true 여야 승인 */
  checklist?: Partial<Record<SafetyCheck, boolean>>
}

/**
 * 검수 하나를 덧붙인 guide 를 돌려주거나 거부 사유를 돌려준다. actor 는 서버가 확인한 계정만 넣는다.
 * similarity 는 검수 때만 읽은 교사 안내로 계산한 값(english·tone_safety 에 기록) — 교사 안내 문장 자체는 넣지 않는다.
 */
export function appendGuideReview(
  g: PlayGuidePack,
  input: GuideReviewInput,
  ctx: { actor: string; at: string; bundleRevision: number; similarity: SimilarityResult; aiModel?: string },
): { guide: PlayGuidePack; review: GuideReview } | { error: string } {
  const revision = guideContentRevision(g, ctx.bundleRevision)
  const refused = canReview(g, ctx.actor, input.role, revision)
  if (refused) return { error: refused }
  const review: GuideReview = { role: input.role, actor: ctx.actor, at: ctx.at, decision: input.decision, revision, ...(ctx.aiModel ? { reviewer_kind: 'ai_review' as const, ai_model: ctx.aiModel } : {}) }
  const note = input.note?.trim()
  if (note) review.note = note.slice(0, 2000)
  const changed = (input.changed ?? []).map((c) => String(c).trim()).filter(Boolean).slice(0, 40)
  if (changed.length) review.changed = changed
  if (input.role === 'tone_safety') {
    const all = SAFETY_CHECKS.every((k) => input.checklist?.[k] === true)
    const hazards = g.grade === 'C' ? [] : linkHazards(g)
    review.safetyChecklist = all && hazards.length === 0
    if (input.decision === 'approved' && !all) return { error: '안전 점검표를 모두 확인해야 승인할 수 있습니다' }
    if (input.decision === 'approved' && hazards.length) return { error: `잇기에 위험 표시가 있습니다: ${hazards.join(', ')}` }
  }
  if (input.role === 'english' || input.role === 'tone_safety') {
    review.similarityOk = ctx.similarity.ok
    if (input.decision === 'approved' && !ctx.similarity.ok) return { error: `수업안 문장과 겹칩니다(겹침 ${ctx.similarity.score}) — 새로 써야 승인할 수 있습니다` }
  }
  return { guide: { ...g, reviews: [...(g.reviews ?? []), review] }, review }
}

// ── 쪽 주석 확정(설계서 §2.2 · C5) — 확정자·시각은 서버만 적는다 ─────────────────────────

/** 확정 기록(confirmed_*·confirmations)을 뺀 쪽 주석(클라이언트 값은 믿지 않는다). */
export function stripNotesConfirmation(n: PageNotes): PageNotes {
  const { confirmed_by: _b, confirmed_at: _a, confirmed_kind: _k, confirmed_model: _m, confirmed_sha: _s, confirmations: _c, ...rest } = n
  void _b; void _a; void _k; void _m; void _s; void _c
  return rest
}

/** 쪽 주석 내용 키(확정 기록 제외·키 순서 무관). */
export function pageNotesKey(n: PageNotes | undefined): string {
  if (!n) return ''
  return guideContentKey({ version: 1, grade: 'C', island: 1, learnKo: '', page_notes: n })
}

/**
 * 저장 때 쪽 주석 확정을 정한다. 보낸 confirmed_* 는 버리고, 내용이 저장된 것과 같을 때만 저장된 확정을 잇는다.
 * 주석을 하나라도 고치면(점·묶음·수·짝·차례·쪽) 확정이 풀린다.
 */
export function carryNotesConfirmation(stored: PageNotes | undefined, incoming: PageNotes | undefined): PageNotes | undefined {
  if (!incoming) return undefined
  const clean = stripNotesConfirmation(incoming)
  // 추가 확인(confirmations)은 서버가 적은 저장값만 잇는다 — 각 판정은 notes_sha 에 묶여 내용이 바뀌면 저절로 낡는다(기록은 남긴다).
  const withExtra: PageNotes = stored?.confirmations?.length ? { ...clean, confirmations: stored.confirmations } : clean
  if (stored?.confirmed_by && stored.confirmed_at && pageNotesKey(stored) === pageNotesKey(clean)) {
    // 확정의 종류·모델·해시까지 함께 잇는다 — kind 를 빠뜨리면 AI 확정이 사람 확정으로 읽힌다.
    return {
      ...withExtra,
      confirmed_by: stored.confirmed_by,
      confirmed_at: stored.confirmed_at,
      ...(stored.confirmed_kind ? { confirmed_kind: stored.confirmed_kind } : {}),
      ...(stored.confirmed_model ? { confirmed_model: stored.confirmed_model } : {}),
      ...(stored.confirmed_sha ? { confirmed_sha: stored.confirmed_sha } : {}),
    }
  }
  return withExtra
}

/**
 * 쪽 주석을 확정한다 — actor 는 서버가 인증한 관리자 id, at 은 서버 시각. 확정할 수 없으면 사유.
 * notesSha = 서버가 계산한 현재 주석 해시(dev-release pageNotesSha — node:crypto 라 이 파일에서 부르지 않는다).
 * AI 확정은 모델·해시가 있어야 한다(개발 발행이 모델 계열·낡음을 본다).
 */
export function confirmPageNotes(g: PlayGuidePack, ctx: { actor: string; at: string; notesSha: string; kind?: 'human' | 'ai_review'; model?: string }): { guide: PlayGuidePack } | { error: string } {
  if (!ctx.actor) return { error: '확정할 계정이 없습니다' }
  if (!/^[0-9a-f]{64}$/.test(ctx.notesSha ?? '')) return { error: '쪽 주석 해시가 없습니다' }
  if (ctx.kind === 'ai_review' && !ctx.model?.trim()) return { error: 'AI 확정은 모델 기록이 필요합니다' }
  const loop = g.loop
  if (!loop) return { error: '고리가 없습니다 — 고리를 먼저 저장하세요' }
  if (!LOOP_RULES[loop.kind]?.needsNotes) return { error: '이 고리 유형은 쪽 주석이 필요 없습니다' }
  const n = g.page_notes
  if (!n || n.items.length === 0) return { error: '쪽 주석이 비어 있습니다 — 점을 찍고 저장하세요' }
  if (n.page !== loop.evidence_page) return { error: '쪽 주석의 쪽이 고리의 근거 쪽과 다릅니다' }
  if (!n.items.every((i) => i.label.trim() && Number.isFinite(i.x) && Number.isFinite(i.y) && i.x >= 0 && i.x <= 100 && i.y >= 0 && i.y <= 100)) return { error: '이름 없는 점이나 그림 밖 점이 있습니다' }
  const keep = n.confirmations?.length ? { confirmations: n.confirmations } : {}
  const kind = ctx.kind === 'ai_review' ? { confirmed_kind: 'ai_review' as const, confirmed_model: ctx.model!.trim() } : {}
  return { guide: { ...g, page_notes: { ...stripNotesConfirmation(n), ...keep, confirmed_by: ctx.actor, confirmed_at: ctx.at, ...kind, confirmed_sha: ctx.notesSha } } }
}

/** 화면·검수에 쓰는 꾸러미 문장(유사도 검사 대상). */
export function guideReviewTexts(g: PlayGuidePack): string[] {
  return guideTexts(g)
}
