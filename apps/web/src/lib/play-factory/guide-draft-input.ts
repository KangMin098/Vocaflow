// apps/web/src/lib/play-factory/guide-draft-input.ts
// 이끎 초안(L2, 2판) — 생성 입력을 조립하는 단 한 곳, 고리 유형 판정, 쪽 주석 초안(미확정), 초안 규칙.
// 순서(지시문 C3): ① classifyLoop → ② 질문·근거 쪽 → ③ draftPageNotes(미확정) → ④ momentsFromLoop(guide-templates).
// 정본 PLAY_GUIDE_PACK_CURATION_DESIGN §5 · 지시문 §2.
// 허용 목록 밖의 값(수업안·교사 안내 문장, usage_en 등)이 들어오면 조립 단계에서 실패한다.
// 상대 경로만 쓴다 — scripts/play/guide 의 드레인이 tsx 로 그대로 불러 쓴다.

import {
  ABILITY_TAGS,
  ACTIVITY_KINDS,
  LOOP_KINDS,
  LOOP_RULES,
  MOMENTS,
  type AbilityTag,
  type ActivityKind,
  type LoopKind,
  type PageNoteItem,
  type PageNotes,
  type PlayGuidePack,
} from './guide-pack'
import { surfaceWords } from '../play-content/word-tokens'

export interface DraftPage {
  page: number // 0부터 — 꾸러미 쪽 번호와 같다
  text: string // 책 본문
  alt: string // 그 쪽 그림 설명(대체 글)
}

export interface GuideDraftInput {
  bookId: string
  island: number
  topic: string
  pages: DraftPage[]
  islandWords: string[]
  activityKinds: ActivityKind[]
  abilityTags: AbilityTag[]
}

/** 허용 키. 식별자(bookId·island) 외에는 설계서 §5 의 여섯 입력뿐이다. */
export const DRAFT_INPUT_KEYS = ['bookId', 'island', 'topic', 'pages', 'islandWords', 'activityKinds', 'abilityTags'] as const
const PAGE_KEYS = ['page', 'text', 'alt'] as const

export class DraftInputError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, name: string, allowEmpty = false): string => {
  if (typeof v !== 'string' || (!allowEmpty && !v.trim())) throw new DraftInputError(`${name}: 문자열이 아닙니다`)
  return v
}
function onlyKeys(o: Record<string, unknown>, allowed: readonly string[], where: string) {
  const extra = Object.keys(o).filter((k) => !allowed.includes(k))
  if (extra.length) throw new DraftInputError(`${where}: 허용 목록 밖의 값 — ${extra.join(', ')}`)
}

/** 생성 입력 조립. 모르는 키·잘못된 후보가 있으면 던진다. 결과는 새 객체(원본 참조 없음). */
export function buildGuideDraftInput(raw: unknown): GuideDraftInput {
  if (!isObj(raw)) throw new DraftInputError('입력이 객체가 아닙니다')
  onlyKeys(raw, DRAFT_INPUT_KEYS, 'input')
  const island = raw.island
  if (typeof island !== 'number' || !Number.isInteger(island) || island < 1 || island > 6) throw new DraftInputError('island: 1~6')
  if (!Array.isArray(raw.pages) || raw.pages.length === 0) throw new DraftInputError('pages: 비었습니다')
  const pages = raw.pages.map((p, i): DraftPage => {
    if (!isObj(p)) throw new DraftInputError(`pages[${i}]: 객체가 아닙니다`)
    onlyKeys(p, PAGE_KEYS, `pages[${i}]`)
    if (typeof p.page !== 'number' || !Number.isInteger(p.page) || p.page < 0) throw new DraftInputError(`pages[${i}].page`)
    return { page: p.page, text: str(p.text, `pages[${i}].text`, true), alt: str(p.alt, `pages[${i}].alt`, true) }
  })
  const list = (v: unknown, name: string): string[] => {
    if (!Array.isArray(v)) throw new DraftInputError(`${name}: 배열이 아닙니다`)
    return v.map((x, i) => str(x, `${name}[${i}]`))
  }
  const kinds = list(raw.activityKinds, 'activityKinds')
  const badK = kinds.filter((k) => !(ACTIVITY_KINDS as readonly string[]).includes(k))
  if (badK.length) throw new DraftInputError(`activityKinds: 모르는 유형 — ${badK.join(', ')}`)
  const tags = list(raw.abilityTags, 'abilityTags')
  const badT = tags.filter((k) => !(ABILITY_TAGS as readonly string[]).includes(k))
  if (badT.length) throw new DraftInputError(`abilityTags: 모르는 표시 — ${badT.join(', ')}`)
  return {
    bookId: str(raw.bookId, 'bookId'),
    island,
    topic: str(raw.topic, 'topic'),
    pages,
    islandWords: list(raw.islandWords, 'islandWords'),
    activityKinds: kinds as ActivityKind[],
    abilityTags: tags as AbilityTag[],
  }
}

// ── ① 고리 유형 판정 ─────────────────────────────────────────────────────
const NUM_WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const NUM_RE = new RegExp(`\\b(?:${NUM_WORDS.join('|')}|\\d+)\\b`, 'gi')
const HOW_MANY_RE = /\bhow\s+many\b/gi
const SHAPE_RE = /\b(?:same|different|circle|square|triangle|cube|cone|cylinder|sphere|shape|pattern|stripes?|next)\b/gi
const COMPARE_RE = /\b(?:long|longer|longest|short|shorter|tall|taller|tallest|big|bigger|biggest|small|smaller|first|then|last|more|less|fewer)\b/gi
const WHY_RE = /\b(?:why|because)\b/gi
const COUNTABLE_ALT_RE = new RegExp(`\\b(?:${NUM_WORDS.join('|')}|\\d+|many)\\s+[a-z]+s\\b`, 'gi')

const countRe = (re: RegExp, s: string) => (s.match(re) ?? []).length

/** 쪽마다 되풀이되는 문장 틀 — 첫 두 낱말이 3쪽 이상에서 같은 것. */
function repeatedFrame(pages: DraftPage[]): { frame: string; pages: number } | null {
  const m = new Map<string, number>()
  for (const p of pages) {
    // 겉 낱말(surfaceWords) — 문장 틀은 글에 보이는 꼴 그대로(don't 한 낱말), 굽은 따옴표도 같게.
    const w = surfaceWords(p.text)
    if (w.length < 2) continue
    const f = w.slice(0, 2).join(' ')
    m.set(f, (m.get(f) ?? 0) + 1)
  }
  let best: { frame: string; pages: number } | null = null
  for (const [frame, n] of m) if (n >= 3 && (!best || n > best.pages)) best = { frame, pages: n }
  return best
}

export interface LoopClassification {
  kind: LoopKind
  signals: string[]
  reason: string
  scores: Record<LoopKind, number>
}

/**
 * 고리 유형 판정(초안). 신호: 수 낱말 수·「How many」 꼴·되풀이 문장 틀·모양/크기/순서 낱말·그림 설명 속 셀 수 있는 것.
 * 대상 섬보다 가장 낮은 섬이 높은 유형은 고르지 않는다. 신호와 사유를 남긴다 — 사람이 확정한다.
 */
export function classifyLoop(input: Pick<GuideDraftInput, 'pages' | 'island'>): LoopClassification {
  const text = input.pages.map((p) => p.text).join('\n')
  const alt = input.pages.map((p) => p.alt).join('\n')
  const nums = countRe(NUM_RE, text)
  const howMany = countRe(HOW_MANY_RE, text) + countRe(HOW_MANY_RE, alt)
  const shape = countRe(SHAPE_RE, text) + countRe(SHAPE_RE, alt)
  const compare = countRe(COMPARE_RE, text)
  const why = countRe(WHY_RE, text)
  const altCount = countRe(COUNTABLE_ALT_RE, alt)
  const frame = repeatedFrame(input.pages)

  const signals: string[] = []
  if (nums) signals.push(`number_words:${nums}`)
  if (howMany) signals.push(`how_many:${howMany}`)
  if (frame) signals.push(`repeated_frame:"${frame.frame}"x${frame.pages}`)
  if (shape) signals.push(`shape_pattern_words:${shape}`)
  if (compare) signals.push(`size_order_words:${compare}`)
  if (altCount) signals.push(`alt_countable:${altCount}`)
  if (why) signals.push(`why_because:${why}`)

  const scores: Record<LoopKind, number> = {
    find_count: nums + 3 * howMany + 2 * altCount,
    sort_pattern: 2 * shape + (frame ? frame.pages : 0),
    compare_order: 2 * compare,
    why: 2 * why,
    compare_explain: howMany && compare ? 2 * Math.min(howMany, compare) : 0,
    investigate: 0,
  }
  const eligible = LOOP_KINDS.filter((k) => LOOP_RULES[k].lowestIsland <= input.island)
  let kind: LoopKind = 'find_count'
  for (const k of eligible) if (scores[k] > scores[kind]) kind = k
  const top = scores[kind]
  const reason = top === 0
    ? `신호 없음 — 섬 ${input.island} 기본 find_count(그림 속 찾기). 사람이 본문·그림을 보고 정한다`
    : `섬 ${input.island} 이하 유형 가운데 ${kind} 점수 ${top}이 가장 높다(${signals.join(', ')})`
  return { kind, signals, reason, scores }
}

// ── ③ 쪽 주석 초안 ───────────────────────────────────────────────────────
/**
 * 쪽 주석 초안 — 언제나 미확정(confirmed_by·confirmed_at 없음). 사람이 그림을 보고 자리·수를 확정하기 전에는
 * 확인 활동과 정답이 서지 않는다(관문이 page_notes.unconfirmed 로 막는다). why 는 주석이 필요 없어 undefined.
 */
export function draftPageNotes(kind: LoopKind, page: number, items: PageNoteItem[], extra: Pick<PageNotes, 'count' | 'pairs' | 'order'> = {}): PageNotes | undefined {
  if (!LOOP_RULES[kind].needsNotes) return undefined
  const notes: PageNotes = { page, items: items.map((i) => ({ ...i })) }
  if (extra.count !== undefined) notes.count = extra.count
  else if (kind === 'find_count') notes.count = items.length
  if (extra.pairs) notes.pairs = extra.pairs.map((p) => [p[0], p[1]] as [string, string])
  if (extra.order) notes.order = [...extra.order]
  return notes
}

// ── 초안 규칙 ────────────────────────────────────────────────────────────
export interface DraftRulesResult {
  guide: PlayGuidePack
  /** 버린 재료와 고친 규칙 — 「초안에서 버려진 비율」 집계용(DRAFT_FIXES 는 고침). */
  dropped: string[]
  /** 근거 검사 대상이었던 재료 수(고리·1판 질문·헷갈리는 생각). */
  candidates: number
}

/** 버림이 아니라 고침으로 세는 항목(버린 비율에서 뺀다). */
export const DRAFT_FIXES: ReadonlySet<string> = new Set([
  'page_notes.confirm_stripped',
  'moments.open.free_question',
  'moments.point.free_question',
  'moments.link.free_question',
])

/**
 * 초안 규칙:
 * - 고리: 근거 쪽이 책 범위 밖이거나 유형이 섬보다 높으면 버린다.
 * - 쪽 주석: 초안에는 확정 표시를 두지 않는다(있으면 걷는다). 고리 근거 쪽과 다르면 버린다.
 * - 세 순간: 순간별 자유 질문(pick)을 걷고 기록한다 — 열기·짚기는 고리를 쓰고 잇기는 did_it.
 * - 1판 질문·헷갈리는 생각: 근거 쪽이 없거나 범위 밖이면 버린다. 섬 1~3 은 헷갈리는 생각을 두지 않는다.
 * 원본은 바꾸지 않는다.
 */
export function applyDraftRules(draft: PlayGuidePack, opts: { pageCount: number }): DraftRulesResult {
  const guide: PlayGuidePack = structuredClone(draft)
  const dropped: string[] = []
  let candidates = 0
  const inPage = (p: unknown) => typeof p === 'number' && Number.isInteger(p) && p >= 0 && p < opts.pageCount
  const validEvidence = (ev: unknown) => Array.isArray(ev) && ev.length > 0 && ev.every(inPage)

  if (guide.loop) {
    candidates++
    const rule = LOOP_RULES[guide.loop.kind]
    if (!rule) { dropped.push('loop.kind'); delete guide.loop }
    else if (!inPage(guide.loop.evidence_page)) { dropped.push('loop.no_evidence'); delete guide.loop }
    else if (guide.island < rule.lowestIsland) { dropped.push('loop.island_too_low'); delete guide.loop }
  }
  if (guide.page_notes) {
    if (guide.page_notes.confirmed_by || guide.page_notes.confirmed_at) {
      delete guide.page_notes.confirmed_by
      delete guide.page_notes.confirmed_at
      dropped.push('page_notes.confirm_stripped')
    }
    if (!guide.loop || guide.page_notes.page !== guide.loop.evidence_page || !LOOP_RULES[guide.loop.kind].needsNotes) {
      dropped.push('page_notes.no_loop_page')
      delete guide.page_notes
    }
  }
  for (const k of MOMENTS) {
    const m = guide.moments?.[k]
    if (m?.answer?.kind !== 'pick') continue
    dropped.push(`moments.${k}.free_question`)
    if (k === 'link') m.answer = { kind: 'did_it' }
    else delete m.answer
  }
  if (guide.question) {
    candidates++
    const q = guide.question
    if (!validEvidence(q.evidencePages)) { dropped.push('question.no_evidence'); delete guide.question }
    else if (!Array.isArray(q.pictures) || !q.pictures.every(inPage) || !q.pictures.includes(q.answer)) { dropped.push('question.bad_pictures'); delete guide.question }
  }
  if (guide.misconception) {
    candidates++
    if (guide.island <= 3) { dropped.push('misconception.island_rule'); delete guide.misconception }
    else if (!validEvidence(guide.misconception.evidencePages)) { dropped.push('misconception.no_evidence'); delete guide.misconception }
  }
  return { guide, dropped, candidates }
}
