// apps/web/src/lib/play-factory/guide-pack.ts
// 이끎 꾸러미(guide pack) 공용 계약 — 정본 docs/vocaflow-2.0/PLAY_GUIDE_PACK_CURATION_DESIGN.md §2·§3·§6·§7.
// play_book_bundles.elements.guide 에 붙는다(마이그레이션 없음). 없는 꾸러미는 그대로 유효하다 —
// bundleTemplate 에 넣지 않아 손대지 않은 옛 꾸러미의 해시가 바뀌지 않는다.

import { englishOutsideIsland } from './guide-words'
import { knowledgeWords } from '../play-content/word-tokens'

/** 출발값(설계서 §3·§6·§8). 실측과 어긋나면 진행 기록에 적고 여기서만 고친다. */
export const GUIDE_DEFAULTS = {
  enSentenceWords: 6, // 영어 한 문장 길이(안팎)
  enSentenceMaxWords: 9, // 「안팎」의 상한
  cSampleRate: 0.1, // C 등급 표본 검수 비율
  feedbackMinChildren: 20, // 되먹임 판단 최소 아이 수
  choiceSkewLimit: 0.9, // 열기 보기 쏠림 상한
  levelTargets: { A: 6, B: 45 }, // 레벨당 목표 수
} as const

export type GuideGrade = 'A' | 'B' | 'C'
export type MomentKey = 'open' | 'point' | 'link'
export const MOMENTS: readonly MomentKey[] = ['open', 'point', 'link']

/** 교사 자료의 활동 유형 8(설계서 §5). */
export const ACTIVITY_KINDS = ['discuss', 'predict', 'draw', 'observe', 'experiment', 'move', 'write', 'research'] as const
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]
/** 잇기 유형 — 찾아보기 / 그리기 / 몸으로 / 같이 해 보기. */
export const LINK_KINDS = ['find', 'draw', 'move', 'together'] as const
export type LinkKind = (typeof LINK_KINDS)[number]
export const SAFETY_HAZARDS = ['fire', 'knife', 'small_parts', 'chemical'] as const
export type SafetyHazard = (typeof SAFETY_HAZARDS)[number]
export const ABILITY_TAGS = ['observe', 'classify', 'infer', 'compare', 'count', 'measure', 'predict', 'sequence'] as const
export type AbilityTag = (typeof ABILITY_TAGS)[number]

/** 아이의 답 자리 — 그림 2~3장 고르기(쪽 번호) 또는 「해 봤어요」. */
export type AnswerSlot = { kind: 'pick'; pictures: number[] } | { kind: 'did_it' }

export interface GuideMoment {
  parentKo: string // 부모 대본 — 아이에게 하는 말
  parentTipKo: string // 부모 도움말 한 줄
  en: string // 영어 한 문장
  pipKo: string // 핍 대사(한국어). 영어 문장은 en 을 그대로 쓴다
  /** 2판: 열기·짚기는 loop 를 쓴다. 순간별 고르기(pick)는 1판의 자유 질문 — 읽기만, 관문에서 막힌다. 잇기는 did_it. */
  answer?: AnswerSlot
  laterLineKo?: string // 부모에게 가는 한 줄 틀 — 「○○는 처음에 [그림 A]…」
  replies?: string[] // 돌려줄 말 보기 3
}

export interface GuideQuestion {
  promptKo: string
  promptEn?: string
  pictures: number[] // 보기 그림 — 그 책의 쪽 번호 2~3
  answer: number // pictures 안의 하나
  evidencePages: number[] // 답이 나오는 쪽
}

// ── 2판: 고리(설계서 §2.1a) ──────────────────────────────────────────────
export const LOOP_KINDS = ['find_count', 'sort_pattern', 'compare_order', 'why', 'compare_explain', 'investigate'] as const
export type LoopKind = (typeof LOOP_KINDS)[number]
export const CHECK_METHODS = ['tap_count', 'tap_find', 'drag_group', 'page_turn', 'side_by_side', 'order_scenes', 'rechoose', 'table_place'] as const
export type CheckMethod = (typeof CHECK_METHODS)[number]

/** 고리 유형별 가장 낮은 섬·허용 확인 방법·허용 잇기(§2.1a 표). */
export const LOOP_RULES: Record<LoopKind, { lowestIsland: number; methods: readonly CheckMethod[]; links: readonly LinkKind[]; needsNotes: boolean }> = {
  find_count: { lowestIsland: 1, methods: ['tap_count', 'tap_find'], links: ['find', 'move'], needsNotes: true },
  sort_pattern: { lowestIsland: 2, methods: ['drag_group', 'page_turn'], links: ['find', 'draw'], needsNotes: true },
  compare_order: { lowestIsland: 3, methods: ['side_by_side', 'order_scenes'], links: ['find', 'move', 'together'], needsNotes: true },
  why: { lowestIsland: 4, methods: ['rechoose'], links: ['find', 'draw'], needsNotes: false },
  compare_explain: { lowestIsland: 5, methods: ['table_place', 'tap_count'], links: ['find', 'together'], needsNotes: true },
  investigate: { lowestIsland: 6, methods: ['order_scenes', 'page_turn'], links: ['together', 'find'], needsNotes: true },
}

/** 부모에게 가는 한 줄 틀 — 고리 유형별(§2.2). [어림]·[확인]·[처음]·[바꾼 답] 자리. */
export const LATER_LINE_TEMPLATES: Record<LoopKind, string> = {
  find_count: '○○는 [어림]이라고 어림했고, 세어 보니 [확인]이었어요.',
  sort_pattern: '○○는 [어림]을 골랐고, 직접 모아 보니 [확인]이었어요.',
  compare_order: '○○는 [어림]이 더 클 거라고 했고, 대어 보니 [확인]이었어요.',
  why: '○○는 처음에 [처음]이라고 생각했고, 읽은 뒤 [바꾼 답]으로 바꿨어요.',
  compare_explain: '○○는 [어림]이 더 많다고 했고, 세어 보니 [확인]이었어요.',
  investigate: '○○는 [어림]일 거라고 했고, 이야기를 따라가 보니 [확인]이었어요.',
}

export type LoopValue = number | string
export interface GuideLoop {
  kind: LoopKind
  question_en: string
  options: LoopValue[] // 미리 답할 보기 2~3(수·그림 쪽·낱말)
  evidence_page: number
  check: { method: CheckMethod; answer: LoopValue | LoopValue[] }
  estimate_scored: false // 어림은 채점하지 않는다
  signals?: string[] // 유형 판정 신호(초안)
  reason?: string // 판정 사유
}

/** 쪽 주석 — 근거 쪽 그림의 셀 것·찾을 것·견줄 것x·y 는 hotspots 와 같은 0~100(그림 너비·높이의 %) 좌표계(지시 C1). */
export interface PageNoteItem { label: string; x: number; y: number; group?: string }
export interface PageNotes {
  page: number
  items: PageNoteItem[]
  count?: number
  pairs?: [string, string][]
  order?: string[]
  confirmed_by?: string // 사람 계정 — 없으면 미확정
  confirmed_at?: string
  /** 'ai_review' 면 AI 가 그림을 보고 확정한 것 — 기록은 남기되 사람 확정으로 세지 않는다. */
  confirmed_kind?: 'human' | 'ai_review'
  /** AI 첫 확정의 모델(예 claude-opus-4-1) — 개발 발행이 둘째 확인과 모델 계열이 다른지 본다. */
  confirmed_model?: string
  /** 첫 확정 때의 주석 해시(dev-release pageNotesSha) — 현재 주석과 같을 때만 개발 발행이 센다. */
  confirmed_sha?: string
  /** 추가 독립 확인(AI 역할 등) — 개발 발행만 읽는다. 운영 관문은 사람 확정(confirmed_kind 'human')만 센다. */
  confirmations?: PageNoteConfirmation[]
}

export interface PageNoteConfirmation {
  actor: string // 예: 'ai:codex:notes' · 'ai:claude-subagent:notes'
  kind: 'ai_review' | 'human'
  ai_model?: string
  at: string
  verdict: 'confirmed' | 'rejected'
  note?: string
  /** 판정한 주석의 해시(dev-release pageNotesSha) — 없거나 다르면 낡은 판정으로 세지 않는다. */
  notes_sha?: string
}

/** 정답이 쪽 주석과 맞는가(사유 문자열 또는 null). */
export function checkAnswerAgainstNotes(loop: GuideLoop, notes: PageNotes | undefined): string | null {
  if (!LOOP_RULES[loop.kind].needsNotes) return null
  if (!notes) return 'page_notes.missing'
  if (notes.page !== loop.evidence_page) return 'page_notes.page'
  if (!notes.confirmed_by || !notes.confirmed_at) return 'page_notes.unconfirmed'
  if (notes.confirmed_kind === 'ai_review') return 'page_notes.ai_confirmed_only'
  const labels = notes.items.map((i) => i.label)
  const a = loop.check.answer
  switch (loop.check.method) {
    case 'tap_count':
      if (notes.count !== undefined && notes.count !== notes.items.length) return 'page_notes.count_items'
      return Number(a) === notes.items.length ? null : 'page_notes.count_mismatch'
    case 'tap_find':
    case 'page_turn':
    case 'side_by_side':
      return typeof a !== 'object' && labels.includes(String(a)) ? null : 'page_notes.answer_not_found'
    case 'drag_group': {
      const groups = new Set(notes.items.map((i) => i.group).filter(Boolean))
      return typeof a !== 'object' && groups.has(String(a)) ? null : 'page_notes.group_not_found'
    }
    case 'order_scenes':
      return Array.isArray(a) && notes.order && a.join('|') === notes.order.join('|') ? null : 'page_notes.order_mismatch'
    case 'table_place':
      return notes.items.length > 0 ? null : 'page_notes.empty'
    default:
      return null
  }
}

export interface GuideMisconception {
  childEn: string // 「정말일까?」 문장
  parentKo: string
  evidencePages: number[] // 바로잡는 문장이 있는 쪽
}

export interface GuideVoice {
  // 클립 id(voice 색인 키). 검증 통과한 것만 채운다.
  open?: string; point?: string; link?: string
  pipOpen?: string; pipPoint?: string; pipLink?: string
  misconception?: string
}

export type ReviewRole = 'english' | 'fact' | 'tone_safety'
export interface GuideReview {
  role: ReviewRole
  actor: string // auth user id
  at: string // ISO
  decision: 'approved' | 'changes_requested'
  revision: number // 검수한 꾸러미 revision
  changed?: string[] // 고친 칸
  note?: string
  safetyChecklist?: boolean // tone_safety 만
  similarityOk?: boolean // 수업안 유사도 검사 통과(tone_safety 또는 english)
  /** 'ai_review' 면 AI 검수(ai_model 기록) — 관문의 사람 검수로 세지 않는다. */
  reviewer_kind?: 'human' | 'ai_review'
  ai_model?: string
}

export interface PlayGuidePack {
  version: 1
  grade: GuideGrade
  island: number // 1~6
  learnKo: string // 배우는 것 한 줄
  /** 1판 미리 고르는 질문 — 읽기만. 2판은 loop. */
  question?: GuideQuestion
  /** 2판 고리 — 세 순간이 모두 이것을 가리킨다(A·B 필수). */
  loop?: GuideLoop
  page_notes?: PageNotes
  misconception?: GuideMisconception
  linkKind?: LinkKind
  hazards?: SafetyHazard[]
  materialsKo?: string
  abilities?: AbilityTag[]
  hasFacts?: boolean // 사실 내용이 있는 책
  moments?: Partial<Record<MomentKey, GuideMoment>>
  voice?: GuideVoice
  producer?: string // 초안을 고친 계정(마지막)
  /** 내용을 한 번이라도 고친 모든 계정(서버 기록). 이 중 누구도 검수할 수 없다 — 검수자가 고쳐 제작자를 바꾸는 세탁 차단. */
  editors?: string[]
  reviews?: GuideReview[]
  /** 내용 개정 — 서버가 guide 내용이 바뀐 저장의 꾸러미 revision 을 적는다. 검수·관문은 이 번호에 묶인다(guide-review.ts). */
  contentRevision?: number
  explorationSteps?: number // 탐험 유닛 다섯 걸음(A·탐험 유닛일 때)
  isExplorationUnit?: boolean
  /** 인물 이름(예: Gappu) — 여기 **명시한 이름만** 섬 1~3 영어 검사에서 뺀다(계약 판 3). 낱말이 아니라 이름이다. */
  names?: string[]
}

/** 꾸러미에 명시한 인물 이름의 소문자 낱말(빈 값·숫자 제외). */
export function guideNameTokens(g: Pick<PlayGuidePack, 'names'>): Set<string> {
  const out = new Set<string>()
  for (const n of Array.isArray(g.names) ? g.names : []) if (typeof n === 'string') for (const w of knowledgeWords(n)) out.add(w) // 앎 판정 낱말과 견주므로 knowledgeWords(Pip's · Pip’s → pip)
  return out
}

const nonEmpty = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0
const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length

/** 금지 문구(설계서·지시문 §2): 죄책감, 「최초」·「유일」, 효과 주장. */
export const BANNED_PHRASES: readonly RegExp[] = [
  /최초/, /유일/, /사고력이?\s*(오르|올라|향상|좋아|쑥쑥)/, /과학\s*(실력|점수|능력)이?\s*(오르|올라|향상)/,
  /(두뇌|뇌)\s*발달/, /(창의력|집중력|지능)이?\s*(오르|올라|향상|쑥쑥|좋아)/, /틀렸(어|다|네)/,
  /(못|안)\s*해\s*주(면|시면)/, /부모(님)?\s*탓/, /미안해\s*하/, /늦(었|어요)/,
]
export function bannedPhrases(text: string): string[] {
  return BANNED_PHRASES.filter((r) => r.test(text)).map((r) => r.source)
}

export interface ReadinessVariants { parentEn: boolean; parentKo: boolean; pip: boolean; later: boolean }
export interface Readiness { ok: boolean; missing: string[]; variants: ReadinessVariants; warnings?: string[] }
export interface ReadinessOpts {
  pageCount?: number
  /** 그 책 쪽 글(library_books.illustrations[].alt). 섬 1~3 영어 검사에서 책 낱말인지 가른다. */
  bookWords?: readonly string[]
  /** 이야기 낱말 관문(PLAY_STORYWEAVER_STEM_DESIGN §3.3)을 통과한 낱말 — dictionary_kid_core 의 낱말. */
  storyWords?: readonly string[]
}

/**
 * 섬 1~3 영어(loop.question_en + 세 순간 en)의 섬 낱말 검사 — 이야기 낱말 관문 기준(§3.3).
 * 관문(사전·아이 적합·소리·장면 그림)을 통과한 이야기 낱말은 허용, 책 쪽 글에 나오지만 관문 전인 낱말은
 * 막음 `story_word_ungated:<w>`, 책에도 없는 낱말은 막음 `english_outside_island:<w>`. 섬 4 이상은 늘 빈 결과.
 * `g.names` 에 명시한 인물 이름(소유격 's 포함)은 검사에서 뺀다 — 명시한 이름만, 대문자 추측은 하지 않는다.
 * (2026-12-15 W5: 이전 임시 규칙 「책 쪽 글 낱말 = 경고 story_word_unverified」를 대체.)
 */
export function islandEnglishCheck(g: PlayGuidePack, bookWords: readonly string[] = [], storyWords: readonly string[] = []): { blocking: string[]; warnings: string[] } {
  const blocking: string[] = []
  const lines = [g.loop?.question_en, g.misconception?.childEn, g.question?.promptEn, ...MOMENTS.map((k) => g.moments?.[k]?.en)].filter(nonEmpty)
  const names = guideNameTokens(g)
  const outside = [...new Set(lines.flatMap((l) => englishOutsideIsland(l, g.island, storyWords)))].filter((w) => !names.has(w.replace(/'s$/, '')))
  for (const w of outside) {
    if (englishOutsideIsland(w, g.island, bookWords).length === 0) blocking.push(`story_word_ungated:${w}`)
    else blocking.push(`english_outside_island:${w}`)
  }
  return { blocking, warnings: [] }
}

// 기존 초안은 내부 삽화 번호를 썼다. 안내에서는 1부터 세는 쪽수로 맞춘다.
export function pointPageText(text: string, index: number): string {
  return text.replace(/\d+쪽/g, token => token === String(index) + '쪽' ? String(index + 1) + '쪽' : token)
}

const STOP = new Set(['a', 'an', 'the', 'is', 'are', 'do', 'does', 'you', 'which', 'what', 'where', 'who', 'how', 'many', 'and', 'or', 'here', 'there', 'it', 'this', 'that', 'i', 'can', 'see', 'one', 'two', 'three'])
const keyWords = (s: string | undefined) => new Set((s ?? '').toLowerCase().match(/[a-z]+/g)?.filter((w) => !STOP.has(w)).map((w) => w.replace(/s$/, '')) ?? [])

/**
 * 세 순간이 같은 고리를 묻는가(2판 C2-2). 기계로 잴 수 있는 것만 본다.
 * 열기 영어 = 고리 질문 · 짚기 영어가 고리 질문의 핵심 낱말을 하나 이상 공유 · 짚기 안내가 근거 쪽을 가리킴 ·
 * 어림 보기가 확인 결과로 판정 가능(세기·견주기는 정답이 보기 안, 모으기는 보기가 주석 이름이거나 same/different) ·
 * 1판 자유 질문(question)이 고리 옆에 남아 있지 않음.
 */
export function loopCoherence(g: PlayGuidePack): string[] {
  const out: string[] = []
  const loop = g.loop
  if (!loop) return out
  const norm = (s: string | undefined) => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
  const open = g.moments?.open
  const point = g.moments?.point
  if (open && norm(open.en) !== norm(loop.question_en)) out.push('coherence.open_not_loop')
  if (point) {
    const q = keyWords(loop.question_en)
    const p = keyWords(point.en)
    if (q.size && ![...p].some((w) => q.has(w))) out.push('coherence.point_not_loop')
    if (LOOP_RULES[loop.kind]?.needsNotes && !pointPageText(point.parentKo ?? '', loop.evidence_page).match(/\d+쪽/g)?.includes(String(loop.evidence_page + 1) + '쪽')) out.push('coherence.point_page')
  }
  const opts = (loop.options ?? []).map((o) => String(o).toLowerCase())
  const ans = loop.check?.answer
  if (loop.kind === 'find_count' || loop.kind === 'compare_order') {
    if (typeof ans !== 'object' && ans !== undefined && !opts.includes(String(ans).toLowerCase())) out.push('coherence.answer_not_in_options')
  } else if (loop.kind === 'sort_pattern' && g.page_notes) {
    const labels = new Set(g.page_notes.items.map((i) => i.label.toLowerCase()))
    const sameDiff = opts.every((o) => o === 'same' || o === 'different')
    if (!sameDiff && !opts.every((o) => labels.has(o))) out.push('coherence.options_not_in_notes')
  }
  if (g.question) out.push('coherence.legacy_question')
  return out
}

const needsMoments = (g: GuideGrade) => g === 'A' || g === 'B'

/** 한국어 소리 칸 — readiness 에서는 경고, 발행 게이트에서는 여전히 사유. */
export const KO_VOICE_KEYS = ['pipOpen', 'pipPoint', 'pipLink'] as const
const KO_VOICE_WARNINGS = new Set(['voice.pipOpen', 'voice.pipPoint', 'voice.pipLink', 'variant.pip'])

/** 등급별 필수 재료와 세 판(§2.4) 성립 판정. pageCount 를 주면 근거 쪽 범위도 본다. */
export function guideReadiness(guide: PlayGuidePack | undefined, opts: ReadinessOpts = {}): Readiness {
  const missing: string[] = []
  const variants: ReadinessVariants = { parentEn: false, parentKo: false, pip: false, later: false }
  if (!guide) return { ok: false, missing: ['guide'], variants }
  const g = guide.grade
  const inPage = (p: number) => Number.isInteger(p) && p >= 0 && (opts.pageCount === undefined || p < opts.pageCount)
  if (!nonEmpty(guide.learnKo)) missing.push('learnKo')
  if (!needsMoments(g)) return { ok: missing.length === 0, missing, variants }

  const m = guide.moments ?? {}
  for (const k of MOMENTS) {
    const x = m[k]
    if (!x) { missing.push(`moments.${k}`); continue }
    if (!nonEmpty(x.parentKo)) missing.push(`moments.${k}.parentKo`)
    if (!nonEmpty(x.parentTipKo)) missing.push(`moments.${k}.parentTipKo`)
    if (!nonEmpty(x.en)) missing.push(`moments.${k}.en`)
    else if (wordCount(x.en) > GUIDE_DEFAULTS.enSentenceMaxWords) missing.push(`moments.${k}.en.too_long`)
    if (!nonEmpty(x.pipKo)) missing.push(`moments.${k}.pipKo`)
    // 2판: 열기·짚기는 고리에서 나온다. 순간별 고르기(1판 자유 질문)가 남아 있으면 불가.
    if (k !== 'link' && x.answer?.kind === 'pick') missing.push(`moments.${k}.free_question`)
    if (k === 'link' && x.answer?.kind !== 'did_it') missing.push('moments.link.answer')
    if (!nonEmpty(x.laterLineKo)) missing.push(`moments.${k}.laterLineKo`)
    if (!x.replies || x.replies.length !== 3 || !x.replies.every(nonEmpty)) missing.push(`moments.${k}.replies`)
  }
  const loop = guide.loop
  if (!loop) missing.push('loop')
  else {
    const rule = LOOP_RULES[loop.kind]
    if (!rule) missing.push('loop.kind')
    else {
      if (!nonEmpty(loop.question_en)) missing.push('loop.question_en')
      else if (wordCount(loop.question_en) > GUIDE_DEFAULTS.enSentenceMaxWords) missing.push('loop.question_en.too_long')
      if (!Array.isArray(loop.options) || loop.options.length < 2 || loop.options.length > 3) missing.push('loop.options')
      if (!inPage(loop.evidence_page)) missing.push('loop.evidence_page')
      if (!loop.check || !rule.methods.includes(loop.check.method)) missing.push('loop.check.method')
      const ans = loop.check?.answer
      if (ans === undefined || ans === '' || (Array.isArray(ans) && ans.length === 0)) missing.push('loop.check.answer')
      if (loop.estimate_scored !== false) missing.push('loop.estimate_scored')
      if (guide.island < rule.lowestIsland) missing.push('loop.island_too_low')
      if (guide.linkKind && !rule.links.includes(guide.linkKind)) missing.push('loop.link_kind')
      if (loop.check) { const n = checkAnswerAgainstNotes(loop, guide.page_notes); if (n) missing.push(n) }
      missing.push(...loopCoherence(guide))
    }
  }
  const mc = guide.misconception
  if (mc) {
    if (!nonEmpty(mc.childEn) || !nonEmpty(mc.parentKo)) missing.push('misconception')
    if (!mc.evidencePages.length || !mc.evidencePages.every(inPage)) missing.push('misconception.evidencePages')
  } else if (g === 'A' && guide.island >= 4) missing.push('misconception')
  if (!guide.linkKind) missing.push('linkKind')
  if (guide.linkKind === 'together' && !nonEmpty(guide.materialsKo)) missing.push('materialsKo')
  const v = guide.voice ?? {}
  // 한국어 소리(핍)는 2026-12-16 사용자 결정으로 당분간 만들지 않는다 — 없으면 경고, 핍은 글로만 보인다.
  // 영어 소리(열기·짚기·잇기)는 계속 필수다. 발행 게이트는 경고를 다시 사유로 올려 그대로 막는다.
  const koWarn: string[] = []
  for (const k of ['open', 'point', 'link'] as const) if (!v[k]) missing.push(`voice.${k}`)
  for (const k of KO_VOICE_KEYS) if (!v[k]) koWarn.push(`voice.${k}`)
  if (mc && !v.misconception) missing.push('voice.misconception')

  const all = MOMENTS.map((k) => m[k]).filter((x): x is GuideMoment => !!x)
  const full = all.length === 3 && !!loop
  variants.parentEn = full && all.every((x) => nonEmpty(x.en) && nonEmpty(x.parentTipKo))
  variants.parentKo = full && all.every((x) => nonEmpty(x.parentKo) && nonEmpty(x.en)) && !!(v.open && v.point && v.link)
  variants.pip = full && all.every((x) => nonEmpty(x.pipKo)) && !!(v.pipOpen && v.pipPoint && v.pipLink)
  variants.later = full && all.every((x) => nonEmpty(x.laterLineKo))
  for (const [k, ok] of Object.entries(variants)) {
    if (ok) continue
    // 핍 판이 한국어 소리만 없어서 빠졌으면 경고(글로 보이는 핍)로 둔다.
    if (k === 'pip' && full && all.every((x) => nonEmpty(x.pipKo))) koWarn.push('variant.pip')
    else missing.push(`variant.${k}`)
  }
  const isl = islandEnglishCheck(guide, opts.bookWords, opts.storyWords)
  missing.push(...isl.blocking)
  return { ok: missing.length === 0, missing: [...new Set(missing)], variants, warnings: [...koWarn, ...isl.warnings] }
}

/** 모든 사람이 읽는 문장 — 금지 문구·안전 검사 대상. */
export function guideTexts(g: PlayGuidePack): string[] {
  const out = [g.learnKo, g.materialsKo, g.question?.promptKo, g.question?.promptEn, g.loop?.question_en, g.misconception?.childEn, g.misconception?.parentKo]
  for (const k of MOMENTS) {
    const x = g.moments?.[k]
    if (x) out.push(x.parentKo, x.parentTipKo, x.en, x.pipKo, x.laterLineKo, ...(x.replies ?? []))
  }
  return out.filter(nonEmpty)
}

/** 잇기 안전 — 불·칼·삼킬 수 있는 작은 물건·약품 표시나 낱말이 있으면 막는다. */
// 「이불」「불편」 같은 낱말 속 「불」은 위험이 아니다.
const HAZARD_WORDS = /(?<!이)불(?!편)|성냥|라이터|촛불|칼|가위|바늘|구슬|단추|동전|건전지|콩|약|세제|표백|락스|가스|fire|flame|lighter|match|candle|knife|scissors|needle|bead|marble|button|coin|battery|medicine|pill|bleach|chemical|gas/i
export function linkHazards(g: PlayGuidePack): string[] {
  const out: string[] = [...(g.hazards ?? [])]
  const l = g.moments?.link
  const linkText = [g.materialsKo, l?.parentKo, l?.parentTipKo, l?.pipKo, l?.en, ...(l?.replies ?? [])].filter(nonEmpty).join(' ')
  if (HAZARD_WORDS.test(linkText)) out.push('hazard_word')
  // 끈·줄은 목 감김 위험 — 「목」 안전 도움말이 함께 있어야 한다.
  if (/끈|줄넘기|노끈|리본|string|rope|ribbon/i.test(linkText) && !/목/.test(l?.parentTipKo ?? '')) out.push('cord_without_neck_tip')
  return out
}

export interface GateInput {
  guide: PlayGuidePack | undefined
  revision: number
  pageCount?: number
  rightsOk: boolean // 권리·출처
  usageOk: boolean // 쓰임 판정 확정
  wordsOk: boolean // 새 낱말 관문
  inCSample?: boolean // C 등급 표본에 든 책
  bookWords?: readonly string[] // 책 쪽 글(illustrations[].alt) — 섬 1~3 영어 검사
  storyWords?: readonly string[] // 이야기 낱말 관문 통과 낱말
}
export interface GateResult { ok: boolean; reasons: string[]; warnings?: string[] }

/** 제작에 손댄 모든 계정 — producer 와 editors. */
export function guideAuthors(g: PlayGuidePack): Set<string> {
  return new Set([...(g.editors ?? []), ...(g.producer ? [g.producer] : [])])
}

/** 승인된 현재 revision 검수만 센다. */
export function currentApprovals(g: PlayGuidePack, revision: number): GuideReview[] {
  return (g.reviews ?? []).filter((r) => r.revision === revision && r.decision === 'approved' && r.reviewer_kind !== 'ai_review')
}

/** 검수 계정 분리 — 제작자 ≠ 검수자, 영어 ≠ 사실. 위반 사유를 돌려준다. */
export function reviewSeparation(g: PlayGuidePack, revision: number): string[] {
  const out: string[] = []
  const ap = currentApprovals(g, revision)
  const authors = guideAuthors(g)
  for (const r of ap) if (authors.has(r.actor)) out.push(`self_review.${r.role}`)
  const en = ap.filter((r) => r.role === 'english').map((r) => r.actor)
  const fact = ap.filter((r) => r.role === 'fact').map((r) => r.actor)
  if (en.some((a) => fact.includes(a))) out.push('english_equals_fact')
  return out
}

/** 검수 하나를 더할 수 있는지(기록 쓰기 전 서버 검사). */
export function canReview(g: PlayGuidePack, actor: string, role: ReviewRole, revision: number): string | null {
  if (!g.producer) return '제작자 기록이 없습니다'
  if (guideAuthors(g).has(actor)) return '제작자와 다른 검수자가 필요합니다(내용을 고친 계정은 검수할 수 없습니다)'
  const ap = currentApprovals(g, revision)
  if (role === 'fact' && ap.some((r) => r.role === 'english' && r.actor === actor)) return '영어 검수와 다른 계정이어야 합니다'
  if (role === 'english' && ap.some((r) => r.role === 'fact' && r.actor === actor)) return '사실 검수와 다른 계정이어야 합니다'
  return null
}

/** 발행 관문(설계서 §7). */
export function guidePublishGate(input: GateInput): GateResult {
  const reasons: string[] = []
  const g = input.guide
  if (!g) return { ok: false, reasons: ['guide'] }
  if (!input.rightsOk) reasons.push('rights')
  if (!input.usageOk) reasons.push('usage')
  if (!input.wordsOk) reasons.push('words')
  // 제작자 기록·쪽 수가 없으면 계정 분리·근거 쪽 범위를 잴 수 없다(독립 검토 V1-2·V1-3).
  if (g.grade !== 'C' && !g.producer) reasons.push('producer')
  if (g.grade !== 'C' && !(typeof input.pageCount === 'number' && input.pageCount > 0)) reasons.push('page_count_unknown')
  const rd = guideReadiness(g, { pageCount: input.pageCount, bookWords: input.bookWords, storyWords: input.storyWords })
  // 섬 낱말 밖 영어는 ready. 없이 그대로 싣는다(english_outside_island:<낱말>).
  reasons.push(...rd.missing.map((m) => (m.startsWith('english_outside_island:') || m.startsWith('story_word_ungated:') ? m : `ready.${m}`)))
  const banned = guideTexts(g).flatMap(bannedPhrases)
  if (banned.length) reasons.push('banned_phrase')
  // 안전은 등급과 무관하다(C 도 잇기 재료를 보여 줄 수 있다).
  const hz = linkHazards(g)
  if (hz.length) reasons.push(...hz.map((h) => `hazard.${h}`))
  reasons.push(...reviewSeparation(g, input.revision))
  const authors = guideAuthors(g)
  const ap = currentApprovals(g, input.revision).filter((r) => !authors.has(r.actor))
  const has = (role: ReviewRole) => ap.some((r) => r.role === role)
  const toneOk = ap.some((r) => r.role === 'tone_safety' && r.safetyChecklist === true)
  const simOk = ap.some((r) => r.similarityOk === true)
  if (g.grade === 'C') {
    if (input.inCSample && !(has('english') && toneOk)) reasons.push('review.sample')
  } else {
    if (!has('english')) reasons.push('review.english')
    if (!toneOk) reasons.push('review.tone_safety')
    if (!simOk) reasons.push('review.similarity')
    if ((g.grade === 'A' || g.hasFacts) && !has('fact')) reasons.push('review.fact')
    if (g.grade === 'A' && g.isExplorationUnit && (g.explorationSteps ?? 0) < 5) reasons.push('exploration_steps')
  }
  // 경고(발행은 막지 않음) — 근거 쪽이 표지·첫 쪽이면 세기·찾기의 답이 미리 보인다.
  // 한국어 소리 경고는 발행에서는 여전히 막는다(게이트는 완화하지 않음).
  reasons.push(...(rd.warnings ?? []).filter((w) => KO_VOICE_WARNINGS.has(w)).map((w) => `ready.${w}`))
  const warnings: string[] = (rd.warnings ?? []).filter((w) => !KO_VOICE_WARNINGS.has(w))
  if (g.loop && g.loop.evidence_page === 0 && (g.loop.kind === "find_count" || g.loop.kind === "sort_pattern")) warnings.push("loop.evidence_on_first_page")
  // 섬 1~3: 생각 바꾸기·「정말일까?」를 필수로 걸지 않는다(readiness 가 요구하지 않음을 확인).
  return { ok: reasons.length === 0, reasons: [...new Set(reasons)], warnings }
}

/** 옛 guardian 값 → guide 칸 보기용(옛 값은 지우지 않는다). */
export function guardianToGuideView(guardian: { talkKo?: string; answerEn?: string; missionKo?: string } | undefined): Partial<Record<MomentKey, Partial<GuideMoment>>> {
  if (!guardian) return {}
  return {
    point: { parentKo: guardian.talkKo, en: guardian.answerEn },
    link: { parentKo: guardian.missionKo },
  }
}

/** 되먹임 값 계약(설계서 §8) — Play 가 책마다 보낼 집계. 아이 이름과 묶지 않는다. */
export interface GuideFeedbackAggregate {
  bookId: string
  children: number
  leadShare: { parent: number; pip: number; later: number }
  openChoiceShare: Record<string, number> // 그림 쪽 번호 → 비율
  /** 답을 바꾼 비율 — why 이상 유형에만 쓴다. */
  pointChangedShare: number
  loopKind?: LoopKind
  /** 어림과 확인이 달랐던 비율 */
  estimateDiffShare?: number
  /** 확인을 한 번에 맞힌 비율 */
  checkFirstTryShare?: number
  linkDidItShare: number
  parentReplyShare: number
  finishedShare: number
  prelearnedFirstCorrect: number
}
export type FeedbackStatus = 'unmeasured' | 'too_few' | 'ok' | 'skewed'
export function feedbackStatus(a: GuideFeedbackAggregate | undefined): FeedbackStatus {
  if (!a) return 'unmeasured'
  if (a.children < GUIDE_DEFAULTS.feedbackMinChildren) return 'too_few'
  return Object.values(a.openChoiceShare).some((s) => s > GUIDE_DEFAULTS.choiceSkewLimit) ? 'skewed' : 'ok'
}
