// apps/web/src/lib/play-content/word-tokens.ts
/**
 * Play 영어 낱말 가르기 공용 도우미 — 순수. 네트워크·DB·시계 없음.
 *
 * 두 가지 뜻이 있고, 부르는 곳마다 어느 쪽인지 주석으로 밝힌다.
 * - 겉 낱말(surfaceWords): 읽기 양 세기용. don't 는 한 낱말. 서버 play_record_book_read 의 낱말 수
 *   (굽은 따옴표를 곧은 ' 로 바꾼 뒤 [A-Za-z]+(?:'[A-Za-z]+)? 로 센다)와 같은 수가 나와야 하는 곳.
 * - 앎 판정 낱말(knowledgeWords): 아는 낱말 비율·새 낱말·배운 낱말 판정용. 줄임꼴은 기능어가 아니다
 *   (사용자 결정 2026-12-24) — don't → do + not, it's → it + is, Pip's → pip 처럼 나눠 한 낱말씩 따로 본다.
 *
 * 굽은 따옴표(’ U+2019 · ‘ U+2018 · ʼ U+02BC)는 어느 쪽이든 곧은 ' 로 먼저 바꾼다 — don’t 가 don·t 로 갈라지지 않게.
 * 스크립트(scripts/play/own-stories/known-ratio.mjs)는 TS 를 부를 수 없어 같은 규칙을 그대로 옮겨 두었다 — 고치면 함께 고친다.
 */

/** 굽은 작은따옴표·변형 아포스트로피를 곧은 ' 로. */
export const normalizeQuotes = (text: string): string => text.replace(/[‘’ʼ]/g, "'")

/** 소문자 · 따옴표 정리 뒤 영어 낱말(줄임꼴·소유격은 한 낱말 — o'clock 같은 낱말도 그대로). */
export function surfaceWords(text: string): string[] {
  return normalizeQuotes(String(text ?? '')).toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) ?? []
}

/** 통째로 정해진 줄임꼴(규칙으로 못 푸는 것). */
const WHOLE: Readonly<Record<string, readonly string[]>> = {
  "can't": ['can', 'not'],
  "won't": ['will', 'not'],
  "shan't": ['shall', 'not'],
  "ain't": ['is', 'not'],
  "let's": ['let', 'us'],
  "y'all": ['you', 'all'],
}

/** 's 가 is 인 주어(그 밖의 's 는 소유격으로 보고 뗀다 — Pip's → pip). */
const S_IS = new Set(['it', 'he', 'she', 'that', 'this', 'what', 'where', 'there', 'here', 'who', 'how', 'when', 'why'])

/** 뒤에 붙는 줄임 조각 → 풀어 쓴 낱말. */
const SUFFIX: readonly (readonly [string, string])[] = [
  ["n't", 'not'],
  ["'re", 'are'],
  ["'ve", 'have'],
  ["'ll", 'will'],
  ["'m", 'am'],
  ["'d", 'would'],
]

/**
 * 낱말 하나(소문자 · 곧은 ')를 앎 판정 낱말로 푼다. 줄임꼴이 아니면 그대로 한 개.
 * don't → [do, not] · can't → [can, not] · won't → [will, not] · it's → [it, is] · I'm → [i, am] ·
 * you're → [you, are] · we'll → [we, will] · I've → [i, have] · I'd → [i, would] · let's → [let, us] ·
 * Pip's → [pip] · couldn't've → [could, not, have]. 모르는 ' 낱말(o'clock)은 그대로 둔다.
 */
export function expandContraction(word: string): string[] {
  let rest = normalizeQuotes(String(word ?? '')).toLowerCase()
  if (!rest) return []
  const tail: string[] = []
  for (;;) {
    const whole = WHOLE[rest]
    if (whole) return [...whole, ...tail]
    const hit = SUFFIX.find(([suffix]) => rest.endsWith(suffix) && rest.length > suffix.length)
    if (hit) {
      rest = rest.slice(0, -hit[0].length)
      tail.unshift(hit[1])
      continue
    }
    if (rest.endsWith("'s") && rest.length > 2) {
      const head = rest.slice(0, -2)
      return S_IS.has(head) ? [head, 'is', ...tail] : [head, ...tail]
    }
    return [rest, ...tail]
  }
}

/** 앎 판정 낱말 — 겉 낱말을 줄임꼴 풀기로 나눈 것(나온 순서 · 되풀이 그대로). */
export function knowledgeWords(text: string): string[] {
  return surfaceWords(text).flatMap(expandContraction)
}
