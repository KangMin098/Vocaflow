// apps/web/src/lib/play-content/listen-read.ts
// 계약 판 14 §33~36 — 섬 4부터 들으며 읽기 · 혼자 읽기 판정과, 누를 낱말을 쪽 글에 표시하는 순수 함수.
// 판정 규칙은 play-factory/read-aloud-words.ts(listenReadChoice · meaningLemmas · lemmaOf)가 정본이고 여기서는 오늘의 책 자료를 넘겨 줄 뿐이다.
import { lemmaOf, listenReadChoice, meaningLemmas, READ_ALOUD_FUNCTION_WORDS, type ListenReadChoice } from '@/lib/play-factory/read-aloud-words'
import { knowledgeWords } from './word-tokens'
import type { TodayBook } from './book-reads'

export type ListenReadBook = Pick<TodayBook, 'pages'> & Partial<Pick<TodayBook, 'premeet' | 'names' | 'clearComplete'>>

/** 배운 낱말(소문자) 집합 — 낱말 그대로와 그 원형(lemmaOf) 둘 다. 책 쪽도 원형으로 대니 복수꼴로 배운 낱말이 맞게 잡힌다. */
export function knownLemmas(learned: Iterable<string>): Set<string> {
  const known = new Set<string>()
  for (const raw of learned) {
    const word = String(raw).trim().toLowerCase()
    if (!word) continue
    known.add(word)
    known.add(lemmaOf(word))
  }
  return known
}

/** 이 책을 이 아이(섬 · 배운 낱말)가 어떻게 여는가 — solo(98%) · listen_read(95% + 또렷한 벌 모든 문장) · null(열지 않음). */
export function bookListenRead(book: ListenReadBook, learned: Iterable<string>, island: number): ListenReadChoice {
  return listenReadChoice({
    lemmas: meaningLemmas(book.pages.map(page => page.text)),
    known: knownLemmas(learned),
    premeet: book.premeet ?? [],
    names: book.names ?? [],
    island,
    hasClear: book.clearComplete === true,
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
