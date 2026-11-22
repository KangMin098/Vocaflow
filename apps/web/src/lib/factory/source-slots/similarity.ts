// apps/web/src/lib/factory/source-slots/similarity.ts
//
// 표현 유사도 검사기(재작업 길 P4′ · SOURCE_DESIGN_demand-first 맨 위 ★ 19:25) — 순수 함수.
//   입력: 원문 문자열 · 새 글 문자열. 출력: 수 · 오프셋 · 판정만 — 겹친 문장 · 낱말은 돌려주지 않는다.
//   원문은 이 함수의 메모리 안에서만 쓴다(저장 · 로그 · 예외 메시지에 넣지 않는다). 호출하는 쪽도 원문을 저장하지 않는다.
//
//   ① 연속 낱말 겹침: 정규화한 낱말 열에서 원문에 있는 연속 5낱말(MIN_RUN) 이상 구간. 기능어만으로 된 구간(「one of the most of」 꼴)은 뺀다.
//      구간은 새 글 쪽 5-gram 시작점이 이어지는 동안 하나로 묶는다(원문 쪽 위치가 이어지는지는 보지 않는다 — 넉넉하게 잡는 쪽).
//   ② 문장 구조 겹침: 품사 태거가 없으므로 문장을 「모양 열」로 바꾼다 — 기능어는 그 낱말 그대로, 내용어는 모두 「#」(낱말 길이까지 보면 같은 틀의 바꿔 쓰기를 놓친다 — 시험 「문장 구조 겹침」).
//      새 글 문장마다 원문 문장들과 모양 4-gram 자카드 최댓값. STRUCT_MIN_TOKENS 이상 문장만 센다(짧은 문장은 모양이 우연히 같다).
//   ③ 판정: 아래 기준 하나라도 넘으면 rewrite. 기준값은 아직 표본으로 맞춘 값이 아니다 — 재작업 글 표본이 모이면 다시 정한다(어림).

export const MIN_RUN = 5
/** 한 구간이 이 낱말 수 이상이면 rewrite — 8낱말 넘는 같은 줄은 관용구가 아니라 옮겨 쓴 문장 조각으로 본다(어림). */
export const MAX_RUN = 8
/** 겹친 구간이 덮은 낱말이 새 글의 이 비율 이상이면 rewrite(짧은 겹침이 여기저기 많은 경우 · 어림). */
export const MAX_COVERED = 0.05
export const STRUCT_N = 4
export const STRUCT_MIN_TOKENS = 8
/** 문장 하나가 원문 어느 문장과 모양 4-gram 자카드가 이 값 이상이면 「구조 겹침 문장」(어림). */
export const STRUCT_SIM = 0.6
/** 구조 겹침 문장이 새 글 (센 문장)의 이 비율 이상이면 rewrite — 낱말을 바꿔도 문장 틀을 따라 쓴 글(어림). */
export const MAX_STRUCT_SHARE = 0.2

const FUNCTION_WORDS = new Set((
  'a an the and or but nor so yet for of in on at by to from with without into onto upon about above below over under between among through during before after since until while ' +
  'as than that which who whom whose what when where why how if whether because although though unless ' +
  'i me my mine we us our ours you your yours he him his she her hers it its they them their theirs this these those there here ' +
  'is am are was were be been being have has had having do does did done can could will would shall should may might must ' +
  'not no all any some each every both either neither more most less least much many few such own same other another ' +
  'one ones very too also only just even then thus however therefore instead rather quite'
).split(' '))

export interface Token { w: string; start: number; end: number }

/** 낱말 정규화 — 소문자 · 굽은 따옴표 · 줄표를 곧은 것으로 · 문장부호는 낱말에서 떼어 냄(축약 don't 은 한 낱말). */
export function tokenize(text: string): Token[] {
  const t = text.replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"')
  const out: Token[] = []
  const re = /[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*/g
  let m: RegExpExecArray | null
  while ((m = re.exec(t)) !== null) out.push({ w: m[0].toLowerCase().replace(/-/g, ''), start: m.index, end: m.index + m[0].length })
  return out
}

/** 문장 나누기 — . ! ? 뒤 공백(또는 끝). 줄임 「Dr.」 같은 경우는 어림으로 둔다. */
export function sentences(text: string): string[] {
  return text.split(/(?<=[.!?]["')\]]?)\s+/).map((x) => x.trim()).filter(Boolean)
}

const shapeOf = (w: string) => (FUNCTION_WORDS.has(w) ? w : '#')
const grams = (xs: readonly string[], n: number) => {
  const g = new Set<string>()
  for (let i = 0; i + n <= xs.length; i++) g.add(xs.slice(i, i + n).join(' '))
  return g
}
const jaccard = (a: Set<string>, b: Set<string>) => {
  if (!a.size || !b.size) return 0
  let inter = 0
  a.forEach((x) => { if (b.has(x)) inter++ })
  return inter / (a.size + b.size - inter)
}

export interface OverlapRun {
  /** 새 글 안 글자 위치(시작 · 끝 — 끝은 포함 안 함) */
  start: number
  end: number
  /** 새 글 낱말 위치 · 낱말 수 */
  tokenStart: number
  words: number
}
export interface SimilarityResult {
  verdict: 'pass' | 'rewrite'
  /** 넘은 기준(빈 배열이면 pass) */
  reasons: ('long_run' | 'covered' | 'structure')[]
  runs: OverlapRun[]
  longestRun: number
  /** 겹친 구간이 덮은 새 글 낱말 비율 */
  covered: number
  newWords: number
  /** 구조 겹침 — 센 문장 수 · 겹침 문장 수 · 그 문장들의 위치(새 글 문장 번호) · 비율 */
  structure: { counted: number; similar: number; sentenceIndexes: number[]; share: number }
}

/** 원문과 새 글의 표현 유사도. 겹친 글은 돌려주지 않는다(수 · 위치만). */
export function checkSimilarity(source: string, draft: string): SimilarityResult {
  const src = tokenize(source).map((t) => t.w)
  const dst = tokenize(draft)
  const srcGrams = grams(src, MIN_RUN)
  const hit: boolean[] = []
  for (let i = 0; i + MIN_RUN <= dst.length; i++) {
    const g = dst.slice(i, i + MIN_RUN).map((t) => t.w)
    hit[i] = srcGrams.has(g.join(' ')) && g.some((w) => !FUNCTION_WORDS.has(w))
  }
  const runs: OverlapRun[] = []
  for (let i = 0; i < hit.length; i++) {
    if (!hit[i]) continue
    let j = i
    while (hit[j + 1]) j++
    const last = j + MIN_RUN - 1
    runs.push({ start: dst[i].start, end: dst[last].end, tokenStart: i, words: last - i + 1 })
    i = j
  }
  const coveredWords = runs.reduce((a, r) => a + r.words, 0)
  const covered = dst.length ? coveredWords / dst.length : 0
  const longestRun = runs.reduce((a, r) => Math.max(a, r.words), 0)

  const srcShapes = sentences(source).map((x) => tokenize(x).map((t) => shapeOf(t.w))).filter((x) => x.length >= STRUCT_MIN_TOKENS).map((x) => grams(x, STRUCT_N))
  let counted = 0
  const sentenceIndexes: number[] = []
  sentences(draft).forEach((x, idx) => {
    const sh = tokenize(x).map((t) => shapeOf(t.w))
    if (sh.length < STRUCT_MIN_TOKENS) return
    counted++
    const g = grams(sh, STRUCT_N)
    if (srcShapes.some((s) => jaccard(g, s) >= STRUCT_SIM)) sentenceIndexes.push(idx)
  })
  const share = counted ? sentenceIndexes.length / counted : 0

  const reasons: SimilarityResult['reasons'] = []
  if (longestRun >= MAX_RUN) reasons.push('long_run')
  if (covered >= MAX_COVERED) reasons.push('covered')
  if (share >= MAX_STRUCT_SHARE) reasons.push('structure')
  return {
    verdict: reasons.length ? 'rewrite' : 'pass', reasons, runs, longestRun, covered, newWords: dst.length,
    structure: { counted, similar: sentenceIndexes.length, sentenceIndexes, share },
  }
}
