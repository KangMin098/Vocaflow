// apps/web/src/lib/wordvault/study-queries.ts
//
// /wordvault/study 풀스크린 세션용 Server-only 쿼리.
// browse 와 달리 "복습이 급한 단어 먼저" — next_review_at 임박순(new/미복습 먼저) + 세션 cap.
// 어댑터(vocabRowToWord)·VocabRow 타입은 browse-queries 재사용 (단일 출처).

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'

import type { ModuleId } from '@/lib/srs/types'

import { pagedSelect } from '@/lib/supabase/paged-select'

import { vocabRowToWord, type BrowseWord, type VocabRow } from './browse-queries'
import type { LevelParam } from './list-params'
import { applyConditionsThenCap } from './source-study'
import { matchesStateFilter, type StateFilterKey } from './state-filter'

/** 한 학습 세션에서 제시할 단어 상한 (Cognitive Load — 한 세션 과부하 방지). */
export const STUDY_SESSION_CAP = 50

/** 한 hub 세션에 섞는 새 카드(next_review_at NULL) 상한 — due 복습이 새 카드에 밀리지 않게. */
export const HUB_NEW_CARD_CAP = 10

const HUB_COLUMNS =
  'id, word, meaning, example_sentence, pronunciation, pos, cefr_level, difficulty, stability, last_review_at, next_review_at, module_history, review_count, text_id, shared_set_id, created_at'

/**
 * hub 큐 조립 — ① due(next_review_at ≤ now, 임박순) → ② 새 카드(상한 newCap) →
 * ③ 둘 다 없을 때만 아직 때가 안 된 카드. 전체 상한 cap.
 * (예전에는 next_review_at NULLS FIRST 한 줄 정렬이라 새 카드가 50장을 다 차지해 due 복습이 영영 안 왔다.)
 */
export function composeHubQueue(
  due: readonly VocabRow[],
  fresh: readonly VocabRow[],
  notYetDue: readonly VocabRow[],
  cap: number = STUDY_SESSION_CAP,
  newCap: number = HUB_NEW_CARD_CAP,
): VocabRow[] {
  const head = due.slice(0, cap)
  const out = [...head, ...fresh.slice(0, Math.max(0, Math.min(newCap, cap - head.length)))]
  return out.length > 0 ? out : notYetDue.slice(0, cap)
}

/**
 * 범위 없는 학습 세션(Flashcard hub · /wordvault/study 기본) — composeHubQueue 순서.
 * fetchStudyVocabularies(NULLS FIRST 단일 정렬)는 상태·review·지도 계약 때문에 그대로 둔다.
 */
export async function fetchDueFirstVocabularies(
  client: SupabaseClient<Database>,
  userId: string,
  now: Date = new Date(),
): Promise<VocabRow[]> {
  const iso = now.toISOString()
  const base = () => client.from('vocabularies').select(HUB_COLUMNS).eq('user_id', userId)
  const [dueRes, newRes] = await Promise.all([
    base()
      .not('next_review_at', 'is', null)
      .lte('next_review_at', iso)
      .order('next_review_at', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(STUDY_SESSION_CAP),
    base().is('next_review_at', null).order('created_at', { ascending: true }).limit(HUB_NEW_CARD_CAP),
  ])
  if (dueRes.error) throw dueRes.error
  if (newRes.error) throw newRes.error
  const due = (dueRes.data ?? []) as unknown as VocabRow[]
  const fresh = (newRes.data ?? []) as unknown as VocabRow[]
  let later: VocabRow[] = []
  if (due.length === 0 && fresh.length === 0) {
    const laterRes = await base()
      .gt('next_review_at', iso)
      .order('next_review_at', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(STUDY_SESSION_CAP)
    if (laterRes.error) throw laterRes.error
    later = (laterRes.data ?? []) as unknown as VocabRow[]
  }
  return composeHubQueue(due, fresh, later)
}


// ⚠️ 여기 있던 `STATE_SCAN_LIMIT = 1500` 을 지웠다 — **그 창은 실제로 1,000이었다.**
//    상태는 R(t) 동적 계산이라 SQL 로 못 거르고(`memory_state` 컬럼은 금지) 넓게 떠서
//    메모리에서 걸러야 하는데, PostgREST 가 1,000행에서 끊으므로 "넓게" 가 성립하지 않았다.
//    지금은 `pagedSelect` 로 끝까지 받는다.

/**
 * 학습 세션 단어 — due 우선.
 * 정렬: next_review_at ASC (nullsFirst — 아직 복습 예정이 없는 new/미복습 단어를 먼저),
 *       그 다음 가장 오래 지난(=가장 급한) 단어. cap STUDY_SESSION_CAP.
 *
 * 기본값은 **`due` 로 필터하지 않는다** — "가장 급한 50개" 이지 "오늘 due 인 것" 이 아니다.
 * 그래서 세션 길이는 SRS 상태로 조절되지 않는다: `next_review_at` 을 미래로 밀어도
 * 그 단어는 뒤로 갈 뿐 세션에서 빠지지 않고, 총수가 cap 을 넘으면 언제나 50장이 온다.
 * (`05-learner-loop` 이 "3장만 due 로 만들면 3장 세션" 이라 가정했다가 두 번 죽었다 —
 *  실측 2026-08-17. 길이가 필요하면 라우트의 `?limit=N` 을 쓴다.)
 * 일반 review 만 dueOnly=true 로 신규(NULL) + next_review_at ≤ 주입 now 를 상한 전에 고른다.
 * 전체 study · 지도 review 는 기본값을 유지한다.
 */
export async function fetchStudyVocabularies(
  supabase: SupabaseClient<Database>,
  userId: string,
  stateKey: StateFilterKey | null = null,
  now: Date = new Date(),
  dueOnly = false,
): Promise<VocabRow[]> {
  const select = () => {
    const query = supabase
      .from('vocabularies')
      .select(
        'id, word, meaning, example_sentence, pronunciation, pos, cefr_level, difficulty, stability, last_review_at, next_review_at, module_history, review_count, text_id, shared_set_id, created_at',
      )
      .eq('user_id', userId)
      // 일반 review(dueOnly)는 복습 차례가 된 카드 먼저 — NULLS FIRST 면 새 카드가 50장 상한을 다 차지해 due 에 닿지 못했다(2026-11-13).
      .order('next_review_at', { ascending: true, nullsFirst: !dueOnly })
      .order('created_at', { ascending: true })
    return dueOnly ? query.or(`next_review_at.is.null,next_review_at.lte.${now.toISOString()}`) : query
  }

  // 상태 필터가 없으면 앞에서 cap 만큼만 있으면 된다 — 의도적으로 자른다.
  if (!stateKey) {
    const { data, error } = await select().limit(STUDY_SESSION_CAP)
    if (error) throw error
    return (data ?? []) as VocabRow[]
  }

  // ⚠️ 상태로 거를 때는 전량이 필요하다. `.limit(1500)` 은 **1,000행에서 잘렸다** —
  //    PostgREST 가 그 위를 안 준다(실측 2026-08-30). 잘리면 "새 단어 N개로 학습 시작" 이
  //    N 보다 적은 세션을 열고, 그 차이는 아무 데도 안 나타난다.
  const rows = await pagedSelect<VocabRow>(
    (from, to) => select().range(from, to),
    'wordvault study vocabularies',
  )
  return filterRowsByState(rows, stateKey, now).slice(0, STUDY_SESSION_CAP)
}

/**
 * 기억 상태로 거른다 — 정렬(due 우선)은 그대로 두고 걸러내기만 한다.
 *
 * ⚠️ `/wordvault/browse?filter=state:new` 에서 "이 단어로 학습 시작" 을 누른 학습자가
 *    **목록에 없던 단어를 만나면** 그건 다른 화면이다. 목록과 세션이 같은 판정을 쓰도록
 *    `state-filter.matchesStateFilter` 하나만 거친다(browse 클라이언트와 동일 함수).
 */
export function filterRowsByState(
  rows: readonly VocabRow[],
  stateKey: StateFilterKey,
  now: Date = new Date(),
): VocabRow[] {
  return rows.filter((r) =>
    matchesStateFilter(
      {
        id: r.id,
        difficulty: r.difficulty ?? 6.0,
        stability: r.stability ?? 0,
        lastReviewAt: r.last_review_at ? new Date(r.last_review_at) : null,
        nextReviewAt: r.next_review_at ? new Date(r.next_review_at) : null,
        moduleHistory: (r.module_history ?? []) as ModuleId[],
        reviewCount: r.review_count ?? 0,
      },
      stateKey,
      now,
    ),
  )
}

/**
 * 출처(text:/set:) 세션용 — 본인 단어 **전량**을 학습 세션과 같은 순서(due 우선)로 받는다.
 * 범위 · 검색 · 난이도 · 상한은 호출부가 `source-study.scopeSourceStudyWords` 로 건다(범위를 고른 **뒤** 상한).
 * 앞 50개만 받으면 다른 출처의 단어가 그 자리를 채워 이 출처의 단어가 빠진다.
 */
export async function fetchAllStudyVocabulariesOrdered(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<VocabRow[]> {
  return pagedSelect<VocabRow>(
    (from, to) =>
      supabase
        .from('vocabularies')
        .select(
          'id, word, meaning, example_sentence, pronunciation, pos, cefr_level, difficulty, stability, last_review_at, next_review_at, module_history, review_count, text_id, shared_set_id, created_at',
        )
        .eq('user_id', userId)
        .order('next_review_at', { ascending: true, nullsFirst: true })
        .order('created_at', { ascending: true })
        .range(from, to),
    'wordvault source study vocabularies',
  )
}

/**
 * 기억 상태 목록 + 검색 · 난이도 세션 — 상태(한 시각 `now`) → 검색 → 난이도 → 상한 순. 정렬(due 우선)은 그대로.
 * 상태 앞 50개를 자른 뒤 검색하면 뒤의 적격 단어가 빠진다 — 상한은 맨 마지막.
 */
export function scopeStateStudyRows(
  rows: readonly VocabRow[],
  stateKey: StateFilterKey,
  scope: { query: string; level: LevelParam | null },
  cap: number,
  now: Date,
): { words: BrowseWord[]; total: number } {
  const words = filterRowsByState(rows, stateKey, now).map((r, i) => vocabRowToWord(r, i))
  return applyConditionsThenCap(words, scope, cap)
}
