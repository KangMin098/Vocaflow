// apps/web/src/lib/play-factory/read-aloud-words.ts
// 읽어 주기 적합도를 잴 재료 — 쪽 글에서 기능어를 뺀 「뜻 낱말」 원형 목록(열리는 책 6차 §3).
// 기능어 목록의 정본은 scripts/play/own-stories/read-aloud-function-words.json(2026-12-22 · 40개 이내) — 테스트가 두 목록이 같은지 본다.
// 원형은 규칙만 쓴다(사전 없음): 소유격 's 떼기 · -ies→-y · -ches/-shes/-sses/-xes/-zes 의 -es 떼기 · 규칙 복수 -s 떼기. -ed·-ing 은 그대로 둔다(불규칙 오판 방지).
// 한계: buses→buse 처럼 -s 로 끝나는 낱말의 -es 복수는 틀린다 — 아는 낱말과 대조할 때 굴절(-s/-es)을 한 번 더 맞춰야 한다.
// 앱은 이 목록을 아이의 아는 낱말과 대 「아는 뜻 낱말 비율」을 잰다(known-ratio.mjs readAloudRatio 와 같은 기준).
import { knowledgeWords } from '../play-content/word-tokens'

/** 읽어 주기 적합도에서 빼는 기능어 — 정본 JSON 과 같은 39낱말. */
export const READ_ALOUD_FUNCTION_WORDS: ReadonlySet<string> = new Set([
  'i', 'me', 'my', 'you', 'your', 'we', 'our', 'it', 'its', 'he', 'his', 'she', 'her', 'they', 'their',
  'a', 'an', 'the', 'this', 'that',
  'here', 'there',
  'is', 'am', 'are', 'was', 'can', 'do', 'does',
  'and', 'but', 'or',
  'in', 'on', 'at', 'to', 'of', 'with',
  'see',
])

const NO_S_STRIP = /(ss|us|is|ous|ys)$/

/** 낱말 하나의 원형(규칙만). 소문자로 넘긴다. */
export function lemmaOf(token: string): string {
  const w = token.replace(/'s$/, '')
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y'
  if (w.length > 4 && /(ches|shes|sses|xes|zes)$/.test(w)) return w.slice(0, -2)
  if (w.length > 3 && w.endsWith('s') && !NO_S_STRIP.test(w)) return w.slice(0, -1)
  return w
}

/** 쪽 글들의 뜻 낱말 원형 — 나온 순서, 중복 없음. 기능어·숫자·문장부호 빼고. */
export function meaningLemmas(texts: readonly string[]): string[] {
  const seen = new Set<string>()
  for (const t of texts) {
    // 앎 판정 낱말 — 굽은 따옴표 정리 · 줄임꼴 풀기(don't → do + not: do 는 기능어로 빠지고 not 은 뜻 낱말로 남는다).
    for (const raw of knowledgeWords(String(t))) {
      if (READ_ALOUD_FUNCTION_WORDS.has(raw)) continue
      const l = lemmaOf(raw)
      if (l && !READ_ALOUD_FUNCTION_WORDS.has(l)) seen.add(l)
    }
  }
  return [...seen]
}

/** 아는 뜻 낱말 비율(고유 낱말 기준) — known 은 원형 소문자 집합, premeet 는 그 책에서 미리 만나는 낱말. 뜻 낱말이 없으면 null. */
export function meaningKnownRatio(lemmas: readonly string[], known: ReadonlySet<string>, premeet: readonly string[] = []): number | null {
  if (lemmas.length === 0) return null
  const pm = new Set(premeet.map((w) => w.toLowerCase()))
  return lemmas.filter((l) => known.has(l) || pm.has(l)).length / lemmas.length
}

/**
 * 계약 판 14(2026-12-24 사용자 결정) — 들으며 읽기. 섬 4부터, 또렷한 벌 낭독이 모든 문장에 있는 책은 아는 뜻 낱말 비율이
 * 혼자 읽기 문턱(98%)에 못 미쳐도 95% 이상이면 「들으며 읽기」로 연다 — 모르는 낱말은 눌러 듣는다.
 * 이름(그 책 premeet.names · 이름 판정 규칙)은 모르는 낱말로 세지 않는다 — 아는 낱말로 셈(분모에는 남김 · 15차 셈과 같음).
 */
export const LISTEN_READ_THRESHOLD = 0.95
export const SOLO_READ_THRESHOLD = 0.98
export const LISTEN_READ_MIN_ISLAND = 4

export type ListenReadMode = 'solo' | 'listen_read'
export interface ListenReadChoice {
  mode: ListenReadMode | null
  /** 아는 뜻 낱말 비율(이름은 아는 낱말 · 뜻 낱말이 없으면 null) */
  ratio: number | null
  /** 눌러 들을 낱말 — 모르는 뜻 낱말 원형(나온 순서). mode 가 null 이어도 채운다. */
  pressWords: string[]
}

/**
 * 섬 4~6 책의 읽기 모양. 섬 1~3 은 지금 읽어 주기 규칙 그대로라 mode null(이 함수로 바꾸지 않는다).
 * 계약 판 15: pressWords(꾸러미 elements.listen_read.press_words · readListenRead)를 주면 계산 대신 그 목록을 쓴다 —
 * 비율 = (뜻 낱말 수 − 그 목록 수) / 뜻 낱말 수. 주지 않으면(null·undefined) 판 14 계산 그대로.
 */
export function listenReadChoice(input: { lemmas: readonly string[]; known: ReadonlySet<string>; premeet?: readonly string[]; names?: readonly string[]; island: number; hasClear: boolean; pressWords?: readonly string[] | null }): ListenReadChoice {
  const names = new Set((input.names ?? []).flatMap((n) => { const w = n.trim().toLowerCase(); return [w, lemmaOf(w)] }))
  const lemmas = input.lemmas
  const pm = new Set((input.premeet ?? []).map((w) => w.toLowerCase()))
  const pressWords = input.pressWords
    ? [...new Set(input.pressWords.map((w) => w.trim().toLowerCase()).filter(Boolean))]
    : lemmas.filter((l) => !input.known.has(l) && !pm.has(l) && !names.has(l))
  const ratio = lemmas.length ? Math.max(0, lemmas.length - pressWords.length) / lemmas.length : null
  if (input.island < LISTEN_READ_MIN_ISLAND || ratio === null) return { mode: null, ratio, pressWords }
  if (ratio >= SOLO_READ_THRESHOLD) return { mode: 'solo', ratio, pressWords }
  if (ratio >= LISTEN_READ_THRESHOLD && input.hasClear) return { mode: 'listen_read', ratio, pressWords }
  return { mode: null, ratio, pressWords }
}
