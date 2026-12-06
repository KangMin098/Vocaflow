// apps/web/src/lib/csat/trap-atlas-core.ts
//
// 오답 지도의 **원장 없는 핵** — 구운 `trap-atlas.json` 만 읽는다(원장 `criteria.json` · `lure-names.json` 없음).
// 클라이언트 레일 · 문항 찾기(`item-finder`)가 `RECENT_FROM` · 유형 목록만 쓰려고 `trap-atlas` 전체(원장 갈래 접기)를
// 브라우저 묶음에 끌고 오지 않게 나눈 것이다. `trap-atlas.ts` 가 이 파일을 그대로 다시 내보낸다.

import raw from './trap-atlas.json'

/**
 * 번들로 가는 예시 — **비어 있다**(Reveal Gate G3 · 2026-10-06 — 문항 ↔ 함정 연결 자체가 보류 문항의 오답 계열을 드러낸다).
 * 오답 선지 번호 · 끌리는 이유 · 버리는 법은 서버 전용 `trap-atlas-examples.ts` 가 보류 필터 뒤 내보낸다.
 */
export interface TrapExample {
  slug: string
  exam_label: string
  no: number
  type_id: string
}

export interface TrapEntry {
  key: string
  n: number
  recent: number
  items: number
  types: number
  by_type: Record<string, number>
  by_type_recent: Record<string, number>
  examples: TrapExample[]
}

export interface AtlasType {
  id: string
  name: string
  status: string
  distractors: number
  recent: number
  items: number
  named: number
}

export interface AtlasCorpus {
  exams: number
  items: number
  analyzed: number
  distractors: number
  distinct_traps: number
  named: number
  named_recent: number
  recent: number
  year_min: number
  year_max: number
}

interface Atlas {
  built_at: string
  recent_from: number
  min_n: number
  corpus: AtlasCorpus
  types: AtlasType[]
  traps: TrapEntry[]
}

// ⚠️ `as unknown as` 가 필요하다 — 구운 JSON 은 함정마다 `by_type` 의 **키가 다르므로**
//    TS 가 32개의 서로 다른 리터럴 타입으로 읽는다. `Record<string, number>` 와 직접
//    겹치지 않아 한 번에 단언할 수 없다. 모양이 맞는지는 `--check` 와 회귀가 지킨다.
const atlas = raw as unknown as Atlas

export const CORPUS: AtlasCorpus = atlas.corpus
export const RECENT_FROM: number = atlas.recent_from
export const BUILT_AT: string = atlas.built_at
/** 원본(옛 함정 이름) 줄 — 갈래로 합치기 전. 수치 검사 · 빌드 대조용. */
export const RAW_TRAPS: TrapEntry[] = atlas.traps
export const ATLAS_TYPES: AtlasType[] = atlas.types

/** 「킬러」 유형 — 이름으로 고른다(빈칸 · 순서 · 삽입). */
export const KILLER_PATTERN = /빈칸|순서|삽입/

export function killerTypeIds(): string[] {
  return ATLAS_TYPES.filter((t) => KILLER_PATTERN.test(t.name)).map((t) => t.id)
}
