// apps/web/src/lib/play-factory/guide-words.ts
// 섬 1~3 영어 낱말 범위 — guide-pack(관문)·guide-templates(틀)가 함께 쓴다. import 하지 않는 순수 도우미(word-tokens)만 부른다(순환 방지).
import { expandContraction, knowledgeWords, surfaceWords } from '../play-content/word-tokens'

// ── 섬 낱말(섬 1~3 영어의 범위) ──────────────────────────────────────────
/** 문장을 잇는 최소 기능어 — 모든 섬 공통(질문 꼴 How many / Where is / Which is 를 세우는 데 필요한 만큼만). */
const CORE_WORDS = ['a', 'the', 'is', 'are', 'it', 'how', 'many', 'where', 'which', 'here', 'yes', 'no', 'and', 'or', 'i', 'you', 'see', 'can', 'one', 'more']
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const COLORS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink', 'black', 'white', 'brown', 'gray', 'grey']
const ANIMALS = ['cat', 'dog', 'bird', 'fish', 'cow', 'pig', 'duck', 'hen', 'frog', 'ant', 'bee', 'bug', 'lion', 'tiger', 'bear', 'monkey', 'elephant', 'horse', 'sheep', 'goat', 'rabbit', 'mouse', 'snake', 'animal']

/** 섬별 새 낱말 — 섬 n 은 1..n 의 합을 쓴다. */
const ISLAND_NEW: Record<1 | 2 | 3, readonly string[]> = {
  1: [...CORE_WORDS, ...NUMBERS, ...COLORS, 'big', 'small', ...ANIMALS],
  2: ['same', 'different', 'next'],
  3: ['long', 'short', 'tall', 'first', 'more'],
}

/** 섬 1~3 에서 쓸 수 있는 영어 낱말(누적). 섬 4 이상은 범위 검사를 하지 않는다. */
export const ISLAND_WORDS: Readonly<Record<1 | 2 | 3, readonly string[]>> = {
  1: [...new Set(ISLAND_NEW[1])],
  2: [...new Set([...ISLAND_NEW[1], ...ISLAND_NEW[2]])],
  3: [...new Set([...ISLAND_NEW[1], ...ISLAND_NEW[2], ...ISLAND_NEW[3]])],
}

/** 앎 판정 낱말(섬 범위·이야기 낱말 관문 판정) — 굽은 따옴표는 곧은 따옴표와 같게, 줄임꼴은 풀어서(don't → do + not · Pip's → pip). */
export const englishTokens = (text: string) => knowledgeWords(text)
/** 복수·3인칭 -s/-es 를 걷은 후보(cats → cat, buses → bus). */
// 걷은 꼴은 3글자 이상만 — 「ises」→「is」 같은 꼼수를 막는다(독립 검토 V2-3).
export const stems = (w: string) => [w, ...[w.replace(/es$/, ''), w.replace(/s$/, ''), w.replace(/ies$/, 'y')].filter((s) => s !== w && s.length >= 3)]

/**
 * 섬 1~3 영어 문장에서 그 섬 낱말·이야기 낱말 밖의 낱말을 돌려준다(겹침 없이, 나온 순서).
 * 섬 4 이상은 늘 빈 배열. storyWords 는 그 책 새 낱말 관문을 통과한 낱말이다.
 * 판정은 앎 기준(줄임꼴은 풀어 부분마다 — let's 는 let·us 가 모두 섬 낱말이어야 통과)이고, 돌려주는 것은 글에 나온 겉 낱말(let's)이다
 * — 관문 사유(english_outside_island:<낱말>)가 고칠 자리를 그대로 가리키고, guide-pack 의 이름(… 's) 제외·이야기 낱말 재검사가 그 꼴로 다시 부른다.
 */
export function englishOutsideIsland(text: string, island: number, storyWords: readonly string[] = []): string[] {
  if (!Number.isInteger(island) || island < 1 || island > 3) return []
  const allowed = new Set([...ISLAND_WORDS[island as 1 | 2 | 3], ...storyWords.flatMap((s) => englishTokens(s)).flatMap(stems)])
  const out: string[] = []
  for (const w of surfaceWords(text)) {
    if (expandContraction(w).every((part) => stems(part).some((s) => allowed.has(s)))) continue
    if (!out.includes(w)) out.push(w)
  }
  return out
}

/**
 * 책 낱말 중 이야기 낱말 관문(dictionary_kid_core)을 통과한 낱말 — 단순 굴절(-s/-es/-ies)을 걷어 맞춘다
 * (책의 legs ↔ 사전의 leg). 돌려주는 것은 책에 나온 꼴이다. englishOutsideIsland 가 다시 걷어 원형도 허용한다.
 */
export function gatedStoryWords(tokens: readonly string[], gated: ReadonlySet<string>): string[] {
  return [...new Set(tokens.filter((w) => stems(w).some((s) => gated.has(s))))]
}

/** 사전 조회용 — 낱말과 그 굴절 원형 후보 전부. */
export function storyWordLookups(tokens: readonly string[]): string[] {
  return [...new Set(tokens.flatMap(stems))]
}
