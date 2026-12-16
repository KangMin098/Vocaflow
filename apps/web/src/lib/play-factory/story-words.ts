// apps/web/src/lib/play-factory/story-words.ts
//
// 이야기 낱말 작업대(W2)와 책 사다리 보기(W3) — 순수 함수. 정본 PLAY_STORYWEAVER_STEM_DESIGN §3.3~§3.5.
// 책 한 권의 새 낱말(섬 낱말·관문 통과 낱말·명시한 인물 이름 밖)을 쪽 순서대로 세우고, 낱말마다
// 사전·아이 적합·소리 클립·장면 그림 자르기 자리·다른 책 횟수·관문 상태·「이렇게 읽기」 표시를 붙인다.
// 읽기 전용 — 관문 통과(dictionary_kid_core 넣기)는 승인 ③ SQL 로만 한다.

import { tokenizeText } from './book-ladder'
import { ISLAND_WORDS } from './guide-words'

/** 낱말 클립 id(계약 판 3): 낱말만 `word/<w>`, 그 책 문장 속 낱말 `word/<w>@<bookId>`. 낱말마다 두 개. */
export const wordClipIds = (word: string, bookId: string): [string, string] => [`word/${word}`, `word/${word}@${bookId}`]

/**
 * 같은 철자, 다른 소리(뜻에 따라 읽기가 달라지는) 낱말 — 「이렇게 읽기」 요구 대상.
 * 클립을 만들 때 그 책 문장 속 읽기를 사람이 적어야 한다(소리 확인 6 판정 전까지 모두 사람 듣기).
 */
export const READ_THIS_WAY_WORDS: ReadonlySet<string> = new Set([
  'read', 'live', 'lives', 'wind', 'tear', 'tears', 'bow', 'lead', 'close', 'wound', 'minute', 'row', 'bass',
  'desert', 'object', 'present', 'record', 'use', 'does', 'dove', 'sow', 'content', 'polish', 'produce',
])

export type StoryWordGate = 'passed' | 'ready' | 'needs_kid_safe' | 'not_kid_safe' | 'no_dictionary'
export const STORY_WORD_GATE_KO: Record<StoryWordGate, string> = {
  passed: '관문 통과',
  ready: '승인 ③ 대기(사전·아이 적합 있음)',
  needs_kid_safe: '아이 적합 표시 필요',
  not_kid_safe: '아이에게 맞지 않음',
  no_dictionary: '사전 없음',
}

export interface DictInfo { kidSafe: boolean | null }

export interface StoryWordRow {
  word: string
  /** 처음 나오는 쪽(1부터) — 장면 그림 자르기 자리 */
  firstPage: number
  /** 그 책 안에서 나온 횟수 */
  timesInBook: number
  /** 다른 책(모집단)에 나오는 권수 — 이 책 제외 */
  otherBooks: number
  inDictionary: boolean
  kidSafe: boolean | null
  gate: StoryWordGate
  readThisWay: boolean
  clips: { id: string; status: 'present' | 'missing' }[]
  crop: { page: number; status: 'present' | 'missing' }
}

export interface StoryWordBenchInput {
  book: { id: string; pages: readonly string[] }
  /** 낱말 → 그 낱말이 나오는 책 수(모집단 전체, 이 책 포함 가능) */
  bookFrequency: ReadonlyMap<string, number>
  /** 이 책이 모집단에 들어 있으면 true — 다른 책 수에서 1을 뺀다 */
  bookInCorpus: boolean
  dictionary: ReadonlyMap<string, DictInfo>
  gated: ReadonlySet<string>
  island?: number
  /** 꾸러미 guide.names 에 명시한 이름(소문자 낱말) — 새 낱말에서 뺀다 */
  names?: ReadonlySet<string>
  existingClips?: ReadonlySet<string>
  existingCrops?: ReadonlySet<string>
}

export interface StoryWordBench {
  rows: StoryWordRow[]
  names: string[]
  counts: Record<StoryWordGate, number>
}

/** -s/-es/-ies/-ed/-ing 를 걷은 사전 후보(3글자 이상만). */
export function dictionaryCandidates(w: string): string[] {
  const c = [w, w.replace(/ies$/, 'y'), w.replace(/es$/, ''), w.replace(/s$/, ''), w.replace(/ed$/, ''), w.replace(/ed$/, 'e'), w.replace(/ing$/, ''), w.replace(/ing$/, 'e')]
  return [...new Set(c)].filter((s, i) => i === 0 || (s !== w && s.length >= 3))
}

function gateOf(word: string, info: DictInfo | undefined, gated: ReadonlySet<string>): StoryWordGate {
  if (dictionaryCandidates(word).some((c) => gated.has(c))) return 'passed'
  if (!info) return 'no_dictionary'
  if (info.kidSafe === true) return 'ready'
  if (info.kidSafe === false) return 'not_kid_safe'
  return 'needs_kid_safe'
}

export function buildStoryWordBench(input: StoryWordBenchInput): StoryWordBench {
  const island = input.island && input.island >= 1 && input.island <= 3 ? (input.island as 1 | 2 | 3) : 3
  const base = new Set(ISLAND_WORDS[island])
  const names = input.names ?? new Set<string>()
  const first = new Map<string, number>()
  const times = new Map<string, number>()
  const seenNames = new Set<string>()
  input.book.pages.forEach((text, i) => {
    for (const w of tokenizeText(text)) {
      if (names.has(w)) { seenNames.add(w); continue }
      if (dictionaryCandidates(w).some((c) => base.has(c))) continue
      if (!first.has(w)) first.set(w, i + 1)
      times.set(w, (times.get(w) ?? 0) + 1)
    }
  })
  const counts: Record<StoryWordGate, number> = { passed: 0, ready: 0, needs_kid_safe: 0, not_kid_safe: 0, no_dictionary: 0 }
  const rows: StoryWordRow[] = [...first.entries()].map(([word, firstPage]) => {
    const key = dictionaryCandidates(word).find((c) => input.dictionary.has(c))
    const info = key ? input.dictionary.get(key) : undefined
    const gate = gateOf(word, info, input.gated)
    counts[gate]++
    const freq = input.bookFrequency.get(word) ?? 0
    return {
      word,
      firstPage,
      timesInBook: times.get(word) ?? 0,
      otherBooks: Math.max(0, freq - (input.bookInCorpus && freq > 0 ? 1 : 0)),
      inDictionary: !!info,
      kidSafe: info ? info.kidSafe : null,
      gate,
      readThisWay: READ_THIS_WAY_WORDS.has(word),
      clips: wordClipIds(word, input.book.id).map((id) => ({ id, status: input.existingClips?.has(id) ? 'present' as const : 'missing' as const })),
      crop: { page: firstPage, status: input.existingCrops?.has(`${input.book.id}:${word}`) ? 'present' : 'missing' },
    }
  })
  rows.sort((a, b) => a.firstPage - b.firstPage || a.word.localeCompare(b.word))
  return { rows, names: [...seenNames].sort(), counts }
}

/**
 * 계약 판 5: premeet.words[].book_count 채우기(순수). freq = 발행 책들의 bookFrequencyOf(낱말 → 나오는 권수).
 * 모집단에 없는 낱말은 0(발행 책에 안 나옴). 다른 칸·met·names 는 그대로.
 */
export function withBookCounts(premeet: PremeetMaterial, freq: ReadonlyMap<string, number>): PremeetMaterial {
  return { ...premeet, words: premeet.words.map((w) => ({ ...w, book_count: freq.get(w.word.toLowerCase()) ?? 0 })) }
}

/** 모집단 책들의 낱말 → 나오는 책 수. */
export function bookFrequencyOf(books: readonly { tokens: readonly string[] }[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const b of books) for (const w of new Set(b.tokens)) m.set(w, (m.get(w) ?? 0) + 1)
  return m
}

// ── 계약 판 3: 미리 만날 낱말·층 표시(elements.premeet, 선택) ─────────────────────────
/** 낱말의 층(PLAY_STORYWEAVER_STEM_DESIGN §3.3) — 교육과정 뼈대 / 이야기 낱말. 아이에게는 하나의 「내 단어」, 보호자·어드민만 구분한다. */
export type WordLayer = 'curriculum' | 'story'
export const WORD_LAYERS: readonly WordLayer[] = ['curriculum', 'story']
export interface PremeetWord {
  word: string
  layer: WordLayer
  /** 장면 그림을 자를 쪽(처음 나오는 쪽, 1부터) */
  page: number
  /** 낱말 클립 id 두 개(wordClipIds) — 색인에 없으면 글자만 */
  clips?: [string, string]
  /** 「이렇게 읽기」 — 같은 철자 다른 소리 낱말의 이 책 속 읽기(IPA 또는 한 줄) */
  read_as?: string
  /** 계약 판 5 — 이 낱말이 나오는 발행 책 권수(선택). 앱 복습 기준(STEM §3.4 「3권 이상」). 없으면 모름. */
  book_count?: number
}
export interface PremeetMaterial {
  /** 책 앞 미리 만나기(출발값 최대 8, 줄거리 핵심) */
  words: PremeetWord[]
  /** 따로 소개하는 사람·장소 이름 — 수에 넣지 않는다(guide.names 와 같은 이름) */
  names: string[]
}

/** elements.premeet 를 너그럽게 읽는다. 판 1·2 꾸러미(칸 없음)는 빈 재료. 모르는 층은 'story'. */
export function readPremeet(elements: unknown): PremeetMaterial {
  const p = elements && typeof elements === 'object' ? (elements as { premeet?: unknown }).premeet : undefined
  if (!p || typeof p !== 'object') return { words: [], names: [] }
  const raw = p as { words?: unknown; names?: unknown }
  const words: PremeetWord[] = (Array.isArray(raw.words) ? raw.words : []).flatMap((w): PremeetWord[] => {
    if (!w || typeof w !== 'object' || typeof (w as PremeetWord).word !== 'string') return []
    const x = w as Partial<PremeetWord>
    return [{
      word: x.word!.toLowerCase(),
      layer: WORD_LAYERS.includes(x.layer as WordLayer) ? (x.layer as WordLayer) : 'story',
      page: Number.isInteger(x.page) && (x.page as number) >= 1 ? (x.page as number) : 1,
      ...(Array.isArray(x.clips) && x.clips.length === 2 && x.clips.every((c) => typeof c === 'string') ? { clips: x.clips as [string, string] } : {}),
      ...(typeof x.read_as === 'string' && x.read_as ? { read_as: x.read_as } : {}),
      ...(Number.isInteger(x.book_count) && (x.book_count as number) >= 0 ? { book_count: x.book_count as number } : {}),
    }]
  })
  const names = (Array.isArray(raw.names) ? raw.names : []).filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
  return { words, names }
}
