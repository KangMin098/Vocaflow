// apps/web/src/lib/csat/vocab-load.ts
//
// 문항별 어휘 부담(설계 B1 §3-8 · B10-1) — 지문의 낱말을 사전 V-Level 로 센 값을 읽고, 학습자의 어휘 수준에서
// 「이 지문은 어휘부터」인지 가린다. 서버 전용(자료 파일이 크다 — 화면 묶음에 싣지 않는다).
//   자료: vocab-load-data.json — `scripts/csat/vocab-load.mjs --write` 가 DB 지문 × shared_dictionary 로 만든다. 숫자뿐이다
//         (문항 id · 지문 해시 · 전체 낱말 수 · 사전에서 못 찾은 낱말 수 · V0…V11 낱말 수). 손으로 고치지 않는다.
//   판정: 학습자 수준 L 이하 낱말의 비율(사전에서 찾은 낱말 가운데)이 TextFit 의 학습 경계(BAND_THRESHOLDS.study = 0.90)에
//         못 미치면 어휘부터. 이 비율은 **수준만 본 위쪽 어림**이다 — 수준 안의 낱말을 다 안다고 본다. 개인 단어 기록은 읽지 않는다.
//         그래서 「어휘부터」는 좁게 뜨고(확실할 때만), 뜨지 않았다고 어휘가 충분하다는 뜻은 아니다.
// 숙달 · 지도 상태 · 계획에는 쓰지 않는다(안내용). 수준을 모르면(미진단) 판정하지 않는다.

import 'server-only'

import { BAND_THRESHOLDS } from '@/lib/textfit/coverage'

import data from './vocab-load-data.json'

export interface VocabLoad {
  /** 전체 낱말 수(등장 횟수) */
  total: number
  /** 사전에서 수준을 찾지 못한 낱말 수(고유명사 · 사전에 없는 낱말) */
  unresolved: number
  /** V0 … V11 낱말 수 */
  byLevel: number[]
}

const ITEMS = (data as unknown as { levels: number; items: Record<string, (string | number)[]> }).items

/** 그 문항의 어휘 부담. 자료가 없으면 null(지문이 없거나 아직 세지 않은 문항) */
export function vocabLoadOf(itemRef: string): VocabLoad | null {
  const row = ITEMS[itemRef]
  if (!row) return null
  const [, total, unresolved, ...byLevel] = row
  return { total: Number(total), unresolved: Number(unresolved), byLevel: byLevel.map(Number) }
}

/** 판정에 필요한 최소 낱말 수 — 너무 짧은 지문(도표 · 안내문 일부)은 비율이 흔들린다 */
export const MIN_VOCAB_WORDS = 40

export type VocabVerdict =
  | { state: 'unknown'; why: 'no_data' | 'no_level' | 'too_short' }
  | { state: 'ok' | 'vocab_first'; /** 수준 L 이하 낱말 수 / 사전에서 찾은 낱말 수 */ known: number; counted: number; /** 수준 위 낱말 수 */ above: number }

/** 순수 — 학습자 V-Level(1~11 · 미진단 null)에서 이 지문이 어휘부터인가 */
export function vocabVerdict(load: VocabLoad | null, vLevel: number | null): VocabVerdict {
  if (!load) return { state: 'unknown', why: 'no_data' }
  if (vLevel === null || !Number.isInteger(vLevel) || vLevel <= 0) return { state: 'unknown', why: 'no_level' }
  const counted = load.total - load.unresolved
  if (counted < MIN_VOCAB_WORDS) return { state: 'unknown', why: 'too_short' }
  const known = load.byLevel.reduce((s, n, level) => s + (level <= vLevel ? n : 0), 0)
  return { state: known / counted < BAND_THRESHOLDS.study ? 'vocab_first' : 'ok', known, counted, above: counted - known }
}
