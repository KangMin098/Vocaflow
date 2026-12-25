// apps/web/src/lib/play-content/guide-shelf-fit.ts
/**
 * 이끎 책장 거르기(방법 정렬 6차 — 5차 독립 검토 1번 남은 항목, 2026-12-22 사용자 결정) — 순수. 네트워크·DB·시계 없음.
 * 오늘의 책(pickTodayBook)·한 권 더(pickMoreBooks)와 같은 규칙을 이끎 책장의 **새 책**에도 건다.
 * - 섬 1~3(구간 가·나): 아이와 같은 구간의 책만(stageOf(책 단계) = stageOf(아이 섬)).
 * - 섬 1~2: 읽어 주기 책(단계 1~2)만, 그리고 readAloudChoice 가 되는 책만 — 배운 낱말 80% 미만은 어떤 경우에도 내지 않고,
 *   80~95%는 미리 만나기 낱말 셋 이하로 95%를 채울 때만.
 * - 이미 끝까지 읽은 책(내 책장 다시 읽기)은 거르지 않는다 — 고를 때 맞았던 책이고 다시 읽기는 새 낱말을 보태지 않는다.
 * - 아이의 섬을 모르면(island 없음) 섬 1·구간 가로 본다(7차 bookPickIsland) — 오늘의 책·한 권 더와 같다.
 * 이끎 꾸러미에는 「그림으로 이해되는 책」 표시가 없어 단계 1~2를 읽어 주기 책으로 본다(이끎 기본 방식과 같음).
 */
import { readAloudChoice } from './read-aloud-fit'
import { bookPickIsland, stageOf } from './stages'

export interface GuideShelfBook {
  id: string
  level: number
  pages: readonly { text: string }[]
  /** 이 책 앞에서 미리 만날 낱말(꾸러미 premeet, 아이에 맞춘 뒤) */
  meet: readonly { word: string }[]
  /** 이 책의 이름(꾸러미 premeet.names) — 아는 낱말로 센다(계약 판 14 §33 · R3). 없으면 이름 없음. */
  names?: readonly string[]
}

export interface GuideShelfFitInput {
  /** 아이의 현재 섬(1~6). 모르면 undefined — 섬 1로 본다. */
  island?: number
  /** 배운 낱말(마친 코스의 낱말 — 오늘의 책과 같은 learnedWordsOf) */
  learnedWords: Iterable<string>
  /** 끝까지 읽은 이끎 책 id */
  readBookIds: Iterable<string>
}

export function fitGuideShelf<T extends GuideShelfBook>(books: readonly T[], input: GuideShelfFitInput): T[] {
  const island = bookPickIsland(input.island)
  if (island > 3) return [...books]
  const stage = stageOf(island)
  const read = new Set(input.readBookIds)
  const learned = [...input.learnedWords]
  const picture = island <= 2
  return books.filter(book => {
    if (read.has(book.id)) return true
    if (stageOf(book.level) !== stage) return false
    if (!picture) return true
    return book.level <= 2 && readAloudChoice(book.pages, learned, book.meet.map(word => word.word), book.names ?? []).eligible
  })
}
