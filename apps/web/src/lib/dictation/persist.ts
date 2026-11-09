// apps/web/src/lib/dictation/persist.ts
//
// 받아쓰기 영속화 — 세션/시도를 DB 에 남기고, 단어는 FSRS 로 보낸다.
//
// 왜 localStorage 를 걷어냈나:
//   scores 0행 · learning_records 0행이 그 결과였다. 완주해도 홈·대시보드·주간리포트에
//   아무것도 안 뜨고, 기기를 바꾸면 기록이 통째로 사라졌다. "내가 성장하고 있다"를
//   보여줄 원본 데이터 자체가 없었다는 뜻이다.
//
// 적재 시점 3개:
//   ① 시작   — dictation_sessions INSERT (uuid 가 곧 세션 URL)
//   ② 문항마다 — dictation_attempts INSERT (중도 이탈해도 푼 만큼 남는다)
//   ③ 완주   — 세션 통계 UPDATE + scores INSERT + 타깃 단어 FSRS flush
//
// ②를 완주 시점에 몰아 넣지 않는 이유: 받아쓰기는 한 문항이 길어 중도 이탈이 잦다.
// 몰아 넣으면 이탈 = 전량 소실이고, 그러면 "어제 5문장 하다 말았다"가 기록에 안 남는다.
//
// 실패는 학습 흐름을 막지 않는다(fire-and-forget). 단, 세션 INSERT 실패만은 호출부에
// 알린다 — 세션 id 가 없으면 이후 적재가 전부 무의미해지므로.

'use client'

import type { SupabaseClient } from '@supabase/supabase-js'

import { contentRefFromBook, type ContentRef } from '@/lib/content/content-ref'
import { recordGameScore } from '@/lib/scores/record-score'
import { flushPendingSrsResults } from '@/lib/srs/flush-actions'
import type { FlushItem } from '@/lib/srs/flush-types'

import { projectRestoredAttempts, RESTORED_ATTEMPT_COLUMNS, type RestoredAttempt } from './restored-attempts'
import type { DictationSource } from './source'
import type { RecentSessionRow } from './reads'
import type { DictationConfig, DictationItem, WordResult } from './types'

// ── 읽기 4종은 `./reads` 로 이사했다 ────────────────────────────────
//
// 이 파일은 완주 시 `recordGameScore`(`'use client'`)를 부르므로 파일 전체가
// `'use client'` 다. 서버 컴포넌트가 여기서 함수를 꺼내면 **함수가 아니라 클라이언트
// 참조**가 오고, 부르는 순간 `TypeError` 로 화면이 통째로 죽는다
// (2026-09-06 `/dictate` 허브가 그렇게 죽었다).
//
// 호출부를 흩지 않으려고 여기서 다시 내보낸다. **서버에서 쓸 때는 `./reads` 를 직접
// import 할 것** — 이 줄을 통해 가져가면 같은 자리에서 다시 죽는다.
export {
  fetchResumableSessionId,
  fetchDictationOverview,
  fetchDictationWeakness,
  fetchRecentDictationSessions,
} from './reads'
export type { DictationOverview, WeaknessRow, RecentSessionRow } from './reads'

// ── ① 세션 시작 ───────────────────────────────────────────────────

export interface StartedSession {
  id: string
  persisted: boolean
  /** 시작 때 확인된 사용자(로그인 없음 = null) */
  owner?: string | null
  /** 자료를 읽은 사람과 시작 시점 사용자가 달라 시작하지 않았다 */
  identityChanged?: boolean
}

/**
 * 세션 행 생성. 비로그인이면 로컬 전용 id 로 degrade —
 * 로그인 벽으로 학습을 막지 않는다(프로젝트 공통 정책).
 */
export async function startDictationSession(
  client: SupabaseClient,
  source: DictationSource,
  config: DictationConfig,
  totalItems: number,
  /**
   * 조립된 문항 목록. **이것을 남겨야 다른 기기에서 세션을 이어받을 수 있다** —
   * 없으면 진행 상태가 시작한 기기의 localStorage 에만 산다(사용자 신고 2026-08-15).
   */
  items?: DictationItem[],
  /**
   * 자료를 읽은 사람(설정 · 허브가 자료를 불러올 때의 사용자 · 로그인 없음 = null). 주면 시작 시점의 사용자와 다를 때
   * 시작하지 않는다 — A 가 불러온 자료로 B 의 세션을 만들지 않는다(다른 탭 로그인).
   */
  expectedOwner?: string | null,
): Promise<StartedSession> {
  const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  let current: string | null
  try {
    current = (await client.auth.getUser()).data.user?.id ?? null
  } catch {
    current = null
  }
  if (expectedOwner !== undefined && current !== expectedOwner) return { id: localId, persisted: false, owner: current, identityChanged: true }
  try {
    const user = current ? { id: current } : null
    if (!user) return { id: localId, persisted: false, owner: null }

    const { data, error } = await client
      .from('dictation_sessions')
      .insert({
        user_id: user.id,
        source_kind: source.kind,
        text_id: source.textId ?? null,
        library_book_id: source.libraryBookId ?? null,
        chapter_idx: source.chapterIdx ?? null,
        shared_set_id: source.sharedSetId ?? null,
        title: source.title,
        config: config as unknown as Record<string, unknown>,
        total_items: totalItems,
        items: (items ?? null) as unknown as Record<string, unknown> | null,
      })
      .select('id')
      .single()

    if (error || !data) return { id: localId, persisted: false, owner: user.id }
    return { id: (data as { id: string }).id, persisted: true, owner: user.id }
  } catch {
    return { id: localId, persisted: false, owner: current }
  }
}

/**
 * 진행 중 세션을 **DB 에서** 복원한다 — 이 기기 캐시에 없을 때의 정본 경로.
 *
 * 어디까지 풀었는지는 `dictation_attempts` 가 말한다(검증된 저장 시도 수 — 빈칸 없이 0 번부터).
 * 캐시가 아니라 실제 적재를 기준으로 삼으므로, 기기를 바꿔도 **푼 문항을 다시 풀지 않는다**.
 *
 * `items` 가 NULL 이면 이 컬럼(20260815060000) 이전에 만들어진 세션이다 — 복원할 수 없고,
 * 화면이 그 사실을 그대로 말해야 한다(없는 것을 있는 척 지어내지 않는다).
 *
 * `unavailable` = **읽지 못했다**(세션 · 시도 조회 오류, 예외, 시도 결과 불량). 확정된 부재(not-found)와
 * 다르다 — 오류를 「없음」으로, null 을 「시도 0개」로 바꾸면 이미 푼 문항을 처음부터 다시 풀게 된다(T-0373).
 * 이 경우 세션을 만들지 않는다 — 같은 세션을 다시 읽어 보는 것만 안전하다.
 */
export type RestoreReason = 'ok' | 'not-found' | 'no-items' | 'done' | 'unavailable'

export async function restoreDictationSession(
  client: SupabaseClient,
  sessionId: string,
): Promise<{ session: RestoredSession | null; reason: RestoreReason }> {
  try {
    const { data, error } = await client
      .from('dictation_sessions')
      .select(
        'id, user_id, title, source_kind, text_id, library_book_id, chapter_idx, shared_set_id, config, items, started_at, completed_at, total_hints',
      )
      .eq('id', sessionId)
      .maybeSingle()
    if (error) return { session: null, reason: 'unavailable' }
    if (!data) return { session: null, reason: 'not-found' }

    const row = data as Record<string, unknown>
    if (row.completed_at) return { session: null, reason: 'done' }

    const items = Array.isArray(row.items) ? (row.items as DictationItem[]) : null
    if (!items || items.length === 0) return { session: null, reason: 'no-items' }

    // 세션 주인 = 실제로 읽힌 행의 user_id. 주인 없는 행에서는 「본인 시도」를 가릴 수 없다
    const owner = typeof row.user_id === 'string' ? row.user_id : null
    if (!owner) return { session: null, reason: 'unavailable' }

    // 저장된 시도 **전부**(T-0429) — 마지막 번호만 읽으면 완주 집계가 이 기기에서 푼 문항만 센다(0+100 → 1/100).
    //   본인 · 이 세션으로 명시해 거른다(RLS 와 별개). 문항 수보다 한 행 더 읽어, 넘치는 행(범위 밖 · 중복)도 드러나게 한다.
    const { data: aData, error: aErr } = await client
      .from('dictation_attempts')
      .select(RESTORED_ATTEMPT_COLUMNS)
      .eq('session_id', sessionId)
      .eq('user_id', owner)
      .order('item_idx', { ascending: true })
      .limit(items.length + 1)
    // 시도 결과는 오류 없는 **배열**이어야 한다 — 오류 · null 을 빈 배열로 읽으면 진행이 0 으로 둔갑한다
    if (aErr || !Array.isArray(aData)) return { session: null, reason: 'unavailable' }
    // 한 행이라도 못 믿으면(형태 · 범위 · 중복 · 자료 불일치 · 앞 문항 빈칸) 이어 풀지 않는다 — 빼거나 0 으로 세지 않는다
    const projection = projectRestoredAttempts(aData as unknown[], items, String(row.id), owner)
    if (!projection.ok) return { session: null, reason: 'unavailable' }
    const restored = projection.attempts
    // 다음 문항 = 저장된 시도 수(앞에서부터 빈칸 없이 이어진다). 전부 저장됐으면 마지막 문항 자리에서 「저장된 결과로 마치기」만 연다
    const allAttempted = restored.length >= items.length
    const currentIndex = Math.min(restored.length, items.length - 1)

    return {
      session: {
        id: String(row.id),
        config: row.config as unknown as DictationConfig,
        resourceTitle: String(row.title ?? ''),
        sourceKind: String(row.source_kind ?? 'custom'),
        textId: (row.text_id as string | null) ?? null,
        libraryBookId: (row.library_book_id as string | null) ?? null,
        chapterIdx: (row.chapter_idx as number | null) ?? null,
        sharedSetId: (row.shared_set_id as string | null) ?? null,
        items,
        currentIndex,
        startedAt: row.started_at ? new Date(String(row.started_at)).getTime() : Date.now(),
        totalHintsUsed: Number(row.total_hints ?? 0),
        // 세션 주인 = 실제로 읽힌 행의 user_id — 응답이 온 뒤 따로 조회한 신원(그 사이 바뀌었을 수 있다)을 붙이지 않는다
        owner,
        restored,
        allAttempted,
      },
      reason: 'ok',
    }
  } catch {
    return { session: null, reason: 'unavailable' }
  }
}

export interface RestoredSession {
  id: string
  /** 읽힌 행의 user_id(RLS 본인 행) — 세션 주인 */
  owner: string | null
  config: DictationConfig
  resourceTitle: string
  sourceKind: string
  textId: string | null
  libraryBookId: string | null
  chapterIdx: number | null
  sharedSetId: string | null
  items: DictationItem[]
  currentIndex: number
  startedAt: number
  totalHintsUsed: number
  /** 이미 저장된 시도(검증됨 · 문항 번호순) — 완주 집계에 함께 들어간다 */
  restored: RestoredAttempt[]
  /** 모든 문항이 저장됐지만 완주 기록이 없다 — 마지막 문항을 다시 제출하지 않고 저장된 결과로 마친다 */
  allAttempted: boolean
}

// ── ② 문항 적재 ───────────────────────────────────────────────────

export interface AttemptInput {
  /** 세션 주인 — 주면 지금 사용자와 다를 때 적재하지 않는다 */
  expectedOwner?: string | null
  sessionId: string
  itemIdx: number
  expected: string
  userInput: string
  accuracy: number
  hintsUsed: number
  replayCount: number
  durationMs: number
  skipped: boolean
  wordResults: WordResult[]
  errorTags: string[]
  targetWords: string[]
  targetHits: string[]
}

/**
 * 적재 결과 — 완주는 이것을 기다린다(마지막 문항 적재보다 완주가 먼저 끝나 결과 화면에서 그 문항이 빠지지 않게).
 * saved = 적재(또는 같은 문항 행이 이미 있음) · local = 이 기기 전용 세션 · identity = 로그인 없음/주인과 다른 사용자 · failed = 오류.
 */
export type AttemptSaveResult = 'saved' | 'local' | 'identity' | 'failed'

export async function saveDictationAttempt(
  client: SupabaseClient,
  input: AttemptInput,
): Promise<AttemptSaveResult> {
  if (input.sessionId.startsWith('local-')) return 'local'
  try {
    const {
      data: { user },
    } = await client.auth.getUser()
    if (!user) return 'identity'
    // 세션 주인과 지금 사용자가 다르면 남기지 않는다(옛 화면의 늦은 제출이 다른 계정으로 적재되지 않게)
    if (input.expectedOwner !== undefined && input.expectedOwner !== user.id) return 'identity'
    // upsert + ignoreDuplicates — `uniq_dictation_attempt_item`(session_id, item_idx) 에
    // 걸리면 **조용히 넘긴다**. 그게 옳은 동작이다: 같은 문항의 두 번째 적재는 데이터
    // 오염이지 학습자의 새 시도가 아니다(두 탭에서 같은 세션을 열었을 때 생긴다).
    // insert 로 두면 여기서 오류가 나고, 그 오류를 삼키면 "왜 안 남았는지" 를 영영 모른다.
    const { error } = await client.from('dictation_attempts').upsert(
      {
        session_id: input.sessionId,
        user_id: user.id,
        item_idx: input.itemIdx,
        expected: input.expected,
        user_input: input.userInput,
        accuracy: Math.round(input.accuracy * 100) / 100,
        hints_used: input.hintsUsed,
        replay_count: input.replayCount,
        duration_ms: input.durationMs,
        skipped: input.skipped,
        word_results: input.wordResults as unknown as Record<string, unknown>[],
        error_tags: input.errorTags,
        target_words: input.targetWords,
        target_hits: input.targetHits,
      },
      { onConflict: 'session_id,item_idx', ignoreDuplicates: true },
    )
    // ⚠️ 이 upsert 는 `uniq_dictation_attempt_item` 에 **의존한다**. 그 인덱스가 없으면
    //    PostgREST 가 onConflict 를 해석하지 못해 **한 행도 안 남는다**(중복보다 나쁘다).
    //    실측 2026-08-16: 인덱스를 내리고 두 탭 시나리오를 돌리니 적재가 0행이었다.
    //    그래서 오류를 통째로 삼키지 않고 흔적을 남긴다 — 학습은 계속하되 진단은 가능하게.
    if (error) {
      console.error('[dictation] attempt 적재 실패:', error.message)
      return 'failed'
    }
    return 'saved'
  } catch (e) {
    // 학습 흐름은 막지 않는다. 다만 "왜 안 남았는지" 를 영영 모르게 두지도 않는다.
    console.error('[dictation] attempt 적재 예외:', e instanceof Error ? e.message : e)
    return 'failed'
  }
}

/**
 * 받아쓰기 자료 → 콘텐츠 참조.
 *   book  → 도서(챕터 포함) · text → 스크립트 · set → 단어장
 *   daily → 여러 자료를 가로지르는 처방이라 특정 자료로 귀속시키지 않는다(`mine`)
 *   custom→ 저장하지 않는 글이라 가리킬 자료가 없다(`mine`)
 */
function contentRefFromDictationSource(source: DictationSource): ContentRef {
  if (source.kind === 'book' && source.libraryBookId) {
    return contentRefFromBook(source.libraryBookId, source.chapterIdx ?? null)
  }
  if (source.kind === 'text' && source.textId) return { type: 'text', id: source.textId }
  if (source.kind === 'set' && source.sharedSetId) return { type: 'set', id: source.sharedSetId }
  return { type: 'mine' }
}

// ── ③ 완주 ────────────────────────────────────────────────────────

export interface CompleteInput {
  /** 세션 주인 — 주면 완주 시점 사용자와 다를 때 세션 통계 · 점수 · FSRS 를 그 사용자로 남기지 않는다 */
  expectedOwner?: string | null
  sessionId: string
  source: DictationSource
  completedItems: number
  totalItems: number
  avgAccuracy: number
  totalHints: number
  durationMs: number
  /** 힌트 없이 100% 로 받아쓴 최장 문장의 단어 수 */
  longestPerfectWords: number
  /** 단어 → FSRS 등급 */
  targetRatings: Map<string, 1 | 2 | 3 | 4>
}

export interface CompleteResult {
  /**
   * 세션 완주가 DB 에 확정됐다(이 기기 전용 세션은 true). false 면 점수 · FSRS 도 남기지 않았다 —
   * 호출부는 완료로 넘어가지 말고 다시 시도하게 한다(재시도해도 점수가 두 번 쌓이지 않는다).
   */
  sessionSaved: boolean
  /** FSRS 에 실제 반영된 단어 수 (내 vocabularies 에 있는 것만) */
  wordsPersisted: number
  wordsSkipped: number
}

/**
 * 세션 마감. 세 곳에 적는다:
 *   dictation_sessions(통계) · scores(홈/대시보드 최근 활동) · vocabularies+learning_records(FSRS)
 * learning_records INSERT 트리거가 daily_activity 를 갱신하므로 streak 은 자동으로 따라온다.
 */
export async function completeDictationSession(
  client: SupabaseClient,
  input: CompleteInput,
): Promise<CompleteResult> {
  const result: CompleteResult = { sessionSaved: false, wordsPersisted: 0, wordsSkipped: 0 }

  // 완주 시점의 사용자 — 세션 주인과 다르면(다른 탭 로그인 뒤 옛 화면의 완주) 아무것도 남기지 않는다
  let current: string | null = null
  try {
    current = (await client.auth.getUser()).data.user?.id ?? null
  } catch {
    current = null
  }
  if (input.expectedOwner !== undefined && input.expectedOwner !== current) return result

  // 세션 통계 — 갱신된 행이 실제로 돌아와야 확정이다(오류 · RLS 로 0행이면 미확정 → 점수 · FSRS 도 보류)
  if (!input.sessionId.startsWith('local-')) {
    if (!current) return result
    try {
      const { data, error } = await client
        .from('dictation_sessions')
        .update({
          completed_items: input.completedItems,
          avg_accuracy: Math.round(input.avgAccuracy * 100) / 100,
          total_hints: input.totalHints,
          duration_ms: input.durationMs,
          longest_perfect_words: input.longestPerfectWords,
          completed_at: new Date().toISOString(),
        })
        .eq('id', input.sessionId)
        .eq('user_id', current)
        .select('id')
      if (error || !Array.isArray(data) || data.length === 0) return result
    } catch {
      return result
    }
  }
  result.sessionSaved = true

  // 홈/대시보드 최근 활동 (scores INSERT 트리거 → daily_activity)
  await recordGameScore({
    ...(input.expectedOwner !== undefined ? { expectedUserId: input.expectedOwner } : {}),
    module: 'dictation',
    score: Math.round(input.avgAccuracy),
    totalQuestions: input.totalItems,
    correctCount: input.completedItems,
    accuracy: Math.round(input.avgAccuracy * 10) / 10,
    durationSeconds: Math.round(input.durationMs / 1000),
    textId: input.source.textId,
    content: contentRefFromDictationSource(input.source),
    metadata: {
      source_kind: input.source.kind,
      title: input.source.title,
      shared_set_id: input.source.sharedSetId ?? null,
      library_book_id: input.source.libraryBookId ?? null,
      chapter_idx: input.source.chapterIdx ?? null,
      longest_perfect_words: input.longestPerfectWords,
      dictation_session_id: input.sessionId,
    },
  })

  // 타깃 단어 → FSRS
  // 평가의 주인 = 완주 순간 검증된 로그인 계정(auth.getUser — 서버 확인). SRS 서버 액션은 주인이 로그인 계정과 같은 평가만
  // 적용한다(T-0172 공용 기기) — 주인 없이 보내면 전부 걸러진다. 로그인이 없으면 보내지 않는다(서버도 거절한다).
  // 주인 = 완주 시점 사용자(위에서 확인 · 세션 주인을 주면 그와 같음이 보장된다)
  const owner: string | null = current
  const items: FlushItem[] = owner
    ? [...input.targetRatings.entries()].map(([word, rating]) => ({
        word,
        rating,
        reviewedAt: new Date().toISOString(),
        module: 'dictation',
        owner,
      }))
    : []
  if (items.length > 0) {
    try {
      const res = await flushPendingSrsResults(items)
      if (res.ok) {
        result.wordsPersisted = res.persisted
        result.wordsSkipped = res.skipped
      }
    } catch {
      /* FSRS 반영 실패 — 세션 기록 자체는 남는다 */
    }
  }

  return result
}

export interface SessionDetail {
  session: RecentSessionRow & {
    totalHints: number
    durationMs: number | null
    longestPerfectWords: number | null
    /** 출처 좌표 — "한 번 더" 가 같은 자료로 되돌아가려면 필요하다 */
    textId: string | null
    sharedSetId: string | null
    chapterIdx: number | null
    /** 읽힌 세션 행의 user_id — 결과 복습(다시 듣기 · 당시 피드백)의 주인 결속 */
    userId: string | null
  }
  attempts: Array<{
    itemIdx: number
    expected: string
    userInput: string
    accuracy: number
    hintsUsed: number
    replayCount: number
    skipped: boolean
    wordResults: WordResult[]
    errorTags: string[]
    targetWords: string[]
    targetHits: string[]
  }>
}

/**
 * 결과 조회의 판정(T-0254) — 확인된 부재와 조회 실패를 가른다.
 * absent = 세션 조회가 오류 없이 행 0(없는 세션 · 다른 계정 · RLS 로 안 보임) ·
 * failed = 세션 조회 오류(session) · 문항 조회 오류(attempts) · 예외(exception) — 문항이 빠진 불완전 결과는 ok 로 만들지 않는다.
 */
export type SessionDetailRead =
  | { status: 'ok'; detail: SessionDetail }
  | { status: 'absent' }
  | { status: 'failed'; reason: 'session' | 'attempts' | 'exception' }

/** 결과 화면 — DB 에서 읽는다(다른 기기·나중에 다시 열어도 보인다). 실패는 부재와 구분한다. */
export async function readDictationSessionDetail(client: SupabaseClient, sessionId: string): Promise<SessionDetailRead> {
  try {
    const { data: sData, error: sErr } = await client
      .from('dictation_sessions')
      .select(
        'id, user_id, title, source_kind, avg_accuracy, completed_items, total_items, completed_at, started_at, total_hints, duration_ms, longest_perfect_words, text_id, shared_set_id, chapter_idx',
      )
      .eq('id', sessionId)
      .maybeSingle()
    if (sErr) return { status: 'failed', reason: 'session' }
    if (!sData) return { status: 'absent' }
    const s = sData as Record<string, unknown>

    const { data: aData, error: aErr } = await client
      .from('dictation_attempts')
      .select(
        'item_idx, expected, user_input, accuracy, hints_used, replay_count, skipped, word_results, error_tags, target_words, target_hits',
      )
      .eq('session_id', sessionId)
      .order('item_idx', { ascending: true })
    if (aErr) return { status: 'failed', reason: 'attempts' }

    const detail: SessionDetail = {
      session: {
        id: String(s.id),
        title: String(s.title ?? ''),
        sourceKind: String(s.source_kind ?? 'custom'),
        avgAccuracy: s.avg_accuracy == null ? null : Number(s.avg_accuracy),
        completedItems: Number(s.completed_items ?? 0),
        totalItems: Number(s.total_items ?? 0),
        completedAt: (s.completed_at as string | null) ?? null,
        startedAt: String(s.started_at),
        totalHints: Number(s.total_hints ?? 0),
        durationMs: s.duration_ms == null ? null : Number(s.duration_ms),
        longestPerfectWords:
          s.longest_perfect_words == null ? null : Number(s.longest_perfect_words),
        textId: (s.text_id as string | null) ?? null,
        sharedSetId: (s.shared_set_id as string | null) ?? null,
        chapterIdx: s.chapter_idx == null ? null : Number(s.chapter_idx),
        userId: (s.user_id as string | null) ?? null,
      },
      attempts: ((aData ?? []) as Array<Record<string, unknown>>).map((r) => ({
        itemIdx: Number(r.item_idx ?? 0),
        expected: String(r.expected ?? ''),
        userInput: String(r.user_input ?? ''),
        accuracy: Number(r.accuracy ?? 0),
        hintsUsed: Number(r.hints_used ?? 0),
        replayCount: Number(r.replay_count ?? 0),
        skipped: Boolean(r.skipped),
        wordResults: (r.word_results as WordResult[]) ?? [],
        errorTags: (r.error_tags as string[]) ?? [],
        targetWords: (r.target_words as string[]) ?? [],
        targetHits: (r.target_hits as string[]) ?? [],
      })),
    }
    return { status: 'ok', detail }
  } catch {
    return { status: 'failed', reason: 'exception' }
  }
}

/** 기존 호출 호환 — 완전한 결과만, 그 밖(부재 · 실패)은 null. */
export async function fetchDictationSessionDetail(client: SupabaseClient, sessionId: string): Promise<SessionDetail | null> {
  const read = await readDictationSessionDetail(client, sessionId)
  return read.status === 'ok' ? read.detail : null
}
