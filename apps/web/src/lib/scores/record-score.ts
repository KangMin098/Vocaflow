// apps/web/src/lib/scores/record-score.ts
//
// 게임 세션 완료 시 scores 테이블 적재 공용 헬퍼.
// 메인 Hub "최근 활동"(useHubData 가 scores 읽음) + 모듈별 stats 의 source.
// learning_records(FSRS 단어별)와 별개 — scores 는 게임 세션 결과(점수/정확도/시간).
//
// fire-and-forget: 적재 실패는 학습 흐름을 막지 않는다(try/catch).
// 결과가 필요한 화면(ScriptQuiz)은 recordGameScoreWithStatus 로 같은 1회 적재의 닫힌 결과를 받는다 — 다시 읽기 · 재시도 없음.
// useRecordGameScore: 완료 컴포넌트 마운트 시 1회만(re-render/StrictMode 중복 INSERT 방지).

'use client'

import { useEffect, useRef } from 'react'

import { awardArcadeXp } from '@/lib/game/arcade-meta'
import { toScoreColumns, type ContentRef } from '@/lib/content/content-ref'
import { createClient } from '@/lib/supabase/client'

export type ScoreModule =
  | 'flashcard'
  | 'spellforge'
  | 'wordblitz'
  | 'pairflip'
  | 'scriptquiz'
  | 'dictation'
  // 신규 아케이드 게임 6종 (v07.3) — DB module_id enum 확장 후 활성
  | 'cascade'
  | 'connections'
  | 'word-economy'
  | 'daily-blitz'
  | 'letter-forge'
  | 'ghost-race'
  | 'glyph-tongue'
  | 'word-customs'
  | 'lexicon-hands'
  | 'lexicon-detective'
  | 'morpheme-rules'
  | 'silent-rule'
  | 'lexicon-estate'
  | 'word-orrery'
  | 'wordsmith-vigil'
  | 'morphmerge'
  | 'wordfall-cadence'
  | 'pirate-quest'

export interface GameScoreInput {
  module: ScoreModule
  /** 대표 점수(모듈별 의미 상이 — 정답수/정확도/누적점수 등) */
  score: number
  totalQuestions?: number
  correctCount?: number
  /** 0~100 */
  accuracy?: number
  durationSeconds?: number
  /**
   * 스크립트 스코프 게임이면 texts.id.
   * @deprecated `content` 를 쓴다 — `text_id` 는 texts FK 라 큐레이션 도서·단어장·짧은 글을
   * 가리킬 수 없었고, 그래서 49행 전부 NULL 이었다. 기존 쿼리 호환으로만 유지한다.
   */
  textId?: string
  /**
   * 무엇으로 학습했나 — 콘텐츠 단위 진행률·리포트·i+1 승급의 유일한 근거.
   * 없으면 그 세션은 "어떤 자료였는지 모르는 기록" 이 된다(적재는 되지만 집계에서 빠진다).
   */
  content?: ContentRef
  metadata?: Record<string, unknown>
  /**
   * 이 판을 시작한 사람(uid · 시작 때 로그인 없음이면 null). 주면 저장 시점의 사용자와 다를 때 적재하지 않는다 —
   * 언마운트 flush 가 옛 판(A)의 누적을 그 사이 바뀐 계정(B)으로 적재하던 경로를 막는다. 권한 증명이 아니다(쓰는 주인은 getUser · RLS).
   */
  expectedUserId?: string | null
}

/**
 * 1회 적재의 닫힌 결과 — 백엔드 원문은 싣지 않는다.
 * - accepted: INSERT 응답이 오류 없이 왔다(서버가 받았다는 응답일 뿐, 다시 읽어 확인한 것은 아니다)
 * - unconfirmed: 인증 확인 오류 · 전송 예외 · INSERT 오류 — 저장됐는지 모른다
 * - signed_out: 로그인이 없어 적재하지 않았다
 * - owner_changed: 판 시작자와 지금 계정이 달라 적재하지 않았다
 */
export type ScoreWriteStatus = 'accepted' | 'unconfirmed' | 'signed_out' | 'owner_changed'

/** scores 1행 INSERT(최대 1회) — 결과를 돌려준다. 던지지 않는다. */
export async function recordGameScoreWithStatus(input: GameScoreInput): Promise<ScoreWriteStatus> {
  try {
    const client = createClient()
    const {
      data: { user },
      error: authError,
    } = await client.auth.getUser()
    // 세션이 없을 뿐(AuthSessionMissingError)이면 비로그인. 그 밖의 인증 오류는 누구인지 모르는 것이다.
    if (!user) return authError && (authError as { name?: unknown }).name !== 'AuthSessionMissingError' ? 'unconfirmed' : 'signed_out'
    if (input.expectedUserId !== undefined && input.expectedUserId !== user.id) return 'owner_changed'

    const row = {
      user_id: user.id,
      module: input.module,
      score: Math.round(input.score),
      total_questions: input.totalQuestions ?? null,
      correct_count: input.correctCount ?? null,
      accuracy: input.accuracy ?? null,
      duration_seconds: input.durationSeconds ?? null,
      text_id: input.textId ?? null,
      // content_ref 3컬럼 — 형태가 어긋나면 null 로 떨어뜨린다(CHECK 위반으로 세션 기록을
      // 통째로 잃는 것보다, 자료 미상으로 남기는 편이 낫다).
      ...toScoreColumns(input.content ?? (input.textId ? { type: 'text', id: input.textId } : null)),
      metadata: input.metadata ?? {},
    }
    // module enum 은 DB module_id 와 정합(생성 타입 stale 가능성 대비 unknown 경유).
    // ⚠️ supabase-js 는 INSERT 실패를 던지지 않고 { error } 로 돌려준다 — 오류가 있으면 받았다고 말하지 않는다.
    const { error } = await client.from('scores').insert(row as never)
    return error ? 'unconfirmed' : 'accepted'
  } catch {
    return 'unconfirmed'
  }
}

/** scores 1행 INSERT. 미로그인/실패/판 시작자와 다른 계정은 조용히 무시(게임 흐름 비차단). 결과가 필요하면 recordGameScoreWithStatus. */
export async function recordGameScore(input: GameScoreInput): Promise<void> {
  await recordGameScoreWithStatus(input)
}

/**
 * 완료 컴포넌트에서 1회만 scores 적재.
 * @param input null 이면 아직 준비 안 됨(데이터 미로드) — 준비되면 1회 실행.
 */
export function useRecordGameScore(input: GameScoreInput | null): void {
  const done = useRef(false)
  useEffect(() => {
    if (done.current || !input) return
    done.current = true
    void recordGameScore(input)
    // 리텐션 메타: 데일리 플레이 스트릭 + XP (localStorage, 미로그인도 동작).
    awardArcadeXp(input.accuracy ?? 0)
    // 완료 시점 1회만 — input 갱신에 재실행하지 않음(의도)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input !== null])
}
