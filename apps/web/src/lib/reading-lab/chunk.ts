// apps/web/src/lib/reading-lab/chunk.ts
//
// 구문독해 동작판(지시함 3막 J)의 순수 로직 — 문장 고르기 · 낱말 나누기 · 끊는 자리 제안 · 비교.
//
// 끊는 자리의 기준은 기존 자산 `lib/knowledge/authored/s-chunk-boundary.v1.json`(의미 단위 경계
// s.chunk_boundary)의 덩어리 원칙을 따른다: 전치사구·접속절·관계절은 한 덩어리로, 쉼표 뒤는 끊는다.
// 그 세트의 모범 덩어리(segments)가 회귀 픽스처다(`__tests__/chunk.test.ts`).
//
// ⚠️ 제안은 **보기 하나**다 — 정답 채점이 아니다. 학습자가 놓은 자리와의 차이는 화면에 보이기만 하고
//    숙달·점수에 들어가지 않는다(탐색/클릭의 숙달 산입 금지).

/** 문장 앞에 서면 새 덩어리를 여는 말 — 전치사 */
const PREPOSITIONS = new Set([
  'in', 'on', 'at', 'from', 'with', 'by', 'for', 'into', 'onto', 'about', 'after', 'before',
  'during', 'under', 'over', 'through', 'across', 'between', 'among', 'without', 'within',
  'around', 'against', 'toward', 'towards', 'near', 'behind', 'above', 'below', 'since', 'until',
])
/** 절을 잇는 말 */
const CONJUNCTIONS = new Set([
  'and', 'but', 'or', 'so', 'because', 'when', 'while', 'although', 'though', 'if', 'unless',
  'whereas', 'once', 'as',
])
/** 앞 말을 꾸미는 절을 여는 말 */
const RELATIVES = new Set(['that', 'which', 'who', 'whom', 'whose', 'where'])

export type ChunkRole = 'opening' | 'prep' | 'clause' | 'relative' | 'to' | 'rest'

export const ROLE_LABEL: Record<ChunkRole, string> = {
  opening: '누가 · 무엇이',
  prep: '어디 · 언제 · 무엇과',
  clause: '이어지는 절',
  relative: '앞 말을 꾸밈',
  to: 'to 덩어리',
  rest: '무엇을 했나',
}

/** 낱말 비교용 — 앞뒤 문장부호를 떼고 소문자 */
export function bare(word: string): string {
  return word.toLowerCase().replace(/^[^a-z0-9']+/, '').replace(/[^a-z0-9']+$/, '')
}

/** 문장 → 낱말(문장부호는 붙은 채로). 빈칸이 둘 이상이어도 하나로 본다. */
export function wordsOf(sentence: string): string[] {
  return sentence.trim().split(/\s+/).filter((w) => w.length > 0)
}

/**
 * 본문에서 끊어 읽기에 알맞은 문장을 고른다 — 순서 유지, 같은 문장 제거.
 * 알맞음: 낱말 10~28개 · 대문자로 시작해 마침표/물음표/느낌표로 끝남 · 따옴표·괄호·숫자 덩어리·URL 없음.
 */
export function pickSentences(body: string, max = 3): string[] {
  const parts = body
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((s) => s.trim())
  const out: string[] = []
  const seen = new Set<string>()
  for (const s of parts) {
    if (out.length >= max) break
    if (!/^[A-Z]/.test(s) || !/[.!?]$/.test(s)) continue
    if (/["“”()[\]{}<>|/\\_*#@]|https?:|\d{3,}/.test(s)) continue
    const n = wordsOf(s).length
    if (n < 10 || n > 28) continue
    if (seen.has(s)) continue
    seen.add(s)
    out.push(s)
  }
  return out
}

/**
 * 끊는 자리 제안. 반환값은 「이 낱말 앞에서 끊는다」인 낱말 위치(1 이상)의 오름차순 목록.
 * - 쉼표·쌍점·쌍반점으로 끝난 낱말 다음
 * - 전치사·접속사·관계사 앞(문장 첫 낱말 제외, 앞 낱말이 이미 그 묶음을 연 경우 제외)
 * - to 앞
 * 한 낱말짜리 덩어리는 만들지 않는다(뒤쪽 자리를 버린다).
 */
export function suggestBreaks(words: readonly string[]): number[] {
  const raw: number[] = []
  for (let i = 1; i < words.length; i += 1) {
    const prev = words[i - 1]!
    const w = bare(words[i]!)
    const prevBare = bare(prev)
    if (/[,;:]$/.test(prev)) {
      raw.push(i)
      continue
    }
    const opener = PREPOSITIONS.has(w) || CONJUNCTIONS.has(w) || RELATIVES.has(w) || w === 'to'
    if (!opener) continue
    // 「because of」·「out of」처럼 앞 말과 붙는 경우 · 연달아 여는 말(and in …)은 앞에서 한 번만
    if (PREPOSITIONS.has(prevBare) || CONJUNCTIONS.has(prevBare) || RELATIVES.has(prevBare) || prevBare === 'to') continue
    // 「so that」「as well」처럼 관용으로 붙는 것
    if (w === 'that' && (prevBare === 'so' || prevBare === 'such')) continue
    raw.push(i)
  }
  const out: number[] = []
  let last = 0
  for (const b of raw) {
    if (b - last < 2) continue
    if (words.length - b < 2) continue
    out.push(b)
    last = b
  }
  return out
}

/** 끊는 자리 → 덩어리(낱말 배열들) */
export function chunksOf(words: readonly string[], breaks: readonly number[]): string[][] {
  const sorted = [...new Set(breaks)].filter((b) => b > 0 && b < words.length).sort((a, b) => a - b)
  const out: string[][] = []
  let start = 0
  for (const b of sorted) {
    out.push(words.slice(start, b))
    start = b
  }
  out.push(words.slice(start))
  return out.filter((c) => c.length > 0)
}

/** 덩어리의 역할 — 첫 낱말로 가른다. 문장 첫 덩어리는 opening. */
export function chunkRole(chunk: readonly string[], index: number): ChunkRole {
  if (index === 0) return 'opening'
  const first = bare(chunk[0] ?? '')
  if (first === 'to') return 'to'
  if (PREPOSITIONS.has(first)) return 'prep'
  if (RELATIVES.has(first)) return 'relative'
  if (CONJUNCTIONS.has(first)) return 'clause'
  return 'rest'
}

export interface BreakComparison {
  /** 둘 다 끊은 자리 */
  same: number[]
  /** 보기에는 있고 학습자는 안 끊은 자리 */
  onlySuggested: number[]
  /** 학습자만 끊은 자리 */
  onlyMine: number[]
}

/** 학습자가 놓은 자리와 보기를 나란히 — 점수가 아니라 차이만. */
export function compareBreaks(mine: readonly number[], suggested: readonly number[]): BreakComparison {
  const m = new Set(mine)
  const s = new Set(suggested)
  const asc = (a: number, b: number) => a - b
  return {
    same: [...m].filter((b) => s.has(b)).sort(asc),
    onlySuggested: [...s].filter((b) => !m.has(b)).sort(asc),
    onlyMine: [...m].filter((b) => !s.has(b)).sort(asc),
  }
}

/** 자리 하나를 넣거나 뺀다(불변). 0·끝 자리는 무시. */
export function toggleBreak(breaks: readonly number[], at: number, wordCount: number): number[] {
  if (at <= 0 || at >= wordCount) return [...breaks]
  return breaks.includes(at) ? breaks.filter((b) => b !== at) : [...breaks, at].sort((a, b) => a - b)
}
