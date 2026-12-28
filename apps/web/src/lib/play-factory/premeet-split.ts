// apps/web/src/lib/play-factory/premeet-split.ts
//
// 가르치는 낱말과 만나는 낱말(PLAY_STORYWEAVER_STEM_DESIGN 「보완 (2026-12-16 실측 반영)」 낱말) — 순수 함수.
// · 꾸러미의 미리 만날 낱말(elements.premeet.words) = 가르치는 낱말, 최대 8(줄거리에 꼭 필요한 것만).
// · 나머지 새 낱말 = 만나는 낱말(elements.premeet.met) — 그림·문장으로 만나고 따로 가르치지 않는다.
// · 다리 판정(PLAY_BRIDGE_PROPOSAL 채택 2026-12-16) = 만나는 낱말 가운데 기능어·조각/소리말·이름·그림 낱말장으로 만나는
//   그림 가능 낱말을 뺀 나머지(그림 불가 내용 낱말)가 본문 낱말의 단계별 기준(1단계 10% · 2~3단계 15% · 모름 10%)을 넘으면.
//   본문 길이를 모르면 11개 초과.
// · 하루 새 낱말 상한은 가르치는 낱말에만 건다 — 아이 쪽(story-meet.planStoryMeet)은 premeet.words 만 받으므로
//   만나는 낱말을 words 에 넣지 않는 것이 곧 그 규칙이다. dailyTaughtCount 는 어드민 집계용.

import { USAGE_DEFAULTS } from '@/lib/play-content/storyweaver-usage'

import { FUNCTION_WORDS } from './book-workbench'
import { normalizeQuotes } from '@/lib/play-content/word-tokens'
import picturableAi from './bridge-picturable-ai-20261216.json'
import { judgeNames, normalizeNameText } from './name-words'
import { readPremeet, type PremeetMaterial, type PremeetWord, type WordLayer } from './story-words'

/** 가르치는 낱말 상한(본문 §3.4 의 8 — 보완에서 가르치는 낱말에만 건다). */
export const PREMEET_TAUGHT_MAX: number = USAGE_DEFAULTS.preteachMax
/** 단계별 다리 기준(%) — 그림 불가 내용 낱말 수 / 본문 낱말 수. 단계를 모르면 엄격한 쪽(MET_BRIDGE_PCT). */
export const MET_BRIDGE_PCT_BY_STAGE: Readonly<Record<number, number>> = { 1: 10, 2: 15, 3: 15 }
/** 단계를 모를 때(또는 표에 없는 단계) 쓰는 다리 기준(%) — 가장 엄격한 1단계 값. */
export const MET_BRIDGE_PCT: number = 10
/** 본문 길이를 모를 때 만나는 낱말 수 다리 기준 */
export const MET_BRIDGE_COUNT: number = USAGE_DEFAULTS.contextMaxCount

/** 꾸러미 premeet + 만나는 낱말 칸 */
export interface PremeetSplit extends PremeetMaterial {
  /** 만나는 낱말(소문자·가나다순·가르치는 낱말과 겹치지 않음) */
  met: string[]
}

/** 만나는 낱말 기능어 보충 — FUNCTION_WORDS(book-workbench) 에 없는 뼈대 낱말. 어퍼스트로피 줄임말은 규칙으로 뺀다. */
export const MET_FUNCTION_EXTRA: ReadonlySet<string> = new Set(('about around away through near each every other another only even still again ' +
  'now which said says say get got go went come came make made well sure maybe more best last little good right something things thing').split(' '))
/** 소리말(의성어·감탄) — 원형 사전 판정과 따로 둔다. 세 글자 반복(brrr·whooosh)은 규칙으로 뺀다. */
export const MET_SOUND_WORDS: ReadonlySet<string> = new Set(('oho kay eh hee uh tak thaka thai bippity boom bop diddly din dooby doop khatak potch whump yay yippee yum slurp croak meow ' +
  'hrrrm grrmph ffehh').split(' '))
/** 토큰화 토막(줄바꿈·하이픈에서 잘린 조각) — 2026-12-16 개발 12권 실측. 분석 단계 원인 수정 전까지 뺀다. */
export const MET_TOKEN_FRAGMENTS: ReadonlySet<string> = new Set('gry hun ing shi ver eady'.split(' '))
/** 그림 낱말장으로 만나는 그림 가능 낱말 — 두 AI 일치(교집합) 목록(bridge-picturable-ai-20261216.json, κ 0.846). */
export const PICTURABLE_MET: ReadonlySet<string> = new Set((picturableAi as { picturable: string[] }).picturable)

const isFunctionWord = (w: string) => FUNCTION_WORDS.has(w) || MET_FUNCTION_EXTRA.has(w) || /['’]/.test(w)
/** 토막(토큰화 조각)·소리말 — 한두 글자, 같은 글자 셋 이상, 소리말 목록, 또는 사전에 없는 낱말(inDictionary 를 줄 때). */
export function isFragmentOrSound(w: string, inDictionary?: (w: string) => boolean): boolean {
  return /^[a-z]{1,2}$/.test(w) || /(.)\1\1/.test(w) || MET_SOUND_WORDS.has(w) || MET_TOKEN_FRAGMENTS.has(w) || (inDictionary ? !inDictionary(w) : false)
}

export type MetExclusion = 'function' | 'fragment' | 'name' | 'picturable'
export interface MetCountOptions {
  /** 이름 낱말(소문자 토큰 — guide.names · premeet.names 의 낱말) */
  names?: Iterable<string>
  /** 그림 가능 낱말 — 기본 PICTURABLE_MET */
  picturable?: ReadonlySet<string>
  /** 사전에 있는가(원형 후보 포함) — 주면 사전에 없는 낱말을 토막으로 뺀다 */
  inDictionary?: (w: string) => boolean
}
/** 만나는 낱말 중 다리 판정에 세는 것(그림 불가 내용 낱말)과 뺀 이유. 판정 순서: 이름 → 토막/소리말 → 기능어 → 그림 가능. */
export function countedMetWords(met: readonly string[], opts: MetCountOptions = {}): { counted: string[]; excluded: Record<MetExclusion, string[]> } {
  const names = new Set<string>()
  // 이름 조각은 겉 꼴(O'Neil 한 조각) — 굽은 따옴표만 곧은 ' 로 맞춘다(word-tokens 규칙).
  for (const n of opts.names ?? []) for (const t of normalizeQuotes(n).toLowerCase().split(/[^a-z']+/)) if (t) names.add(t)
  const pic = opts.picturable ?? PICTURABLE_MET
  const excluded: Record<MetExclusion, string[]> = { function: [], fragment: [], name: [], picturable: [] }
  const counted: string[] = []
  for (const raw of met) {
    const w = norm(raw)
    if (!w) continue
    if (names.has(w)) excluded.name.push(w)
    else if (isFragmentOrSound(w, opts.inDictionary)) excluded.fragment.push(w)
    else if (isFunctionWord(w)) excluded.function.push(w)
    else if (pic.has(w)) excluded.picturable.push(w)
    else counted.push(w)
  }
  return { counted, excluded }
}

/**
 * 본문에서 이름으로 보이는 낱말(소문자 열쇠 · 끝 's 뗌) — 계약 판 14 §33 규칙(name-words.judgeNames).
 * 문장 처음 = 쪽·줄 처음 · `. ! ? … :` 뒤 · 여는 따옴표 뒤. 모두 대문자 꼴은 증거로 치지 않는다.
 * 사전을 모르면 문장 가운데 대문자로 나오고 소문자로는 한 번도 안 나온 낱말(§33 ①)만.
 * inDictionary 를 주면 사전 낱말(제목·강조 대문자 Cube·Look 등)은 빼고, 문장 첫머리에만 나온 사전 밖 낱말(§33 ②)도 이름으로 본다.
 * guide.names 가 비어 있는 꾸러미의 이름 보충용(guideNameTokens 와 함께 쓴다).
 */
export function capitalizedNameWords(pages: readonly string[], inDictionary?: (w: string) => boolean): Set<string> {
  return new Set(judgeNames(pages, inDictionary).keys())
}

/** 단계의 다리 기준(%) — 1단계 10 · 2~3단계 15 · 모름/그 밖 10(엄격). */
export function bridgeLimitPct(stage: number | null | undefined): number {
  return stage != null && MET_BRIDGE_PCT_BY_STAGE[stage] !== undefined ? MET_BRIDGE_PCT_BY_STAGE[stage] : MET_BRIDGE_PCT
}

/**
 * 다리 책이 필요한가 — metCount = 세는 만나는 낱말 수(countedMetWords 의 counted). tokens = 본문 낱말 수.
 * stage = StoryWeaver 단계(모르면 엄격한 기준).
 */
export function metNeedsBridge(metCount: number, tokens: number | null | undefined, stage?: number | null): boolean {
  if (metCount <= 0) return false
  if (tokens && tokens > 0) return (100 * metCount) / tokens > bridgeLimitPct(stage)
  return metCount > MET_BRIDGE_COUNT
}

/** 꾸러미 premeet 에 적는 다리 판정 */
export interface PremeetBridge {
  needed: boolean
  /** 세는 만나는 낱말(그림 불가 내용 낱말) */
  words: string[]
  tokens: number | null
  stage: number | null
  limit_pct: number
  pct: number | null
  /** 기준 위로 넘친 낱말 수(기준 안 최대 수를 뺀 값, 0 이상) */
  over: number
  basis: 'bridge-proposal-20261216'
}
export function premeetBridge(met: readonly string[], tokens: number | null | undefined, stage: number | null | undefined, opts: MetCountOptions = {}): PremeetBridge {
  const { counted } = countedMetWords(met, opts)
  const t = tokens && tokens > 0 ? tokens : null
  const limit = bridgeLimitPct(stage)
  const allowed = t ? Math.floor((t * limit) / 100) : MET_BRIDGE_COUNT
  return {
    needed: metNeedsBridge(counted.length, t, stage),
    words: counted,
    tokens: t,
    stage: stage ?? null,
    limit_pct: limit,
    pct: t ? Math.round((1000 * counted.length) / t) / 10 : null,
    over: Math.max(0, counted.length - allowed),
    basis: 'bridge-proposal-20261216',
  }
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
  stage?: number | null,
  countOpts: Omit<MetCountOptions, 'names'> = {},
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
  return { premeet: { words, names: names.filter((n) => n.trim()), met }, bridge: metNeedsBridge(countedMetWords(met, { ...countOpts, names }).counted.length, tokens, stage), dropped }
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

/** 이름이 쪽 글에 그 꼴 그대로(대소문자 같게 · 낱말 경계) 있는가. 어퍼스트로피·따옴표 꼴은 정리해 비교한다. */
export function nameInPages(name: string, pages: readonly string[]): boolean {
  const n = normalizeNameText(name.trim())
  if (!n) return false
  const re = new RegExp('(?<![A-Za-z])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z])')
  return pages.some((p) => re.test(normalizeNameText(p)))
}

/**
 * 꾸러미 premeet 형식 검사(어드민 발행 전) — 문제 목록.
 * pages(쪽 글)를 주면 premeet.names 의 각 이름이 그 책 쪽 글에 그 꼴로 있는지도 본다(§34). 안 주면 그 검사는 하지 않는다.
 */
export function checkPremeetSplit(elements: unknown, pages?: readonly string[]): string[] {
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
  const names = (p as { names?: unknown }).names
  if (pages && Array.isArray(names)) {
    for (const n of names) if (typeof n === 'string' && n.trim() && !nameInPages(n, pages)) issues.push(`이름: 쪽 글에 그 꼴로 없다 — ${n.trim()}`)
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
