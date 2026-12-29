// apps/web/src/lib/play-content/listen-read.ts
// 계약 판 14 §33~36 — 섬 4부터 들으며 읽기 · 혼자 읽기 판정과, 누를 낱말을 쪽 글에 표시하는 순수 함수.
// 판정 규칙은 play-factory/read-aloud-words.ts(listenReadChoice · meaningLemmas · lemmaOf)가 정본이고 여기서는 오늘의 책 자료를 넘겨 줄 뿐이다.
import { lemmaOf, listenReadChoice, meaningLemmas, READ_ALOUD_FUNCTION_WORDS, type ListenReadChoice } from '@/lib/play-factory/read-aloud-words'
import { knowledgeWords } from './word-tokens'
import type { TodayBook } from './book-reads'

export type ListenReadBook = Pick<TodayBook, 'pages'> & Partial<Pick<TodayBook, 'premeet' | 'names' | 'clearComplete' | 'silent'>>

/**
 * 배운 낱말(소문자) 집합 — 낱말 그대로와 그 원형(lemmaOf) 둘 다. 책 쪽도 원형으로 대니 복수꼴로 배운 낱말이 맞게 잡힌다.
 * 58차: 배운 낱말의 규칙 굴절꼴(regularForms)과 그 꼴의 lemmaOf 도 아는 것으로 둔다 — 책 쪽 원형은 규칙만 써서
 * cookies → cooky · goes → goe · says → says 처럼 배운 낱말과 어긋났고, -ed · -ing 은 떼지 않는다(불규칙 오판 방지).
 * 아는 낱말에서 꼴을 만들기만 하므로(책 낱말을 깎지 않는다) 모르는 낱말을 아는 것으로 세지 않는다.
 */
export function knownLemmas(learned: Iterable<string>): Set<string> {
  const known = new Set<string>()
  for (const raw of learned) {
    const word = String(raw).trim().toLowerCase()
    if (!word) continue
    known.add(word)
    known.add(lemmaOf(word))
    if (!/^[a-z]+$/.test(word)) continue
    for (const form of regularForms(word)) { known.add(form); known.add(lemmaOf(form)) }
  }
  return known
}

/** 낱말 하나의 규칙 굴절꼴 — 복수·3인칭(-s · -es · -ies) · 소유격 's · 과거(-ed · -d · -ied) · -ing(e 떼기 · 짧은 낱말 끝 자음 겹치기). */
export function regularForms(word: string): string[] {
  // 두 글자 이하(a · be · us · in)는 만들지 않는다 — as · bed · uses 처럼 다른 낱말이 된다.
  // 다만 go · do 의 3인칭 -es(goes · does)는 만든다.
  if (word.length < 3) return word.endsWith('o') ? [`${word}es`] : []
  const forms = [`${word}s`, `${word}'s`]
  if (/(s|x|z|ch|sh|o)$/.test(word)) forms.push(`${word}es`)
  // 짧은 자음-모음-자음 낱말(stop · run · sit)은 끝 자음을 겹친 꼴만 — hop → hopped(hoped 가 아니다). w · x · y 끝은 겹치지 않는다.
  if (word.length <= 4 && /[^aeiou][aeiou][^aeiouwxy]$/.test(word)) return [...forms, `${word}${word.slice(-1)}ed`, `${word}${word.slice(-1)}ing`]
  if (/[^aeiou]y$/.test(word)) forms.push(`${word.slice(0, -1)}ies`, `${word.slice(0, -1)}ied`)
  else if (!word.endsWith('ee')) forms.push(word.endsWith('e') ? `${word}d` : `${word}ed`)
  if (word.endsWith('ie')) forms.push(`${word.slice(0, -2)}ying`)
  else forms.push(word.endsWith('e') && !word.endsWith('ee') ? `${word.slice(0, -1)}ing` : `${word}ing`)
  return forms
}

/** 이 책을 이 아이(섬 · 배운 낱말)가 어떻게 여는가 — solo(98%) · listen_read(95% + 또렷한 벌 모든 문장) · null(열지 않음). */
export function bookListenRead(book: ListenReadBook, learned: Iterable<string>, island: number): ListenReadChoice {
  return listenReadChoice({
    lemmas: meaningLemmas(book.pages.map(page => page.text)),
    known: knownLemmas(learned),
    premeet: book.premeet ?? [],
    names: book.names ?? [],
    island,
    // 58차: 개발 열림 소리 없는 책(silent — 개발 환경 devOpen 책만 silentTodayBook 이 만든다)은 또렷한 벌 낭독이 없어도 들으며 읽기(95%)를 연다.
    // 「개발에서 소리 없이도 읽히게 한 것」(56차 §69)과 같은 길. 운영·시험은 devOpen 이 비어 silent 책이 없으니 지금 그대로(clearComplete 만).
    hasClear: book.clearComplete === true || book.silent === true,
  })
}

export interface PressToken {
  /** 화면에 그대로 보일 겉 낱말(문장부호 포함) */
  text: string
  /** 누를 낱말이면 그 원형(소리 클립 이름 word/<w>@<bookId> 의 w) — 아니면 null */
  press: string | null
}

/**
 * 쪽 글을 겉 낱말로 나누고, 누를 낱말(pressWords — 원형)에 드는 겉 낱말을 표시한다.
 * 줄임꼴(don't → do + not)은 풀린 낱말 가운데 하나라도 누를 낱말이면 겉 낱말 하나를 단추로 한다. 기능어는 누를 낱말이 아니다.
 * 같은 낱말이 여러 번 나오면 모두 표시한다(아이는 어디서든 누를 수 있다).
 */
export function pressTokens(text: string, pressWords: readonly string[]): PressToken[] {
  const press = new Set(pressWords.map(word => word.toLowerCase()))
  return String(text).split(/\s+/).filter(Boolean).map(surface => {
    if (!press.size) return { text: surface, press: null }
    const hit = knowledgeWords(surface).map(word => lemmaOf(word)).find(lemma => press.has(lemma) && !READ_ALOUD_FUNCTION_WORDS.has(lemma))
    return { text: surface, press: hit ?? null }
  })
}
