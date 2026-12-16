// apps/web/src/lib/play-factory/premeet-split.ts
//
// 가르치는 낱말과 만나는 낱말(PLAY_STORYWEAVER_STEM_DESIGN 「보완 (2026-12-16 실측 반영)」 낱말) — 순수 함수.
// · 꾸러미의 미리 만날 낱말(elements.premeet.words) = 가르치는 낱말, 최대 8(줄거리에 꼭 필요한 것만).
// · 나머지 새 낱말 = 만나는 낱말(elements.premeet.met) — 그림·문장으로 만나고 따로 가르치지 않는다.
// · 다리 판정 = 만나는 낱말이 본문의 5%를 넘으면(본문 길이를 모르면 11개 초과).
// · 하루 새 낱말 상한은 가르치는 낱말에만 건다 — 아이 쪽(story-meet.planStoryMeet)은 premeet.words 만 받으므로
//   만나는 낱말을 words 에 넣지 않는 것이 곧 그 규칙이다. dailyTaughtCount 는 어드민 집계용.

import { USAGE_DEFAULTS } from '@/lib/play-content/storyweaver-usage'

import { readPremeet, type PremeetMaterial, type PremeetWord, type WordLayer } from './story-words'

/** 가르치는 낱말 상한(본문 §3.4 의 8 — 보완에서 가르치는 낱말에만 건다). */
export const PREMEET_TAUGHT_MAX: number = USAGE_DEFAULTS.preteachMax
/** 만나는 낱말 비율(%) 다리 기준 */
export const MET_BRIDGE_PCT: number = USAGE_DEFAULTS.contextMaxPct
/** 본문 길이를 모를 때 만나는 낱말 수 다리 기준 */
export const MET_BRIDGE_COUNT: number = USAGE_DEFAULTS.contextMaxCount

/** 꾸러미 premeet + 만나는 낱말 칸 */
export interface PremeetSplit extends PremeetMaterial {
  /** 만나는 낱말(소문자·가나다순·가르치는 낱말과 겹치지 않음) */
  met: string[]
}

/** 다리 책이 필요한가 — 만나는 낱말 수 기준(가르치는 낱말은 세지 않는다). tokens = 본문 낱말 수. */
export function metNeedsBridge(metCount: number, tokens: number | null | undefined): boolean {
  if (metCount <= 0) return false
  if (tokens && tokens > 0) return (100 * metCount) / tokens > MET_BRIDGE_PCT
  return metCount > MET_BRIDGE_COUNT
}

export interface PremeetCandidate {
  word: string
  /** 처음 나오는 쪽(1부터) */
  page: number
  layer?: WordLayer
  clips?: [string, string]
  read_as?: string
}

const norm = (w: string) => w.trim().toLowerCase()

/**
 * 책의 새 낱말을 가르치는 낱말(최대 8)과 만나는 낱말로 나눈다.
 * taught = 큐레이터가 고른 가르치는 낱말(차례 유지). 책의 새 낱말이 아닌 것은 버리고, 8을 넘는 것과 고르지 않은 새 낱말은 만나는 낱말.
 * names = 따로 소개하는 이름(어느 쪽 수에도 넣지 않는다). tokens = 본문 낱말 수(다리 판정 분모).
 */
export function splitPremeet(
  newWords: readonly PremeetCandidate[],
  taught: readonly string[],
  names: readonly string[] = [],
  tokens?: number | null,
): { premeet: PremeetSplit; bridge: boolean; dropped: string[] } {
  const nameSet = new Set(names.map(norm))
  const byWord = new Map<string, PremeetCandidate>()
  for (const w of newWords) {
    const k = norm(w.word)
    if (k && !nameSet.has(k) && !byWord.has(k)) byWord.set(k, w)
  }
  const words: PremeetWord[] = []
  const dropped: string[] = []
  for (const t of taught) {
    const k = norm(t)
    const c = byWord.get(k)
    if (!c) { if (k && !nameSet.has(k)) dropped.push(k); continue }
    if (words.length >= PREMEET_TAUGHT_MAX || words.some((w) => w.word === k)) continue
    words.push({
      word: k,
      layer: c.layer ?? 'story',
      page: Number.isInteger(c.page) && c.page >= 1 ? c.page : 1,
      ...(c.clips ? { clips: c.clips } : {}),
      ...(c.read_as ? { read_as: c.read_as } : {}),
    })
  }
  const taughtSet = new Set(words.map((w) => w.word))
  const met = [...byWord.keys()].filter((k) => !taughtSet.has(k)).sort()
  return { premeet: { words, names: names.filter((n) => n.trim()), met }, bridge: metNeedsBridge(met.length, tokens), dropped }
}

/**
 * elements.premeet 를 가르치는/만나는 낱말로 읽는다. 판 1~3 꾸러미(met 칸 없음)도 읽힌다.
 * 8을 넘겨 들어온 가르치는 낱말은 만나는 낱말로 내린다.
 */
export function readPremeetSplit(elements: unknown): PremeetSplit {
  const base = readPremeet(elements)
  const words = base.words.slice(0, PREMEET_TAUGHT_MAX)
  const taughtSet = new Set(words.map((w) => w.word))
  const p = elements && typeof elements === 'object' ? (elements as { premeet?: { met?: unknown } }).premeet : undefined
  const rawMet = p && typeof p === 'object' && Array.isArray(p.met) ? p.met.filter((m): m is string => typeof m === 'string') : []
  const met = [...new Set([...base.words.slice(PREMEET_TAUGHT_MAX).map((w) => w.word), ...rawMet.map(norm)])].filter((m) => m && !taughtSet.has(m)).sort()
  return { ...base, words, met }
}

/** 꾸러미 premeet 형식 검사(어드민 발행 전) — 문제 목록. */
export function checkPremeetSplit(elements: unknown): string[] {
  const p = elements && typeof elements === 'object' ? (elements as { premeet?: unknown }).premeet : undefined
  if (p === undefined) return []
  if (!p || typeof p !== 'object' || !Array.isArray((p as { words?: unknown }).words)) return ['미리 만날 낱말: 목록 필요']
  const issues: string[] = []
  const words = ((p as { words: unknown[] }).words).map((w) => (w && typeof w === 'object' && typeof (w as { word?: unknown }).word === 'string' ? norm((w as { word: string }).word) : ''))
  if (words.length > PREMEET_TAUGHT_MAX) issues.push(`가르치는 낱말: 최대 ${PREMEET_TAUGHT_MAX}개(나머지는 만나는 낱말 met 으로)`)
  const met = (p as { met?: unknown }).met
  if (met !== undefined) {
    if (!Array.isArray(met) || !met.every((m) => typeof m === 'string' && m.trim().length > 0 && m.length <= 40)) issues.push('만나는 낱말: 낱말 목록')
    else if (met.some((m) => words.includes(norm(m)))) issues.push('만나는 낱말: 가르치는 낱말과 겹친다')
  }
  return issues
}

/**
 * 하루 새 낱말 상한에 드는 수 — 오늘 펼친 꾸러미들의 가르치는 낱말 중 아직 모르는 것만(만나는 낱말은 세지 않는다).
 * known = 아이가 이미 아는 낱말(소문자).
 */
export function dailyTaughtCount(bundles: readonly unknown[], known: ReadonlySet<string> = new Set()): number {
  const seen = new Set<string>()
  for (const e of bundles) for (const w of readPremeetSplit(e).words) if (!known.has(w.word)) seen.add(w.word)
  return seen.size
}
