// apps/web/src/lib/dictation/restored-attempts.ts
//
// 이 기기 캐시 없이 이어 푼 세션의 **이미 저장된 시도**를 그대로 옮겨 담는다(T-0429).
//
// 왜 필요한가: 복원은 마지막 item_idx 만 읽었고, 완주 집계는 메모리의 문항만 셌다.
//   저장된 0번 0% + 이어서 1번 100% → 결과가 2문항 50% 가 아니라 1문항 100% 로 남았다.
//
// 지키는 것:
//   - 저장된 사실만 옮긴다 — ScoringResult · 당시 피드백 · 오류 패턴 · 키 입력 횟수 · 최대 힌트 단계는 **지어내지 않는다**.
//   - 한 행이라도 못 믿으면(형태 불량 · 범위 밖 · 중복 · 자료 불일치 · 앞 문항이 빈 채 뒤 문항만 있음) 전체를 쓰지 않는다.
//     조용히 빼거나 0 으로 세면 결과가 다시 틀어진다 — 호출부는 unavailable 로 닫는다.

import { scoreSentence } from './scoring'
import { evaluateTargets } from './targets'
import type { DictationItem, WordResult } from './types'

/** 저장된 시도 한 행 — DB 에 실제로 남은 값만 */
export interface RestoredAttempt {
  itemIdx: number
  userInput: string
  /** 0~100 */
  accuracy: number
  skipped: boolean
  /** 그 문항에서 쓴 힌트 수 — 강도(최대 단계)는 저장되지 않는다 */
  hintsUsed: number
  replayCount: number
  wordResults: WordResult[]
  errorTags: string[]
  targetWords: string[]
  targetHits: string[]
}

export type RestoredProjection =
  | { ok: true; attempts: RestoredAttempt[] }
  | { ok: false; reason: 'malformed' | 'out-of-range' | 'duplicate' | 'mismatch' | 'gap' }

/** 복원 조회가 읽는 열 — persist.ts 와 테스트가 같은 목록을 쓴다 */
export const RESTORED_ATTEMPT_COLUMNS =
  'session_id, user_id, item_idx, expected, user_input, accuracy, hints_used, replay_count, skipped, word_results, error_tags, target_words, target_hits'

const WORD_STATUS = new Set(['correct', 'misspelled', 'wrong', 'missing', 'extra'])

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')

function isWordResult(v: unknown): v is WordResult {
  return (
    isObj(v) &&
    typeof v.expected === 'string' &&
    typeof v.actual === 'string' &&
    typeof v.status === 'string' &&
    WORD_STATUS.has(v.status) &&
    typeof v.similarity === 'number' &&
    Number.isFinite(v.similarity)
  )
}

/**
 * 저장된 정렬이 이 문항의 타깃을 채점할 수 있는가 — 정답 문장 자체의 정렬로 채점되는 타깃(문장에 실제로 있는 타깃)은
 * 저장된 정렬로도 채점돼야 한다. 문장에 없는 타깃(데이터 불일치 · graded:false)은 원래도 채점하지 않으므로 요구하지 않는다.
 */
function alignmentCoversTargets(item: DictationItem, stored: WordResult[]): boolean {
  const base = { expected: item.expectedText, targetWords: item.targetWords, targetForms: item.targetForms ?? {}, hintsUsed: 0, maxHintLevel: 0, replayCount: 0, skipped: false }
  const reference = evaluateTargets({ ...base, wordResults: scoreSentence(item.expectedText, item.expectedText, 'strict').wordResults })
  const fromStored = evaluateTargets({ ...base, wordResults: stored })
  return reference.every((ref, i) => !ref.graded || fromStored[i]?.graded === true)
}

function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i])
}

/**
 * 저장된 시도 행 → 검증된 투영. 행 순서는 상관없다(문항 번호로 정렬한다).
 * @param rows   조회 결과(배열이어야 한다 — null · 오류는 호출부가 먼저 거른다)
 * @param items  그 세션 행의 문항 목록(정답 문장 · 타깃 낱말 대조용)
 * @param sessionId · owner  읽은 세션 행의 id · user_id — 다른 세션 · 다른 주인 행은 불일치
 */
export function projectRestoredAttempts(
  rows: unknown[],
  items: DictationItem[],
  sessionId: string,
  owner: string | null,
): RestoredProjection {
  const out: RestoredAttempt[] = []
  const seen = new Set<number>()
  for (const r of rows) {
    if (!isObj(r)) return { ok: false, reason: 'malformed' }
    const idx = r.item_idx
    if (!isCount(idx)) return { ok: false, reason: 'malformed' }
    if (idx >= items.length) return { ok: false, reason: 'out-of-range' }
    if (seen.has(idx)) return { ok: false, reason: 'duplicate' }
    seen.add(idx)
    if (r.session_id !== sessionId || r.user_id !== owner) return { ok: false, reason: 'mismatch' }
    const item = items[idx]
    if (!item || typeof item.expectedText !== 'string' || !Array.isArray(item.targetWords)) return { ok: false, reason: 'mismatch' }
    if (typeof r.expected !== 'string') return { ok: false, reason: 'malformed' }
    if (r.expected !== item.expectedText) return { ok: false, reason: 'mismatch' }
    const acc = r.accuracy
    if (typeof acc !== 'number' || !Number.isFinite(acc) || acc < 0 || acc > 100) return { ok: false, reason: 'malformed' }
    if (typeof r.skipped !== 'boolean' || typeof r.user_input !== 'string') return { ok: false, reason: 'malformed' }
    if (!isCount(r.hints_used) || !isCount(r.replay_count)) return { ok: false, reason: 'malformed' }
    if (!Array.isArray(r.word_results) || !r.word_results.every(isWordResult)) return { ok: false, reason: 'malformed' }
    if (!isStrArr(r.error_tags) || !isStrArr(r.target_words) || !isStrArr(r.target_hits)) return { ok: false, reason: 'malformed' }
    if (!sameList(r.target_words, item.targetWords)) return { ok: false, reason: 'mismatch' }
    // 채점한 시도는 타깃 정렬 사실이 있어야 한다(T-0429 F01) — 정렬이 비었거나 타깃 토큰이 빠지면 그 타깃의 이번 등급을 모른다.
    //   그대로 받으면 그 타깃이 「채점 안 됨」으로 빠지고, 뒤에서 같은 낱말을 맞힌 높은 등급이 세션 최저로 남는다. 등급을 지어내지 않고 거부한다.
    if (!r.skipped && item.targetWords.length > 0 && !alignmentCoversTargets(item, r.word_results as WordResult[])) {
      return { ok: false, reason: 'mismatch' }
    }
    out.push({
      itemIdx: idx,
      userInput: r.user_input,
      accuracy: acc,
      skipped: r.skipped,
      hintsUsed: r.hints_used,
      replayCount: r.replay_count,
      wordResults: r.word_results.map((w) => ({ ...w })),
      errorTags: [...r.error_tags],
      targetWords: [...r.target_words],
      targetHits: [...r.target_hits],
    })
  }
  out.sort((a, b) => a.itemIdx - b.itemIdx)
  // 앞 문항이 빈 채 뒤 문항만 저장돼 있으면, 어디서 이어야 할지 저장된 사실이 말하지 않는다 — 건너뛰지 않는다
  if (out.some((a, i) => a.itemIdx !== i)) return { ok: false, reason: 'gap' }
  return { ok: true, attempts: out }
}

/** 힌트를 쓴 저장 시도의 타깃 낱말 — 최대 힌트 단계가 남지 않아 이번 복습 등급을 알 수 없다 */
export function unknownHintTargets(attempts: RestoredAttempt[] | undefined): Set<string> {
  const s = new Set<string>()
  for (const a of attempts ?? []) {
    if (a.hintsUsed > 0 && !a.skipped) for (const w of a.targetWords) s.add(w)
  }
  return s
}
