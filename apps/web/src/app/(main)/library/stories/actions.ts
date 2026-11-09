// apps/web/src/app/(main)/library/stories/actions.ts
//
// LCP Story S5 — 학습자 독서 서버 액션(얇은 배선). 판정 · RPC · 응답 검사는 lib/library/story/learner.ts.
// - 쿠키 세션 클라이언트(createClient)만 쓴다 — 서비스 주체 클라이언트 · DEV_ADMIN_BYPASS 없음. 매 호출 학습자 판정을 다시 한다.
// - 입력은 unknown 으로 받아 learner.ts 가 런타임으로 검사한다. expectedViewerId 는 쿠키 세션 uid 와 비교하는 전제일 뿐 —
//   RPC 인자 · 권한 근거로 쓰지 않는다(다르면 viewer_changed · 저장 없음).
// - 실패는 throw 하지 않고 StoryLearnerFailure 로 돌려준다. 로그 · 텔레메트리를 남기지 않는다.

'use server'

import { loadStoryActivity, submitStoryActivity } from '@/lib/library/story/activity'
import {
  completeStoryUnit,
  recordStoryPosition,
  storyLearnerFailure,
  type StoryLearnerClient,
} from '@/lib/library/story/learner'
import type { StoryActivity, StoryActivityFeedback, StoryLearnerResult, StoryPositionResult, StoryUnitCompletionResult, StoryWordSaveOutcome } from '@/lib/library/story/learner-types'
import { saveStoryWord, storyWordSaveFailure, type StoryWordSaveClient } from '@/lib/library/story/save-word'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

/**
 * 단위 완료가 실제로 저장됐을 때만 서가 · 독서 화면의 RSC 페이로드를 새로 읽게 한다 — Next 14.2 라우터 캐시는 동적 페이로드도 30초
 * 재사용하므로 읽음 표시 뒤 「← Stories」 복귀가 저장 전 진도선을 보여 줬다. 완료는 드물고 서가 진도선이 바뀌는 바로 그 사건이다.
 * 위치 기록(모든 단위 이동)에는 부르지 않는다 — 이동마다 하위 RSC 재렌더를 액션 응답에 싣게 된다. 입구의 「마지막으로 연 단위」는
 * 클라이언트 세션이 위치 결과(lastUnitIndex)를 서버 진도와 합쳐 그린다(story-reader-session · StoryReader deriveView).
 * 실패 · 거부에는 부르지 않는다(바뀐 것이 없다). 재검증 자체가 실패해도 저장 결과를 실패로 바꾸지 않는다.
 */
function revalidateStoryViews(): void {
  try {
    revalidatePath('/library/stories', 'layout')
  } catch {
    // 요청 범위 밖(테스트 · 비요청 호출) — 저장 결과에는 영향 없음
  }
}

/** 위치 기록(이동만 · 완료 아님). 입력 StoryPositionInput { releaseKey, unitIndex, reason, expectedViewerId(전제일 뿐 권한 아님) }. */
export async function recordStoryPositionAction(input: unknown): Promise<StoryLearnerResult<StoryPositionResult>> {
  try {
    const client = (await createClient()) as unknown as StoryLearnerClient
    return await recordStoryPosition({ client }, input)
  } catch {
    return storyLearnerFailure('temporary')
  }
}

/** 단위 하나 완료(명시적 표시 · 재호출 안전). 입력 StoryCompleteInput { releaseKey, unitIndex, expectedViewerId }. */
export async function completeStoryUnitAction(input: unknown): Promise<StoryLearnerResult<StoryUnitCompletionResult>> {
  try {
    const client = (await createClient()) as unknown as StoryLearnerClient
    const result = await completeStoryUnit({ client }, input)
    if (result.ok) revalidateStoryViews()
    return result
  } catch {
    return storyLearnerFailure('temporary')
  }
}

/**
 * D5-I01 고른 낱말 하나를 내 단어장에 담기(명시 행동 · 재호출 안전). 입력 StoryWordSaveInput
 * { releaseKey, unitIndex, wordIndex, surface, expectedViewerId } — 뜻 · 예문 · 원형 · 사용자/텍스트 id 는 받지 않는다.
 * 본문 · 사전 재확인과 저장은 lib/library/story/save-word.ts. 위치 · 완료 · FSRS 를 바꾸지 않는다.
 */
export async function saveStoryWordAction(input: unknown): Promise<StoryWordSaveOutcome> {
  try {
    const client = (await createClient()) as unknown as StoryWordSaveClient
    return await saveStoryWord({ client }, input)
  } catch {
    return storyWordSaveFailure('temporary')
  }
}

/**
 * T-0228 근거 선택 활동 조회(정답 없음). 입력 StoryActivityLoadInput { releaseKey, activityId, expectedViewerId }.
 * 판정 · 진도 조건 · 권리는 서버 함수 story_unit_activity — 이 환경에 없으면 reader_not_ready(화면은 그리지 않는다).
 */
export async function loadStoryActivityAction(input: unknown): Promise<StoryLearnerResult<StoryActivity>> {
  try {
    const client = (await createClient()) as unknown as StoryLearnerClient
    return await loadStoryActivity({ client }, input)
  } catch {
    return storyLearnerFailure('temporary')
  }
}

/** T-0228 명시적 제출 1회(고른 근거 · 등록 근거). 입력 StoryActivitySubmitInput { releaseKey, activityId, choice, expectedViewerId }. 기록 없음. */
export async function submitStoryActivityAction(input: unknown): Promise<StoryLearnerResult<StoryActivityFeedback>> {
  try {
    const client = (await createClient()) as unknown as StoryLearnerClient
    return await submitStoryActivity({ client }, input)
  } catch {
    return storyLearnerFailure('temporary')
  }
}
