// apps/web/src/lib/play-factory/open-sea-stage.ts
//
// 열린 바다 사다리(S4)의 Play 단계 — 원천마다 스스로 매긴 읽기 수준을 StoryWeaver 단계(1~4) 척도로 옮긴다.
// StoryWeaver 는 자기 level 을 그대로 쓴다(기존 경로 불변). 다른 원천은 2026-12-16 적재본의 본문 길이(중앙값 낱말 수)로 맞췄다:
//   StoryWeaver 2단계 ≈ 209 · 3단계 ≈ 639
//   African Storybook(level 1–5): 1 ≈ 73 · 2 ≈ 126 · 3 「First paragraphs」 ≈ 196 · 4 「Longer paragraphs」 ≈ 503
//   Let's Read(readingLevel 0–5): 1 ≈ 65 · 2 ≈ 193 · 3 ≈ 485 · 4 ≈ 410(1권)
// 그래서 ASB 3 → 2단계 · ASB 4 → 3단계, Let's Read 2 → 2단계 · 3 → 3단계. 그 아래는 1단계, 그 위는 4단계.
// GDL · Book Dash 는 카탈로그에 원천 수준이 없다(GDL 이 StoryWeaver 판본이면 storyweaver.level 경로로 잡힌다).
// 그런 책은 본문 낱말 수 대체 규칙(openSeaStageFromWordCount)으로 단계를 정해 카탈로그 curation_meta.open_sea_stage 에 적는다.
//   2026-12-17 수준 있는 ready/published 361권의 단계별 중앙값: 1단계 ≈ 65–125 · 2단계 ≈ 203–210 · 3단계 ≈ 409–640 · 4단계 ≈ 1,107(SW).
//   경계 = 이웃 중앙값의 기하 평균(≈100·205·500·1,100) → 145 · 320 · 740. 같은 361권 재현: 정확 61% · ±1단계 95%.
//   book_v_level 은 단계 2·3 모두 중앙값 3–4 라 변별력이 없어 쓰지 않는다. 낱말 0(글 없는 책)·미상은 null.

export type OpenSeaStage = 1 | 2 | 3 | 4

const TABLE: Record<string, Record<number, OpenSeaStage>> = {
  african_storybook: { 1: 1, 2: 1, 3: 2, 4: 3, 5: 4 },
  lets_read: { 0: 1, 1: 1, 2: 2, 3: 3, 4: 4, 5: 4 },
}

/** 원천 자체 수준 → Play 열린 바다 단계. 모르는 원천·수준은 null. */
export function openSeaStageFromSourceLevel(source: string, level: unknown): OpenSeaStage | null {
  const n = typeof level === 'number' ? level : typeof level === 'string' && level.trim() !== '' ? Number(level) : NaN
  if (!Number.isInteger(n)) return null
  if (source === 'storyweaver' || source === 'gdl') return n >= 1 && n <= 4 ? (n as OpenSeaStage) : null
  return TABLE[source]?.[n] ?? null
}

/** 낱말 수 경계(미만) — 위 주석의 근거. */
export const OPEN_SEA_WORD_BOUNDS = [145, 320, 740] as const
export const OPEN_SEA_WORD_BASIS = 'word_count_v1'

/** 원천 수준이 없는 책의 대체 단계 — 본문 낱말 수(library_books.word_count). */
export function openSeaStageFromWordCount(wordCount: unknown): OpenSeaStage | null {
  if (typeof wordCount !== 'number' || !Number.isFinite(wordCount) || wordCount <= 0) return null
  const i = OPEN_SEA_WORD_BOUNDS.findIndex((b) => wordCount < b)
  return (i < 0 ? 4 : i + 1) as OpenSeaStage
}

/** 책 하나의 단계 — StoryWeaver level → 원천 수준(카탈로그) → 저장된 대체 단계(open_sea_stage) → 낱말 수 대체 순. */
export function openSeaStage(book: { source: string; swLevel: number | null; sourceLevel: unknown; storedStage?: unknown; wordCount?: unknown }): OpenSeaStage | null {
  if (book.swLevel != null) return openSeaStageFromSourceLevel('storyweaver', book.swLevel)
  const fromSource = openSeaStageFromSourceLevel(book.source, book.sourceLevel)
  if (fromSource != null) return fromSource
  const stored = openSeaStageFromSourceLevel('storyweaver', book.storedStage)
  if (stored != null) return stored
  return openSeaStageFromWordCount(book.wordCount)
}
