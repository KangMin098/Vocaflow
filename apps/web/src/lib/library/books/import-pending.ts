// apps/web/src/lib/library/books/import-pending.ts
//
// 도서 **챕터 세트** 담기 부분 성공(구독 행은 남았는데 단어 적재는 안 됨)을 새로고침 뒤에도 식별한다 — DB 변경 없이.
//
// 공용 단어장(`lib/library/vocab/import-pending.ts`)의 확인기는 챕터 세트에 맞지 않는다. 챕터 세트의 담기는 `commit_chapter_vocab`
// 이 `deliver_chapter_vocab` 의 선정(세트 단어 중 **내가 아직 갖지 않은 것**만 모아 i+1 재랭킹 · 8~30개)을 그대로 적재하므로,
// 세트의 첫 분량 표제어를 보유했는지로는 「적재 안 됨」과 「선정이 비어 0건 적재가 정상」을 가를 수 없다.
//
// 그래서 선정기 자체를 신호로 쓴다(읽기 전용 · 멱등 · supabase/migrations/20260811135625_commit_chapter_vocab.sql):
//   · 풀(세트 단어 − 내 보유 단어, 대소문자 무시)이 비면 deliver 는 **0행** — 담을 것이 없으니 출처 행 0 은 정상이다 → imported
//   · 풀에 하나라도 있으면 deliver 는 **1행 이상**(분량 하한 8) — commit 이 성공했다면 그 행들이 이 세트 출처로 들어가 있어야 한다.
//     그런데 이 세트 출처의 내 행이 0 이면 적재가 안 된 것이다 → missing
//   · RPC 실패는 모르는 것 — unknown(pending 으로 말하지 않는다)
// 후보 선별(구독 중 · 단어 있음 · 출처 행 0)은 공용 단어장과 같은 규칙을 재사용한다(`importPendingCandidates`).
//
// 상한: 한 책의 챕터 세트는 수백 개일 수 있고(Clarissa 450) 후보마다 RPC 하나다. 한 번의 페이지 로드에서 챕터 순으로
// CHAPTER_IMPORT_PROBE_MAX 개까지만 확인한다 — 넘는 것은 unknown(다음 로드에서 앞의 것이 담기면 차례로 확인된다).
// 실측 2026-11-10(읽기 전용 SQL): 챕터 세트 구독 270건 중 출처 행 0 이 123건(한 계정), 전부 풀이 비어 있지 않음 — 한 책에 54건.
//
// 알려진 한계(공용 단어장 판정과 같다): 담은 뒤 그 챕터 단어를 전부 지운 학습자도 같은 모양이라 「다시 담기」가 보인다.
// 다시 담기는 선택이며 자동 재시도는 없다.

import type { SupabaseClient } from '@supabase/supabase-js'

import { deliverChapterVocab } from '@/lib/library/chapter-words-queries'
import {
  importPendingCandidates,
  resolveImportPending,
  type ImportPendingSetLike,
  type ImportProbeResult,
} from '@/lib/library/vocab/import-pending'

/** 한 번의 페이지 로드에서 확인하는 후보 수 상한 — 후보마다 deliver_chapter_vocab RPC 하나(병렬). */
export const CHAPTER_IMPORT_PROBE_MAX = 30

export interface ChapterImportPendingSetLike extends ImportPendingSetLike {
  chapterIdx: number
}

/**
 * 한 챕터 세트에 지금 담을 단어가 있는가. deliver 가 1행 이상이면 담겼어야 할 단어가 있는데 출처 행이 0 인 것 → missing.
 * 0행이면 풀이 비어 0건 적재가 정상 → imported. RPC 실패(던짐)는 호출부(resolveImportPending)가 unknown 으로 받는다.
 */
export async function probeChapterSetImport(
  supabase: SupabaseClient,
  bookId: string,
  chapterIdx: number,
): Promise<ImportProbeResult> {
  const delivered = await deliverChapterVocab(supabase, bookId, chapterIdx)
  return delivered.words.length > 0 ? 'missing' : 'imported'
}

/** 후보를 챕터 순으로 상한까지만 — 나머지는 이번 로드에서 확인하지 않는다(unknown). */
export function chapterImportPendingCandidates(
  sets: readonly ChapterImportPendingSetLike[],
  subscribed: ReadonlySet<string>,
  max: number = CHAPTER_IMPORT_PROBE_MAX,
): ChapterImportPendingSetLike[] {
  const ids = new Set(importPendingCandidates(sets, subscribed))
  return sets
    .filter((s) => ids.has(s.id))
    .sort((a, b) => a.chapterIdx - b.chapterIdx)
    .slice(0, max)
}

/** 페이지용 한 벌 — 후보 선별 → deliver 확인 → 부분 성공 세트 id 집합. 비로그인 · 후보 없음이면 요청 0. */
export async function fetchChapterImportPendingSetIds(
  supabase: SupabaseClient,
  userId: string | null,
  bookId: string,
  sets: readonly ChapterImportPendingSetLike[],
  subscribed: ReadonlySet<string>,
): Promise<Set<string>> {
  if (!userId) return new Set()
  const candidates = chapterImportPendingCandidates(sets, subscribed)
  if (candidates.length === 0) return new Set()
  const chapterOf = new Map(candidates.map((s) => [s.id, s.chapterIdx] as const))
  return resolveImportPending(
    candidates.map((s) => s.id),
    (id) => probeChapterSetImport(supabase, bookId, chapterOf.get(id) ?? 0),
  )
}
