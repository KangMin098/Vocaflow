// packages/library-pipeline/src/textbook/generated-inventory.ts
//
// **생성형 재고 — 저장하지 않는 초등 3종을 빌더로 실제로 세어 본다.**
//
// `rhyme` · `word_meaning` · `spell_blank` 는 `csat_dcp_items` 에 저장하지 않는 것이 설계다
// (`elementary.ts` 머리말). 그래서 집계표(`textbook_shelf_inventory()`)에는 그 세 유형의 행이 없고,
// 판정이 집계표만 보면 Dot Phonics 같은 권이 **없는 부족**을 적는다(REVIEW-3 4절 · 2026-12-05).
//
// ── 숫자를 상수로 두지 않는다 ────────────────────────────────────────
// 시리즈 정의 머리말에 적힌 「word_meaning 808 · rhyme 504 · spell_blank 약 528」은 SQL 로 빌더
// 조건을 옮긴 **근사**였다. 여기서는 조판기(`scripts/textbook/volume-pool.mjs` `loadElementaryPool`)와
// **같은 풀 · 같은 사전 · 같은 빌더 · 같은 해설 함수**를 돌려 그 V 에서 실제로 나오는 문항 수를 센다.
// 조판기가 찍는 것과 판정이 세는 것이 갈리면 화면이 「낼 수 있다」고 한 뒤 빈 권이 나온다.
//
// ── 해설 ────────────────────────────────────────────────────────────
// 생성형 문항은 `explain-fill` 이 닿지 않는다 — 조판기가 문항을 만들 때 `explainElementary` 로
// 그 자리에서 붙인다. 그래서 해설 수도 같은 함수가 null 이 아닌 수로 센다(지어낸 「해설 있음」이 아니다).

import {
  buildRhyme,
  buildSpellBlank,
  buildWordMeaning,
  type ElementaryWord,
} from './elementary'
import { explainElementary } from './explain-items'

/** 저장하지 않고 조판 때 만드는 유형. */
export const GENERATED_TYPES = ['rhyme', 'word_meaning', 'spell_blank'] as const
export type GeneratedType = (typeof GENERATED_TYPES)[number]

/**
 * V → 교육과정 별표 태그. **조판기 `ELEMENTARY_TAG`(volume-pool.mjs)와 같아야 한다** —
 * 그 파일은 .mjs 스크립트라 웹 서버가 import 할 수 없어 여기 한 벌을 두고, 테스트가 두 표를 대조한다.
 */
export const GENERATED_LIST_TAG: Readonly<Record<number, string>> = {
  1: 'kcurr2022_1',
  2: 'kcurr2022_1',
  3: 'kcurr2022_2',
}

/** 사전 행 → 빌더 낱말. 조판기와 같은 거름(소문자 · 2~12자 · 뜻 있음). */
export function toElementaryPool(
  rows: ReadonlyArray<{ word: unknown; meaning_ko?: unknown; rhyme_key?: unknown; synonyms?: unknown }>,
): ElementaryWord[] {
  return rows
    .map((r) => ({
      word: String(r.word).toLowerCase(),
      meaningKo: String(r.meaning_ko ?? ''),
      rhymeKey: (r.rhyme_key as string | null | undefined) || null,
      synonyms: Array.isArray(r.synonyms) ? (r.synonyms as string[]) : [],
    }))
    .filter((x) => /^[a-z]{2,12}$/.test(x.word) && x.meaningKo)
}

/** 철자 완성의 분모 — **사전 전체**의 3~8자 낱말(조판기와 같다). */
export function toSpellDictionary(words: ReadonlyArray<unknown>): Set<string> {
  return new Set(
    words.map((w) => String(w ?? '').toLowerCase()).filter((w) => /^[a-z]{3,8}$/.test(w)),
  )
}

export interface GeneratedCount {
  items: number
  /** `explainElementary` 가 해설을 낸 문항 수. */
  explained: number
}

/** 풀 하나에서 세 유형이 실제로 몇 문항·몇 해설이 나오는지. */
export function measureGenerated(
  pool: readonly ElementaryWord[],
  dictionary: ReadonlySet<string>,
): Record<GeneratedType, GeneratedCount> {
  const out = {
    rhyme: { items: 0, explained: 0 },
    word_meaning: { items: 0, explained: 0 },
    spell_blank: { items: 0, explained: 0 },
  }
  for (const w of pool) {
    for (const [type, built] of [
      ['rhyme', buildRhyme(w, pool)],
      ['word_meaning', buildWordMeaning(w, pool)],
      ['spell_blank', buildSpellBlank(w, dictionary)],
    ] as const) {
      if (!built) continue
      out[type].items += 1
      if (explainElementary(type, built.stem, built.choices, built.answer, built.answerText)) {
        out[type].explained += 1
      }
    }
  }
  return out
}

export interface GeneratedCell extends GeneratedCount {
  type: GeneratedType
  vLevel: number
}

/**
 * V 마다의 생성형 칸. 같은 태그를 쓰는 V 는 한 번만 센다.
 * @param pools 태그 → 그 태그의 풀.
 */
export function generatedCells(
  pools: ReadonlyMap<string, readonly ElementaryWord[]>,
  dictionary: ReadonlySet<string>,
): GeneratedCell[] {
  const byTag = new Map<string, Record<GeneratedType, GeneratedCount>>()
  const cells: GeneratedCell[] = []
  for (const [vStr, tag] of Object.entries(GENERATED_LIST_TAG)) {
    const pool = pools.get(tag)
    if (!pool) continue
    if (!byTag.has(tag)) byTag.set(tag, measureGenerated(pool, dictionary))
    const m = byTag.get(tag)!
    for (const type of GENERATED_TYPES) cells.push({ type, vLevel: Number(vStr), ...m[type] })
  }
  return cells
}
