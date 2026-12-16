// apps/web/src/lib/play-factory/loop-classify.ts
// 책의 고리 유형 판정 초안(C6) — 순수·결정적. 정본 docs/vocaflow-2.0/PLAY_GUIDE_PACK_CURATION_DESIGN.md §2.1a.
// 쪽 글(text)과 그림 설명(alt)에서 신호를 세어 고리 유형 하나와 가장 낮은 섬을 고른다. 결과는 언제나 초안(status 'draft')이며
// 사람이 확정한다. 저장 자리는 library_books.curation_metadata.play_loop(jsonb 키 — 마이그레이션 없음).
// 이 모듈은 쓰지 않는다 — 값 쓰기는 일괄 실행 승인 규칙을 따른다.

import { LOOP_KINDS, LOOP_RULES, type LoopKind } from './guide-pack'

export type PlayLoopStatus = 'draft' | 'confirmed'
export interface PlayLoopMeta {
  kind: LoopKind | null // 신호가 모자라면 null(판정 보류)
  lowest_island: number | null
  signals: string[]
  status: PlayLoopStatus
}
export interface LoopClassifyInput { title: string; pages: readonly { text?: string | null; alt?: string | null }[] }

const NUMBER_WORDS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'twenty']
const NUMBER_RE = new RegExp(`\\b(?:${NUMBER_WORDS.join('|')}|[2-9]|1[0-9]|20)\\b`, 'gi')
const COUNTABLE_RE = new RegExp(`\\b(?:${NUMBER_WORDS.join('|')}|[2-9]|1[0-9]|20)\\s+(?:[a-z]+\\s+)?[a-z]+s\\b`, 'gi')
const HOW_MANY_RE = /\bhow\s+many\b|\bcount(?:s|ed|ing)?\b/gi
const SHAPE_SAME_RE = /\b(?:same|different|alike|match(?:es)?|pattern|shapes?|circles?|squares?|triangles?|rectangles?|cubes?|cones?|spheres?|cylinders?|stripes?|spots?|next)\b/gi
const SIZE_ORDER_RE = /\b(?:long(?:er|est)?|short(?:er|est)?|big(?:ger|gest)?|small(?:er|est)?|tall(?:er|est)?|tiny|huge|first|second|third|last|then|heav(?:y|ier|iest)|light(?:er|est)?|more|less|fewer)\b/gi
const WHY_RE = /\b(?:why|because)\b/gi

/**
 * 견주기·차례 점수(W4 2026-12-16): 낱말 수를 세면 then·more·last·big 같은 이야기 연결어가 긴 책에서 쌓여 부풀었다
 * (표본 20권 그림 확인 일치 4/20). 대신 짧은 쪽(낱말 ≤ COMPARE_PAGE_MAX_WORDS)에 크기·길이·무게·서수 낱말이 있는 **쪽 수**를 센다.
 * then·more·less·fewer·last 는 뺀다(서사 연결어). 같은 표본 일치 16/20(규칙을 그 표본으로 골랐다).
 * 새 표본 20권 재확인(2026-12-16, 두 AI 쪽 그림 판정 19/20 일치): 일치 14/20 — 오탐 6권은 first·second 서사(요리 놀이)와
 * 큰 구멍·긴 풀 같은 지나가는 형용사가 3쪽에 걸린 책이었다. 서수를 빼고 쪽 수 문턱을 COMPARE_MIN_PAGES 로 올려
 * 두 표본 합 35/40(옛 표본 17 · 새 표본 18). 차례 낱말은 그림 근거가 약해 이 신호에서 뺀다.
 */
const COMPARE_PAGE_RE = /\b(?:long(?:er|est)?|short(?:er|est)?|big(?:ger|gest)?|small(?:er|est)?|tall(?:er|est)?|tiny|huge|heav(?:y|ier|iest)|light(?:er|est)?)\b/i
export const COMPARE_PAGE_MAX_WORDS = 35
export const COMPARE_MIN_PAGES = 4

const count = (text: string, re: RegExp) => (text.match(re) ?? []).length

/** 쪽 머리말 반복(같은 첫 세 낱말로 시작하는 쪽 수의 최댓값과 그 머리말). */
export function repeatedFrame(pages: readonly string[]): { frame: string; pages: number } | null {
  const tally = new Map<string, number>()
  for (const p of pages) {
    const words = p.toLowerCase().replace(/[^a-z\s']/g, ' ').split(/\s+/).filter(Boolean)
    if (words.length < 3) continue
    const k = words.slice(0, 3).join(' ')
    tally.set(k, (tally.get(k) ?? 0) + 1)
  }
  let best: { frame: string; pages: number } | null = null
  for (const [frame, n] of [...tally.entries()].sort((a, b) => a[0].localeCompare(b[0]))) if (n >= 3 && (!best || n > best.pages)) best = { frame, pages: n }
  return best
}

/** 판정에 필요한 최소 점수 — 그 아래면 kind=null(사람이 본다). */
export const LOOP_MIN_SCORE = 3

export function classifyBookLoop(input: LoopClassifyInput): PlayLoopMeta {
  const pageTexts = input.pages.map((p) => [p.text, p.alt].filter((s): s is string => typeof s === 'string' && s.trim().length > 0).join(' '))
  const all = [input.title, ...pageTexts].join(' \n ')
  const numbers = count(all, NUMBER_RE)
  const howMany = count(all, HOW_MANY_RE)
  const countable = count(all, COUNTABLE_RE)
  const shapeSame = count(all, SHAPE_SAME_RE)
  const sizeOrder = count(all, SIZE_ORDER_RE)
  const why = count(all, WHY_RE)
  const frame = repeatedFrame(input.pages.map((p) => p.text ?? ''))
  const comparePages = pageTexts.filter((t) => t.split(/\s+/).filter(Boolean).length <= COMPARE_PAGE_MAX_WORDS && COMPARE_PAGE_RE.test(t)).length

  const signals: string[] = []
  if (numbers) signals.push(`number_words:${numbers}`)
  if (howMany) signals.push(`how_many:${howMany}`)
  if (countable) signals.push(`countable:${countable}`)
  if (shapeSame) signals.push(`shape_same:${shapeSame}`)
  if (sizeOrder) signals.push(`size_order:${sizeOrder}`)
  if (comparePages) signals.push(`compare_pages:${comparePages}`)
  if (why) signals.push(`why:${why}`)
  if (frame) signals.push(`frame:${frame.frame}x${frame.pages}`)

  const score: Partial<Record<LoopKind, number>> = {
    find_count: numbers + 2 * howMany + countable,
    sort_pattern: shapeSame + (frame ? 2 : 0),
    compare_order: comparePages >= COMPARE_MIN_PAGES ? comparePages : 0,
    why: why,
  }
  // 동점은 낮은 섬(LOOP_KINDS 순서)을 고른다.
  let kind: LoopKind | null = null
  let best = LOOP_MIN_SCORE - 1
  for (const k of LOOP_KINDS) {
    const s = score[k] ?? 0
    if (s > best) { best = s; kind = k }
  }
  return { kind, lowest_island: kind ? LOOP_RULES[kind].lowestIsland : null, signals, status: 'draft' }
}

/** 저장된 curation_metadata.play_loop → 검증된 값(모양이 틀리면 null). */
export function parsePlayLoop(v: unknown): PlayLoopMeta | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const kind = typeof o.kind === 'string' && (LOOP_KINDS as readonly string[]).includes(o.kind) ? (o.kind as LoopKind) : null
  const status: PlayLoopStatus = o.status === 'confirmed' ? 'confirmed' : 'draft'
  const isl = typeof o.lowest_island === 'number' && Number.isInteger(o.lowest_island) && o.lowest_island >= 1 && o.lowest_island <= 6 ? o.lowest_island : kind ? LOOP_RULES[kind].lowestIsland : null
  const signals = Array.isArray(o.signals) ? o.signals.filter((s): s is string => typeof s === 'string') : []
  return { kind, lowest_island: isl, signals, status }
}

/** 큐레이션 목록 필터 — loop: 유형 id | 'none'(판정 없음) | 'draft' | 'confirmed', island: 1~6. */
export interface LoopFilter { loop?: string | null; island?: number | null }
export function matchesLoopFilter(meta: PlayLoopMeta | null | undefined, f: LoopFilter): boolean {
  if (f.loop) {
    if (f.loop === 'none') { if (meta?.kind) return false }
    else if (f.loop === 'draft' || f.loop === 'confirmed') { if (!meta?.kind || meta.status !== f.loop) return false }
    else if (meta?.kind !== f.loop) return false
  }
  if (f.island && meta?.lowest_island !== f.island) return false
  return true
}

export const LOOP_KIND_KO: Record<LoopKind, string> = {
  find_count: '찾기·세기', sort_pattern: '모으기·잇기', compare_order: '견주기·차례', why: '까닭', compare_explain: '견주어 말하기', investigate: '알아보기',
}
