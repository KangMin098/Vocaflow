// apps/web/src/lib/library/vocab/import-pending.ts
//
// 단어장 담기 **부분 성공**(구독 행은 남았는데 단어 적재는 안 됨)을 새로고침 뒤에도 식별한다 — DB 변경 없이.
//
// 담기(subscribeSet)는 ① 구독 upsert → ② 첫 분량 단어 조회 → ③ vocabularies 적재 순서라, ②·③ 에서 실패하면 서버에는
// 「구독 중 · 단어 0개」만 남는다. 그 세션에서는 응답의 `subscribed:true` 로 「다시 담기」를 보이지만(`subscribe-outcome.ts`),
// 새로고침 뒤에는 그 표지가 없다. 여기서는 이미 있는 두 수치로 다시 가려낸다:
//   · 구독 중(`user_word_set_subscriptions`) 이고
//   · 세트에 단어가 있는데(`wordCount > 0`)
//   · 내 vocabularies 중 그 세트 출처(`shared_set_id`)로 담긴 행이 0 (`ownedCount === 0`, 세트 조회와 같은 왕복의 역임베드)
// 이면 **후보**다. 후보는 한 번 더 확인한다 — 담기가 성공했더라도 첫 분량이 전부 이미 보유한 단어였으면(ignoreDuplicates)
// 출처 행이 0 이기 때문이다. 그 세트의 첫 분량 표제어(담기와 같은 순서 · 원형 우선) 중 **하나라도** 내 단어장에 있으면
// 담긴 것으로 본다. 하나도 없으면 적재가 안 된 것이다(성공했다면 그 표제어들이 들어 있어야 한다).
//
// 모르는 것은 pending 으로 말하지 않는다 — 조회 실패 · 셀 수 없음(ownedCount null)은 후보에서 뺀다. 자동 재시도는 없다(화면의 「다시 담기」만).
// 요청 수: 후보가 없으면 0. 후보 하나당 2(표제어 · 보유 확인). 실측 2026-11-10: 도서 외 발행 세트 구독 4건 중 후보 2 · 모두 미적재.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'

/** 담기(subscribeSet)의 첫 분량 상한과 같다 — 그보다 많이 보면 담기가 넣지 않은 단어로 판정하게 된다. */
export const IMPORT_PROBE_LIMIT = 40

export type ImportProbeResult = 'imported' | 'missing' | 'unknown'

export interface ImportPendingSetLike {
  id: string
  wordCount: number
  ownedCount?: number | null
}

/** 구독 중 · 단어 있음 · 출처 행 0 — 확인이 필요한 세트. 못 센 것(null · 생략)은 후보가 아니다. */
export function importPendingCandidates(sets: readonly ImportPendingSetLike[], subscribed: ReadonlySet<string>): string[] {
  return sets
    .filter((s) => subscribed.has(s.id) && s.wordCount > 0 && s.ownedCount === 0)
    .map((s) => s.id)
}

/**
 * 후보마다 확인기를 불러 `missing` 인 세트만 돌려준다. `unknown`(조회 실패)은 pending 으로 말하지 않는다.
 * 확인기 하나가 던져도 나머지 세트의 판정은 유지한다.
 */
export async function resolveImportPending(
  candidates: readonly string[],
  probe: (setId: string) => Promise<ImportProbeResult>,
): Promise<Set<string>> {
  const results = await Promise.all(
    candidates.map(async (id) => {
      try {
        return [id, await probe(id)] as const
      } catch {
        return [id, 'unknown'] as const
      }
    }),
  )
  return new Set(results.filter(([, r]) => r === 'missing').map(([id]) => id))
}

/** 담기와 같은 표제어 규칙 — 원형이 있으면 원형, 없으면 표면형(actions.ts headword). */
function headword(w: { word: string; lemma: string | null }): string {
  return w.lemma?.trim() || w.word
}

/**
 * 한 세트의 첫 분량 표제어 중 내 단어장에 있는 것이 있는가. 담기와 **같은 순서 · 같은 상한 · 같은 표제어 규칙**으로 읽는다.
 * 세트에 읽을 단어가 없으면 판단할 수 없으므로 unknown.
 */
export async function probeSetImport(
  supabase: SupabaseClient<Database>,
  userId: string,
  setId: string,
): Promise<ImportProbeResult> {
  const { data: words, error: wErr } = await supabase
    .from('shared_words')
    .select('word, lemma')
    .eq('set_id', setId)
    .order('sort_order', { ascending: true, nullsFirst: false })
    .limit(IMPORT_PROBE_LIMIT)
  if (wErr || !words || words.length === 0) return 'unknown'

  const { count, error: vErr } = await supabase
    .from('vocabularies')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .in('word', words.map(headword))
  if (vErr || typeof count !== 'number') return 'unknown'
  return count > 0 ? 'imported' : 'missing'
}

/** 페이지용 한 벌 — 후보 선별 → 확인 → 부분 성공 세트 id 집합. 비로그인 · 후보 없음이면 요청 0. */
export async function fetchImportPendingSetIds(
  supabase: SupabaseClient<Database>,
  userId: string | null,
  sets: readonly ImportPendingSetLike[],
  subscribed: ReadonlySet<string>,
): Promise<Set<string>> {
  if (!userId) return new Set()
  const candidates = importPendingCandidates(sets, subscribed)
  if (candidates.length === 0) return new Set()
  return resolveImportPending(candidates, (id) => probeSetImport(supabase, userId, id))
}
