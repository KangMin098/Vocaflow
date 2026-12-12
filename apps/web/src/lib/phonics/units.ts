// apps/web/src/lib/phonics/units.ts
//
// 파닉스 단원 표(segment-design 3막 I) — 소리 규칙을 **철자 모양**으로 판정하는 순수 함수.
// 단원 낱말은 손으로 적지 않는다. 사전(shared_dictionary) 실측 표제어를 이 규칙에 대 보아 고른다.
// 순서: 짧은 모음 → 자음 묶음 → 긴 모음(끝 e) → 이중 글자.

export const UNIT_IDS = [
  'short-a',
  'short-e',
  'short-i',
  'short-o',
  'short-u',
  'blend-l',
  'blend-r',
  'blend-s',
  'long-a',
  'long-i',
  'long-o',
  'long-u',
  'digraph-sh',
  'digraph-ch',
  'digraph-th',
  'digraph-ck',
] as const

export type PhonicsUnitId = (typeof UNIT_IDS)[number]

export type PhonicsStage = 'short' | 'blend' | 'long' | 'digraph'

export const STAGE_LABEL: Record<PhonicsStage, string> = {
  short: '짧은 모음',
  blend: '자음 묶음',
  long: '긴 모음',
  digraph: '이중 글자',
}

export const STAGE_ORDER: readonly PhonicsStage[] = ['short', 'blend', 'long', 'digraph']

export interface PhonicsUnit {
  id: PhonicsUnitId
  stage: PhonicsStage
  /** 표에 보이는 규칙 이름(예: 「a_e」). */
  label: string
  /** 그 단원이 붙드는 글자 묶음 — 낱말을 조각낼 때 한 조각으로 남긴다. */
  focus: string
  /** 표제어가 이 단원의 모양인가. 소문자 영문만 받는다. */
  match: (word: string) => boolean
}

const C = 'bcdfghjklmnpqrstvwxyz'
/** 끝 자음 — 짧은 모음 뒤에서 모음을 바꾸지 않는 것만(w·x·y 는 모음처럼 굴거나 두 소리, r 은 모음 소리를 바꿔 뺀다). */
const END = 'bdfgklmnpst'

const re = (s: string) => new RegExp(s)

const SHORT = (v: string) => re(`^[${C}][${v}][${END}]$`)
const BLEND = (heads: string) => re(`^(?:${heads})[aeiou][${END}]{1,2}$`)
const LONG = (v: string) => re(`^[${C}]{1,2}[${v}][${C.replace(/[rvwxy]/g, '')}]e$`)
/** 끝 e 모양이지만 긴 모음으로 읽지 않는 흔한 낱말(-ve 는 위에서 이미 뺐다). */
const LONG_EXCEPTIONS = new Set(['come', 'some', 'done', 'gone', 'none', 'once', 'lose', 'cafe'])
/** 철자 모양은 맞지만 그 단원 소리가 아닌 흔한 낱말. */
const SOUND_EXCEPTIONS = new Set(['put', 'climb', 'bomb', 'comb', 'tomb', 'womb'])
/** 이중 글자: 낱말 안에 하나, 모음 덩어리는 하나(짧은 낱말 · 3~6자). */
const ONE_VOWEL_GROUP = /^[^aeiou]*[aeiou][^aeiou]*$/

function digraph(d: string, where: 'any' | 'end') {
  return (w: string) =>
    w.length >= 3 &&
    w.length <= 6 &&
    ONE_VOWEL_GROUP.test(w) &&
    !/[wxy]/.test(w.replace(d, '')) &&
    (where === 'end' ? w.endsWith(d) : w.includes(d))
}

export const UNITS: readonly PhonicsUnit[] = [
  { id: 'short-a', stage: 'short', label: 'a', focus: 'a', match: (w) => SHORT('a').test(w) },
  { id: 'short-e', stage: 'short', label: 'e', focus: 'e', match: (w) => SHORT('e').test(w) },
  { id: 'short-i', stage: 'short', label: 'i', focus: 'i', match: (w) => SHORT('i').test(w) },
  { id: 'short-o', stage: 'short', label: 'o', focus: 'o', match: (w) => SHORT('o').test(w) },
  { id: 'short-u', stage: 'short', label: 'u', focus: 'u', match: (w) => SHORT('u').test(w) },
  { id: 'blend-l', stage: 'blend', label: 'bl · cl · fl · gl · pl · sl', focus: '', match: (w) => BLEND('bl|cl|fl|gl|pl|sl').test(w) },
  { id: 'blend-r', stage: 'blend', label: 'br · cr · dr · fr · gr · pr · tr', focus: '', match: (w) => BLEND('br|cr|dr|fr|gr|pr|tr').test(w) },
  { id: 'blend-s', stage: 'blend', label: 'sk · sm · sn · sp · st · sw', focus: '', match: (w) => BLEND('sk|sm|sn|sp|st|sw').test(w) },
  { id: 'long-a', stage: 'long', label: 'a_e', focus: 'a', match: (w) => !LONG_EXCEPTIONS.has(w) && LONG('a').test(w) },
  { id: 'long-i', stage: 'long', label: 'i_e', focus: 'i', match: (w) => !LONG_EXCEPTIONS.has(w) && LONG('i').test(w) },
  { id: 'long-o', stage: 'long', label: 'o_e', focus: 'o', match: (w) => !LONG_EXCEPTIONS.has(w) && LONG('o').test(w) },
  { id: 'long-u', stage: 'long', label: 'u_e', focus: 'u', match: (w) => !LONG_EXCEPTIONS.has(w) && LONG('u').test(w) },
  { id: 'digraph-sh', stage: 'digraph', label: 'sh', focus: 'sh', match: digraph('sh', 'any') },
  { id: 'digraph-ch', stage: 'digraph', label: 'ch', focus: 'ch', match: (w) => !w.includes('tch') && digraph('ch', 'any')(w) },
  { id: 'digraph-th', stage: 'digraph', label: 'th', focus: 'th', match: digraph('th', 'any') },
  { id: 'digraph-ck', stage: 'digraph', label: 'ck', focus: 'ck', match: digraph('ck', 'end') },
]

export function isUnitId(v: unknown): v is PhonicsUnitId {
  return typeof v === 'string' && (UNIT_IDS as readonly string[]).includes(v)
}

export function getUnit(id: PhonicsUnitId): PhonicsUnit {
  return UNITS.find((u) => u.id === id)!
}

/** 사전 표제어 정규화 — 소문자 영문 3~6자만 단원 후보. 그 밖은 null. */
export function normalizeHeadword(word: string): string | null {
  const w = word.trim().toLowerCase()
  return /^[a-z]{3,6}$/.test(w) ? w : null
}

/** 한 낱말이 처음 맞는 단원(표 순서) — 한 낱말은 한 단원에만 넣는다. */
export function classifyWord(word: string): PhonicsUnitId | null {
  const w = normalizeHeadword(word)
  if (!w) return null
  if (SOUND_EXCEPTIONS.has(w)) return null
  for (const u of UNITS) if (u.match(w)) return u.id
  return null
}

const BLEND_HEADS = ['bl', 'cl', 'fl', 'gl', 'pl', 'sl', 'br', 'cr', 'dr', 'fr', 'gr', 'pr', 'tr', 'sk', 'sm', 'sn', 'sp', 'st', 'sw']

/**
 * 낱말을 끌어 놓을 글자 조각으로 나눈다. 단원의 글자 묶음(sh·ck·자음 묶음)은 한 조각으로 남긴다.
 * 조각을 이으면 원래 낱말이다.
 */
export function splitTiles(word: string, unitId: PhonicsUnitId): string[] {
  const unit = getUnit(unitId)
  let keep = unit.stage === 'digraph' ? unit.focus : ''
  if (unit.stage === 'blend') keep = BLEND_HEADS.find((h) => word.startsWith(h)) ?? ''
  const out: string[] = []
  let i = 0
  while (i < word.length) {
    if (keep && word.startsWith(keep, i)) {
      out.push(keep)
      i += keep.length
    } else {
      out.push(word[i]!)
      i += 1
    }
  }
  return out
}

/** 결정적 섞기 — 같은 낱말은 늘 같은 순서(서버·클라이언트 일치). 원래 순서와 같으면 한 칸 돌린다. */
export function shuffleTiles(tiles: readonly string[], seed: string): string[] {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  const a = tiles.map((t, i) => ({ t, i }))
  for (let i = a.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
    const j = h % (i + 1)
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  if (a.length > 1 && a.every((x, i) => x.i === i)) a.push(a.shift()!)
  return a.map((x) => x.t)
}

/** 한 줄 문장 후보 — 짧고(≤ maxWords) 그 낱말이 통째로 들어 있는 예문만. */
export function isShortSentenceFor(sentence: string, word: string, maxWords = 8): boolean {
  const s = sentence.trim()
  if (!s) return false
  const tokens = s.split(/\s+/)
  if (tokens.length < 3 || tokens.length > maxWords) return false
  return tokens.some((t) => t.toLowerCase().replace(/[^a-z]/g, '') === word)
}

export interface DictRow {
  word: string
  meaning_ko: string | null
  v_level: number | null
  example_en: string | null
}

export interface UnitWord {
  word: string
  meaningKo: string
  vLevel: number
}

export interface UnitTable {
  words: Record<PhonicsUnitId, UnitWord[]>
  /** 단원별 한 줄 문장 — 실데이터 예문이 없으면 null(「준비 중」). */
  sentence: Record<PhonicsUnitId, { text: string; word: string } | null>
}

/** 사전 행 → 단원 표. v_level ≤ 3 · 뜻 있음만. 낮은 칸 · 알파벳 순. */
export function buildUnitTable(rows: readonly DictRow[], maxLevel = 3): UnitTable {
  const words = Object.fromEntries(UNIT_IDS.map((id) => [id, [] as UnitWord[]])) as UnitTable['words']
  const sentence = Object.fromEntries(UNIT_IDS.map((id) => [id, null])) as UnitTable['sentence']
  const seen = new Set<string>()
  const examples = new Map<string, string>()
  for (const r of rows) {
    const meaning = r.meaning_ko?.trim()
    if (!meaning || r.v_level == null || r.v_level > maxLevel) continue
    const w = normalizeHeadword(r.word)
    if (!w || seen.has(w)) continue
    const id = classifyWord(w)
    if (!id) continue
    seen.add(w)
    words[id].push({ word: w, meaningKo: meaning, vLevel: r.v_level })
    if (r.example_en && isShortSentenceFor(r.example_en, w)) examples.set(w, r.example_en.trim())
  }
  for (const id of UNIT_IDS) {
    words[id].sort((a, b) => a.vLevel - b.vLevel || a.word.localeCompare(b.word))
    // 단원 낱말을 가장 많이 담은 짧은 예문, 같으면 짧은 것.
    const set = new Set(words[id].map((x) => x.word))
    let best: { text: string; word: string; score: number } | null = null
    for (const { word } of words[id]) {
      const text = examples.get(word)
      if (!text) continue
      const score = text.split(/\s+/).filter((t) => set.has(t.toLowerCase().replace(/[^a-z]/g, ''))).length
      if (!best || score > best.score || (score === best.score && text.length < best.text.length)) {
        best = { text, word, score }
      }
    }
    sentence[id] = best ? { text: best.text, word: best.word } : null
  }
  return { words, sentence }
}
